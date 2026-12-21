import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { normalizeUniversityId } from '@/lib/utils';
import { formatPersonName } from '@/lib/name-format';
import { getStudioOrgRole, canManageStudioOrg, canAdministerStudioOrg } from '@/lib/studio-org-access';

function generateCertId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = 'IIUC-';
  for (let i = 0; i < 12; i++) {
    if (i > 0 && i % 4 === 0) id += '-';
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

// GET: owner lists requests · ?public=1 returns public form info (no auth)
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const org = await prisma.studioOrganization.findUnique({ where: { slug } });
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });

    if (req.nextUrl.searchParams.get('public') === '1') {
      const events = await prisma.studioCertEvent.findMany({
        where: { orgId: org.id, formEnabled: true },
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, eventDate: true },
      });
      return NextResponse.json({
        name: org.name,
        formEnabled: !!org.formEnabled,
        events,
      });
    }

    const email = await getUserEmail(req);
    if (!email || !canManageStudioOrg(await getStudioOrgRole(org, email))) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    const requests = await prisma.certificateFormRequest.findMany({
      where: { kind: 'studio', orgSlug: slug },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    // Prune submissions whose issued certificate no longer exists (deleted).
    const issuedIds = requests.filter((r: any) => r.status === 'issued' && r.certificateId).map((r: any) => r.certificateId);
    let visible = requests;
    if (issuedIds.length > 0) {
      const existing = await prisma.studioCertificate.findMany({ where: { certificateId: { in: issuedIds } }, select: { certificateId: true } });
      const existingSet = new Set(existing.map((c: any) => c.certificateId));
      const orphans = requests.filter((r: any) => r.status === 'issued' && r.certificateId && !existingSet.has(r.certificateId));
      if (orphans.length > 0) {
        await prisma.certificateFormRequest.deleteMany({ where: { id: { in: orphans.map((r: any) => r.id) } } }).catch(() => {});
        visible = requests.filter((r: any) => !orphans.some((o: any) => o.id === r.id));
      }
    }
    return NextResponse.json({ requests: visible, formEnabled: !!org.formEnabled });
  } catch {
    return NextResponse.json({ error: 'Failed to load requests' }, { status: 500 });
  }
}

// POST (public): submit a form-fillup. Blocked unless org form or the chosen event's form is enabled.
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const org = await prisma.studioOrganization.findUnique({ where: { slug } });
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });

    const body = await req.json().catch(() => ({}));
    const eventId = String(body?.eventId || '').trim() || null;
    let event: any = null;
    if (eventId) {
      event = await prisma.studioCertEvent.findFirst({ where: { id: eventId, orgId: org.id } });
      if (!event) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }
    const open = !!org.formEnabled || !!event?.formEnabled;
    if (!open) return NextResponse.json({ error: 'Certificate form is currently closed for this organization' }, { status: 403 });

    const memberName = formatPersonName(String(body?.memberName || ''));
    const universityId = normalizeUniversityId(String(body?.universityId || ''));
    const department = String(body?.department || '').trim();
    if (!memberName || !universityId || !department) {
      return NextResponse.json({ error: 'Name, university ID and department are required' }, { status: 400 });
    }

    const request = await prisma.certificateFormRequest.create({
      data: {
        kind: 'studio',
        orgSlug: slug,
        eventId,
        eventName: event?.title || String(body?.eventName || '').trim() || null,
        memberName,
        universityId,
        department,
        session: String(body?.session || '').trim() || null,
        post: String(body?.post || '').trim() || null,
        servicePeriod: String(body?.servicePeriod || '').trim() || null,
        email: String(body?.email || '').trim() || null,
      },
    });
    return NextResponse.json({ success: true, request });
  } catch {
    return NextResponse.json({ error: 'Failed to submit form' }, { status: 500 });
  }
}

// PATCH (owner): { id, action: 'approve' | 'reject' } — approve issues a real certificate.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const org = await prisma.studioOrganization.findUnique({ where: { slug } });
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    if (!canManageStudioOrg(await getStudioOrgRole(org, email))) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const id = String(body?.id || '');
    const action = String(body?.action || '');
    const found = await prisma.certificateFormRequest.findFirst({ where: { id, kind: 'studio', orgSlug: slug } });
    if (!found) return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    if (found.status !== 'pending') return NextResponse.json({ error: 'Request already reviewed' }, { status: 400 });

    if (action === 'reject') {
      const request = await prisma.certificateFormRequest.update({
        where: { id },
        data: { status: 'rejected', reviewedBy: email, reviewedAt: new Date() },
      });
      return NextResponse.json({ success: true, request });
    }
    if (action !== 'approve') return NextResponse.json({ error: 'Invalid action' }, { status: 400 });

    const certificateId = generateCertId();
    const cert = await prisma.studioCertificate.create({
      data: {
        certificateId,
        orgId: org.id,
        memberName: found.memberName,
        universityId: found.universityId,
        department: found.department,
        session: found.session,
        post: found.post,
        eventName: found.eventName,
        servicePeriod: found.servicePeriod,
        templateId: org.templateId || null,
        issuedBy: email,
        eventId: found.eventId || null,
      },
    });
    await prisma.studioOrganization.update({ where: { id: org.id }, data: { certCount: { increment: 1 } } });
    const request = await prisma.certificateFormRequest.update({
      where: { id },
      data: { status: 'issued', certificateId, reviewedBy: email, reviewedAt: new Date() },
    });
    return NextResponse.json({ success: true, request, certificate: cert });
  } catch {
    return NextResponse.json({ error: 'Failed to review request' }, { status: 500 });
  }
}
