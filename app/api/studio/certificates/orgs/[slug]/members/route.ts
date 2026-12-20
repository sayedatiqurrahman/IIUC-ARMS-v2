import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { getStudioOrgRole, canManageStudioOrg, canAdministerStudioOrg, isArmsAdminOrManager } from '@/lib/studio-org-access';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function loadOrg(slug: string) {
  const { prisma } = await import('@/lib/prisma');
  return prisma.studioOrganization.findUnique({ where: { slug } });
}

// GET — team list (managers). Owner is included as role "owner".
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const org = await loadOrg(slug);
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    const role = await getStudioOrgRole(org, email);
    if (!canManageStudioOrg(role)) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    const { prisma } = await import('@/lib/prisma');
    const rows = await prisma.studioOrgMember.findMany({ where: { orgId: org.id }, orderBy: { createdAt: 'asc' } });
    const members = [
      { id: 'owner', email: org.createdBy, role: 'owner', invitedBy: null as string | null, createdAt: org.createdAt },
      ...rows.map(m => ({ id: m.id, email: m.email, role: m.role, invitedBy: m.invitedBy, createdAt: m.createdAt })),
    ];
    return NextResponse.json({ members, myRole: role, canAdminister: canAdministerStudioOrg(role), isArmsAdmin: await isArmsAdminOrManager(email) });
  } catch {
    return NextResponse.json({ error: 'Failed to load team' }, { status: 500 });
  }
}

// POST { email, role: 'admin' | 'moderator' } — add by email (admins only).
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const org = await loadOrg(slug);
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    const role = await getStudioOrgRole(org, email);
    if (!canAdministerStudioOrg(role)) return NextResponse.json({ error: 'Only the owner or an admin can manage the team' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const memberEmail = String(body?.email || '').trim().toLowerCase();
    const memberRole = body?.role === 'admin' ? 'admin' : 'moderator';
    if (!EMAIL_RE.test(memberEmail)) return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
    if (memberEmail === org.createdBy.toLowerCase()) {
      return NextResponse.json({ error: 'The owner already has full access' }, { status: 400 });
    }
    const { prisma } = await import('@/lib/prisma');
    const member = await prisma.studioOrgMember.upsert({
      where: { orgId_email: { orgId: org.id, email: memberEmail } },
      update: { role: memberRole },
      create: { orgId: org.id, email: memberEmail, role: memberRole, invitedBy: email },
    });
    return NextResponse.json({ success: true, member });
  } catch {
    return NextResponse.json({ error: 'Failed to add team member' }, { status: 500 });
  }
}

// PATCH { email, role } — change role (admins only).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const org = await loadOrg(slug);
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    const role = await getStudioOrgRole(org, email);
    if (!canAdministerStudioOrg(role)) return NextResponse.json({ error: 'Only the owner or an admin can manage the team' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const memberEmail = String(body?.email || '').trim().toLowerCase();
    const memberRole = body?.role === 'admin' ? 'admin' : 'moderator';
    if (memberEmail === org.createdBy.toLowerCase()) return NextResponse.json({ error: 'The owner role cannot be changed' }, { status: 400 });
    const { prisma } = await import('@/lib/prisma');
    const member = await prisma.studioOrgMember.update({
      where: { orgId_email: { orgId: org.id, email: memberEmail } },
      data: { role: memberRole },
    });
    return NextResponse.json({ success: true, member });
  } catch {
    return NextResponse.json({ error: 'Failed to update member' }, { status: 500 });
  }
}

// DELETE ?email=… — remove member (admins only; owner cannot be removed).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const org = await loadOrg(slug);
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    const role = await getStudioOrgRole(org, email);
    if (!canAdministerStudioOrg(role)) return NextResponse.json({ error: 'Only the owner or an admin can manage the team' }, { status: 403 });

    const memberEmail = String(req.nextUrl.searchParams.get('email') || '').trim().toLowerCase();
    if (memberEmail === org.createdBy.toLowerCase()) return NextResponse.json({ error: 'The owner cannot be removed' }, { status: 400 });
    const { prisma } = await import('@/lib/prisma');
    await prisma.studioOrgMember.deleteMany({ where: { orgId: org.id, email: memberEmail } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to remove member' }, { status: 500 });
  }
}
