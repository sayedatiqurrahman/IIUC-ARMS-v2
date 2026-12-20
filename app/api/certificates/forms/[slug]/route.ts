import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { config } from '@/lib/config';
import { hasAnyClubRole } from '@/lib/club-member-roles';
import { parseFormFields, sanitizeFormFields, validateFormValues, mapValuesToCertificateFields } from '@/lib/cert-form';
import { normalizeUniversityId } from '@/lib/utils';
import { formatPersonName } from '@/lib/name-format';
import { getStudioOrgRole, canManageStudioOrg } from '@/lib/studio-org-access';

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

async function isFormManager(form: any, email: string): Promise<boolean> {
  const { prisma } = await import('@/lib/prisma');
  if (form.createdBy === email) return true;
  const profile = await prisma.profile.findUnique({ where: { userId: email } });
  if (config.isAdminOrAbove(email, profile?.role) || config.isManager(email, profile?.role)) return true;
  if (form.kind === 'studio' && form.orgSlug) {
    const org = await prisma.studioOrganization.findUnique({ where: { slug: form.orgSlug } });
    return !!org && canManageStudioOrg(await getStudioOrgRole(org, email));
  }
  if (form.kind === 'club' && form.clubSlug) {
    const club = await prisma.club.findUnique({ where: { slug: form.clubSlug } });
    return !!club && (await canManageClubCerts(email, club.id));
  }
  return false;
}

// GET public form info (no auth) — disabled forms report enabled:false.
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const form = await prisma.certificateForm.findUnique({ where: { publicSlug: slug } });
    if (!form) return NextResponse.json({ error: 'Form not found' }, { status: 404 });
    return NextResponse.json({
      title: form.title,
      description: form.description,
      kind: form.kind,
      enabled: !!form.isEnabled,
      eventName: form.eventName,
      fields: parseFormFields(form.fields),
    });
  } catch {
    return NextResponse.json({ error: 'Failed to load form' }, { status: 500 });
  }
}

// PATCH (manager): { title?, description?, isEnabled?, fields?, eventId? }
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const form = await prisma.certificateForm.findUnique({ where: { publicSlug: slug } });
    if (!form) return NextResponse.json({ error: 'Form not found' }, { status: 404 });
    if (!(await isFormManager(form, email))) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const data: any = {};
    if (body?.title !== undefined) {
      const title = String(body.title).trim().slice(0, 120);
      if (title.length < 3) return NextResponse.json({ error: 'Title needs at least 3 characters' }, { status: 400 });
      data.title = title;
    }
    if (body?.description !== undefined) data.description = String(body.description).trim().slice(0, 500) || null;
    if (body?.isEnabled !== undefined) data.isEnabled = !!body.isEnabled;
    if (body?.eventId !== undefined) {
      data.eventId = String(body.eventId || '').trim() || null;
      data.eventName = null;
      if (data.eventId) {
        if (form.kind === 'studio' && form.orgSlug) {
          const org = await prisma.studioOrganization.findUnique({ where: { slug: form.orgSlug } });
          if (org) {
            const ev = await prisma.studioCertEvent.findFirst({ where: { id: data.eventId, orgId: org.id } });
            if (ev) data.eventName = ev.title;
          }
        } else if (form.kind === 'club' && form.clubSlug) {
          const club = await prisma.club.findUnique({ where: { slug: form.clubSlug } });
          if (club) {
            const ev = await prisma.clubEvent.findFirst({ where: { id: data.eventId, clubId: club.id } });
            if (ev) data.eventName = ev.title;
          }
        }
      }
    }
    if (body?.fields !== undefined) {
      const { fields, error } = sanitizeFormFields(body.fields);
      if (error || !fields) return NextResponse.json({ error: error || 'Invalid fields' }, { status: 400 });
      data.fields = JSON.stringify(fields);
    }
    const updated = await prisma.certificateForm.update({ where: { id: form.id }, data });
    return NextResponse.json({ success: true, form: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update form' }, { status: 500 });
  }
}

// DELETE (manager)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const form = await prisma.certificateForm.findUnique({ where: { publicSlug: slug } });
    if (!form) return NextResponse.json({ error: 'Form not found' }, { status: 404 });
    if (!(await isFormManager(form, email))) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    await prisma.certificateForm.delete({ where: { id: form.id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete form' }, { status: 500 });
  }
}

// POST (public): submit values. Blocked while the form is disabled.
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const form = await prisma.certificateForm.findUnique({ where: { publicSlug: slug } });
    if (!form) return NextResponse.json({ error: 'Form not found' }, { status: 404 });
    if (!form.isEnabled) return NextResponse.json({ error: 'This form is currently closed' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const fields = parseFormFields(form.fields);
    const { values, error } = validateFormValues(fields, body?.values || {});
    if (error || !values) return NextResponse.json({ error: error || 'Invalid submission' }, { status: 400 });

    const mapped = mapValuesToCertificateFields(fields, values);
    const firstText = Object.values(values).find(v => typeof v === 'string' && v.trim()) as string | undefined;
    const request = await prisma.certificateFormRequest.create({
      data: {
        kind: form.kind,
        clubSlug: form.kind === 'club' ? form.clubSlug : null,
        orgSlug: form.kind === 'studio' ? form.orgSlug : null,
        eventId: form.eventId || null,
        eventName: mapped.eventName || form.eventName || null,
        formId: form.id,
        values: JSON.stringify(values),
        memberName: formatPersonName(mapped.memberName || firstText || '—'),
        universityId: normalizeUniversityId(mapped.universityId || ''),
        department: (mapped.department || '').slice(0, 120),
        session: mapped.session || null,
        post: mapped.post || null,
        servicePeriod: mapped.servicePeriod || null,
        email: mapped.email || null,
      },
    });
    return NextResponse.json({ success: true, request: { id: request.id } });
  } catch {
    return NextResponse.json({ error: 'Failed to submit form' }, { status: 500 });
  }
}
