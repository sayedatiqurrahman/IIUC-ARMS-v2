import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { getFormRole, canManageFormRole, canAdminFormRole } from '@/lib/form-access';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function loadForm(slug: string) {
  const { prisma } = await import('@/lib/prisma');
  return prisma.certificateForm.findUnique({ where: { publicSlug: slug } });
}

// GET — form team + my role (managers only).
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const form = await loadForm(slug);
    if (!form) return NextResponse.json({ error: 'Form not found' }, { status: 404 });
    const role = await getFormRole(form, email);
    if (!canManageFormRole(role)) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    const { prisma } = await import('@/lib/prisma');
    const rows = await prisma.certificateFormMember.findMany({ where: { formId: form.id }, orderBy: { createdAt: 'asc' } });
    const members = [
      { id: 'owner', email: form.createdBy, role: 'owner', invitedBy: null as string | null, createdAt: form.createdAt },
      ...rows.map(m => ({ id: m.id, email: m.email, role: m.role, invitedBy: m.invitedBy, createdAt: m.createdAt })),
    ];
    return NextResponse.json({ members, myRole: role, canAdminister: canAdminFormRole(role) });
  } catch {
    return NextResponse.json({ error: 'Failed to load form team' }, { status: 500 });
  }
}

// POST { email, role } — add form admin/moderator by email (form admins only).
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const form = await loadForm(slug);
    if (!form) return NextResponse.json({ error: 'Form not found' }, { status: 404 });
    if (!canAdminFormRole(await getFormRole(form, email))) {
      return NextResponse.json({ error: 'Only the form owner/admin can manage its team' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const memberEmail = String(body?.email || '').trim().toLowerCase();
    const memberRole = body?.role === 'admin' ? 'admin' : 'moderator';
    if (!EMAIL_RE.test(memberEmail)) return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
    if (memberEmail === form.createdBy.toLowerCase()) {
      return NextResponse.json({ error: 'The form maker already has full access' }, { status: 400 });
    }
    const { prisma } = await import('@/lib/prisma');
    const member = await prisma.certificateFormMember.upsert({
      where: { formId_email: { formId: form.id, email: memberEmail } },
      update: { role: memberRole },
      create: { formId: form.id, email: memberEmail, role: memberRole, invitedBy: email },
    });
    return NextResponse.json({ success: true, member });
  } catch {
    return NextResponse.json({ error: 'Failed to add team member' }, { status: 500 });
  }
}

// PATCH { email, role }
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const form = await loadForm(slug);
    if (!form) return NextResponse.json({ error: 'Form not found' }, { status: 404 });
    if (!canAdminFormRole(await getFormRole(form, email))) {
      return NextResponse.json({ error: 'Only the form owner/admin can manage its team' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const memberEmail = String(body?.email || '').trim().toLowerCase();
    const memberRole = body?.role === 'admin' ? 'admin' : 'moderator';
    if (memberEmail === form.createdBy.toLowerCase()) {
      return NextResponse.json({ error: 'The maker role cannot be changed' }, { status: 400 });
    }
    const { prisma } = await import('@/lib/prisma');
    const member = await prisma.certificateFormMember.update({
      where: { formId_email: { formId: form.id, email: memberEmail } },
      data: { role: memberRole },
    });
    return NextResponse.json({ success: true, member });
  } catch {
    return NextResponse.json({ error: 'Failed to update member' }, { status: 500 });
  }
}

// DELETE ?email=…
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const form = await loadForm(slug);
    if (!form) return NextResponse.json({ error: 'Form not found' }, { status: 404 });
    if (!canAdminFormRole(await getFormRole(form, email))) {
      return NextResponse.json({ error: 'Only the form owner/admin can manage its team' }, { status: 403 });
    }
    const memberEmail = String(req.nextUrl.searchParams.get('email') || '').trim().toLowerCase();
    if (memberEmail === form.createdBy.toLowerCase()) {
      return NextResponse.json({ error: 'The maker cannot be removed' }, { status: 400 });
    }
    const { prisma } = await import('@/lib/prisma');
    await prisma.certificateFormMember.deleteMany({ where: { formId: form.id, email: memberEmail } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to remove member' }, { status: 500 });
  }
}
