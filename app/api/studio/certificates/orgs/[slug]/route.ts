import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { getUserEmail } from '@/lib/get-user';
import { getStudioOrgRole, canManageStudioOrg, canAdministerStudioOrg, isArmsAdminOrManager } from '@/lib/studio-org-access';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(_req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const org = await prisma.studioOrganization.findUnique({
      where: { slug },
      include: {
        certificates: { orderBy: { issuedAt: 'desc' }, take: 50 },
      },
    });
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    return NextResponse.json({ org });
  } catch {
    return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await (await import('@/lib/get-user')).getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const org = await prisma.studioOrganization.findUnique({ where: { slug } });
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    if (!canAdministerStudioOrg(await getStudioOrgRole(org, email))) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });

    const body = await req.json();
    const updateData: Record<string, any> = {};
    // Slug change (admins only — route is already canAdminister-gated):
    // migrate orgSlug references so existing form links keep resolving.
    let newSlug: string | null = null;
    if (body.slug !== undefined) {
      const desired = String(body.slug || '').trim().toLowerCase();
      if (desired && desired !== slug) {
        if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(desired) || desired.endsWith('-')) {
          return NextResponse.json({ error: 'Slug must be lowercase letters, numbers and hyphens (min 2 chars)' }, { status: 400 });
        }
        const taken = await prisma.studioOrganization.findUnique({ where: { slug: desired }, select: { id: true } });
        if (taken && taken.id !== org.id) {
          return NextResponse.json({ error: 'That slug is already taken' }, { status: 409 });
        }
        newSlug = desired;
        updateData.slug = desired;
      }
    }
    if (body.name?.trim()) updateData.name = body.name.trim();
    if (body.description !== undefined) updateData.description = body.description?.trim() || null;
    if (body.type) updateData.type = body.type;
    if (body.logoUrl !== undefined) updateData.logoUrl = body.logoUrl;
    if (body.isActive !== undefined) updateData.isActive = !!body.isActive;

    await prisma.studioOrganization.update({ where: { slug }, data: updateData });
    if (newSlug) {
      await prisma.certificateForm.updateMany({ where: { kind: 'studio', orgSlug: slug }, data: { orgSlug: newSlug } }).catch(() => {});
      await prisma.certificateFormRequest.updateMany({ where: { kind: 'studio', orgSlug: slug }, data: { orgSlug: newSlug } }).catch(() => {});
    }
    return NextResponse.json({ success: true, slug: newSlug || slug });
  } catch {
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

// DELETE — org owner/admin or ARMS admin/manager. Removes the organization
// with its certificates, events, forms, form submissions and team members.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const org = await prisma.studioOrganization.findUnique({ where: { slug } });
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    const role = await getStudioOrgRole(org, email);
    if (!canAdministerStudioOrg(role) && !(await isArmsAdminOrManager(email))) {
      return NextResponse.json({ error: 'Only the organization owner/admin or an ARMS admin/manager can delete this organization' }, { status: 403 });
    }
    await prisma.studioCertificate.deleteMany({ where: { orgId: org.id } });
    await prisma.certificateFormRequest.deleteMany({ where: { kind: 'studio', orgSlug: slug } });
    await prisma.certificateForm.deleteMany({ where: { kind: 'studio', orgSlug: slug } });
    await prisma.studioCertEvent.deleteMany({ where: { orgId: org.id } });
    await prisma.studioOrgMember.deleteMany({ where: { orgId: org.id } });
    await prisma.studioOrganization.delete({ where: { id: org.id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete organization' }, { status: 500 });
  }
}
