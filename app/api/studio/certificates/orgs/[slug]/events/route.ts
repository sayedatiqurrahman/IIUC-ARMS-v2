import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { getStudioOrgRole, canManageStudioOrg, canAdministerStudioOrg, isArmsAdminOrManager } from '@/lib/studio-org-access';

async function ownerOrg(slug: string, email: string | null) {
  const { prisma } = await import('@/lib/prisma');
  const org = await prisma.studioOrganization.findUnique({ where: { slug } });
  if (!org) return { error: 'Organization not found', status: 404 as const };
  if (!email || !canManageStudioOrg(await getStudioOrgRole(org, email))) return { error: 'Not authorized', status: 403 as const };
  return { org };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const org = await prisma.studioOrganization.findUnique({ where: { slug } });
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    const events = await prisma.studioCertEvent.findMany({ where: { orgId: org.id }, orderBy: { createdAt: 'desc' } });
    return NextResponse.json({ events });
  } catch {
    return NextResponse.json({ error: 'Failed to load events' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    const { slug } = await params;
    const r = await ownerOrg(slug, email);
    if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
    const body = await req.json().catch(() => ({}));
    const title = String(body?.title || '').trim();
    if (title.length < 2) return NextResponse.json({ error: 'Event title is required' }, { status: 400 });
    const { prisma } = await import('@/lib/prisma');
    const event = await prisma.studioCertEvent.create({
      data: {
        orgId: r.org!.id,
        title,
        eventDate: String(body?.eventDate || '').trim() || null,
        description: String(body?.description || '').trim() || null,
        formEnabled: !!body?.formEnabled,
        createdBy: email!,
      },
    });
    return NextResponse.json({ success: true, event });
  } catch {
    return NextResponse.json({ error: 'Failed to create event' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    const { slug } = await params;
    const r = await ownerOrg(slug, email);
    if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
    const body = await req.json().catch(() => ({}));
    if (!body?.id) return NextResponse.json({ error: 'Event id required' }, { status: 400 });
    const { prisma } = await import('@/lib/prisma');
    const data: any = {};
    if (body.formEnabled !== undefined) data.formEnabled = !!body.formEnabled;
    if (body.title?.trim()) data.title = String(body.title).trim();
    if (body.eventDate !== undefined) data.eventDate = String(body.eventDate || '').trim() || null;
    if (body.description !== undefined) data.description = String(body.description || '').trim() || null;
    if (body.theme !== undefined) {
      if (body.theme === null) {
        data.theme = null;
      } else {
        const raw = String(body.theme);
        if (raw.length > 80000) return NextResponse.json({ error: 'Theme too large' }, { status: 400 });
        try { JSON.parse(raw); } catch { return NextResponse.json({ error: 'Theme must be valid JSON' }, { status: 400 }); }
        data.theme = raw;
      }
    }
    const event = await prisma.studioCertEvent.update({
      where: { id: String(body.id), orgId: r.org!.id },
      data,
    });
    // Event rename propagates to everything already issued/submitted under it.
    if (data.title && data.title !== undefined) {
      await prisma.studioCertificate.updateMany({ where: { eventId: event.id }, data: { eventName: data.title } }).catch(() => {});
      await prisma.certificateFormRequest.updateMany({ where: { eventId: event.id }, data: { eventName: data.title } }).catch(() => {});
      await prisma.certificateForm.updateMany({ where: { eventId: event.id }, data: { eventName: data.title } }).catch(() => {});
    }
    return NextResponse.json({ success: true, event });
  } catch {
    return NextResponse.json({ error: 'Failed to update event' }, { status: 500 });
  }
}

// DELETE ?id=… — org team or ARMS admin/manager. Certificates keep their
// printed event name (eventId cleared); forms built under the event are removed.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const r = await ownerOrg(slug, email);
    const arms = await isArmsAdminOrManager(email);
    let adminRole: any = null;
    if ('org' in r && r.org) adminRole = await getStudioOrgRole(r.org, email);
    if (!canAdministerStudioOrg(adminRole) && !arms) {
      return NextResponse.json({ error: 'Only the organization owner/admin (or ARMS admin) can delete events' }, { status: 403 });
    }
    const orgId = 'org' in r && r.org ? r.org.id : (await prisma.studioOrganization.findUnique({ where: { slug } }))?.id;
    if (!orgId) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    const id = String(req.nextUrl.searchParams.get('id') || '');
    if (!id) return NextResponse.json({ error: 'Event id required' }, { status: 400 });
    const ev = await prisma.studioCertEvent.findFirst({ where: { id, orgId } });
    if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    await prisma.studioCertificate.updateMany({ where: { eventId: id }, data: { eventId: null } });
    await prisma.certificateFormRequest.updateMany({ where: { eventId: id }, data: { eventId: null } });
    await prisma.certificateForm.deleteMany({ where: { eventId: id } });
    await prisma.studioCertEvent.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete event' }, { status: 500 });
  }
}
