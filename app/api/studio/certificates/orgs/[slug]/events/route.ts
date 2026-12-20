import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { getStudioOrgRole, canManageStudioOrg, canAdministerStudioOrg } from '@/lib/studio-org-access';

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
    const event = await prisma.studioCertEvent.update({
      where: { id: String(body.id), orgId: r.org!.id },
      data,
    });
    return NextResponse.json({ success: true, event });
  } catch {
    return NextResponse.json({ error: 'Failed to update event' }, { status: 500 });
  }
}
