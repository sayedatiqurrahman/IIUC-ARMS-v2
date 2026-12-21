import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { config } from '@/lib/config';
import { normalizeUniversityId } from '@/lib/utils';
import { hasAnyClubRole } from '@/lib/club-member-roles';
import { formatPersonName } from '@/lib/name-format';

function generateCertId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = 'IIUC-';
  for (let i = 0; i < 12; i++) {
    if (i > 0 && i % 4 === 0) id += '-';
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

function formEnabledFromSettings(settings: string | null | undefined): boolean {
  try {
    const s = settings ? JSON.parse(settings) : {};
    return !!s.certFormEnabled;
  } catch {
    return false;
  }
}

async function canManageClubCerts(email: string, clubId: string): Promise<boolean> {
  const { prisma } = await import('@/lib/prisma');
  const profile = await prisma.profile.findUnique({ where: { userId: email } });
  if (config.isAdminOrAbove(email, profile?.role)) return true;
  if (config.isManager(email, profile?.role)) return true;
  const member = await prisma.clubMember.findUnique({ where: { clubId_userId: { clubId, userId: email } } });
  if (!member) return false;
  if (['gs', 'ags'].includes(member.role)) return true;
  if (hasAnyClubRole(member.clubRoles, ['club_admin', 'club_maintainer', 'club_cert_issuer'])) return true;
  return false;
}

// GET: manager lists requests · ?public=1 returns public form info (no auth)
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const club = await prisma.club.findUnique({ where: { slug } });
    if (!club) return NextResponse.json({ error: 'Club not found' }, { status: 404 });

    if (req.nextUrl.searchParams.get('public') === '1') {
      const events = await prisma.clubEvent.findMany({
        where: { clubId: club.id },
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true },
      });
      return NextResponse.json({
        name: club.name,
        formEnabled: formEnabledFromSettings(club.settings),
        events,
      });
    }

    const email = await getUserEmail(req);
    if (!email || !(await canManageClubCerts(email, club.id))) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }
    const requests = await prisma.certificateFormRequest.findMany({
      where: { kind: 'club', clubSlug: slug },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    const issuedIds = requests.filter((r: any) => r.status === 'issued' && r.certificateId).map((r: any) => r.certificateId);
    let visible = requests;
    if (issuedIds.length > 0) {
      const existing = await prisma.clubCertificate.findMany({ where: { certificateId: { in: issuedIds } }, select: { certificateId: true } });
      const existingSet = new Set(existing.map((c: any) => c.certificateId));
      const orphans = requests.filter((r: any) => r.status === 'issued' && r.certificateId && !existingSet.has(r.certificateId));
      if (orphans.length > 0) {
        await prisma.certificateFormRequest.deleteMany({ where: { id: { in: orphans.map((r: any) => r.id) } } }).catch(() => {});
        visible = requests.filter((r: any) => !orphans.some((o: any) => o.id === r.id));
      }
    }
    return NextResponse.json({ requests: visible, formEnabled: formEnabledFromSettings(club.settings) });
  } catch {
    return NextResponse.json({ error: 'Failed to load requests' }, { status: 500 });
  }
}

// POST (public): submit form-fillup. Blocked while the club form is disabled.
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const club = await prisma.club.findUnique({ where: { slug } });
    if (!club) return NextResponse.json({ error: 'Club not found' }, { status: 404 });
    if (!formEnabledFromSettings(club.settings)) {
      return NextResponse.json({ error: 'Certificate form is currently closed for this club' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const memberName = formatPersonName(String(body?.memberName || ''));
    const universityId = normalizeUniversityId(String(body?.universityId || ''));
    const department = String(body?.department || '').trim();
    if (!memberName || !universityId || !department) {
      return NextResponse.json({ error: 'Name, university ID and department are required' }, { status: 400 });
    }
    const eventId = String(body?.eventId || '').trim() || null;
    let eventName = String(body?.eventName || '').trim() || null;
    if (eventId) {
      const ev = await prisma.clubEvent.findFirst({ where: { id: eventId, clubId: club.id } });
      if (ev) eventName = ev.title;
    }
    const request = await prisma.certificateFormRequest.create({
      data: {
        kind: 'club',
        clubSlug: slug,
        eventId,
        eventName,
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

// PATCH (manager): { formEnabled } toggles the public form · { id, action } approves/rejects.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const club = await prisma.club.findUnique({ where: { slug } });
    if (!club) return NextResponse.json({ error: 'Club not found' }, { status: 404 });
    if (!(await canManageClubCerts(email, club.id))) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));

    if (body?.formEnabled !== undefined) {
      let settings: any = {};
      try { settings = club.settings ? JSON.parse(club.settings) : {}; } catch {}
      settings.certFormEnabled = !!body.formEnabled;
      await prisma.club.update({ where: { id: club.id }, data: { settings: JSON.stringify(settings) } });
      return NextResponse.json({ success: true, formEnabled: settings.certFormEnabled });
    }

    const id = String(body?.id || '');
    const action = String(body?.action || '');
    const found = await prisma.certificateFormRequest.findFirst({ where: { id, kind: 'club', clubSlug: slug } });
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
    const cert = await prisma.clubCertificate.create({
      data: {
        certificateId,
        clubId: club.id,
        eventId: found.eventId || null,
        memberName: found.memberName,
        universityId: found.universityId,
        department: found.department,
        session: found.session,
        post: found.post,
        eventName: found.eventName,
        servicePeriod: found.servicePeriod,
        email: found.email,
        issuedBy: email,
      },
    });
    const request = await prisma.certificateFormRequest.update({
      where: { id },
      data: { status: 'issued', certificateId, reviewedBy: email, reviewedAt: new Date() },
    });
    return NextResponse.json({ success: true, request, certificate: cert });
  } catch {
    return NextResponse.json({ error: 'Failed to review request' }, { status: 500 });
  }
}
