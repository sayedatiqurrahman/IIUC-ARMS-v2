import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { config } from '@/lib/config';
import { hasAnyClubRole } from '@/lib/club-member-roles';
import { parseFormFields, sanitizeFormFields, validateFormValues, mapValuesToCertificateFields, computeQuizScore, getCertFormOpenStatus, CERT_FORM_THEMES } from '@/lib/cert-form';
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
    const submissionsCount = await prisma.certificateFormRequest.count({ where: { formId: form.id } });
    const status = getCertFormOpenStatus(form, submissionsCount);
    let publisher: { name: string; logoUrl: string | null } = { name: 'IIUC-ARMS', logoUrl: '/qsis-logo.jpg' };
    try {
      if (form.kind === 'studio' && form.orgSlug) {
        const org = await prisma.studioOrganization.findUnique({ where: { slug: form.orgSlug }, select: { name: true, logoUrl: true } });
        if (org) publisher = { name: org.name, logoUrl: org.logoUrl || '/qsis-logo.jpg' };
      } else if (form.kind === 'club' && form.clubSlug) {
        const club = await prisma.club.findUnique({ where: { slug: form.clubSlug }, select: { name: true, logoUrl: true } });
        if (club) publisher = { name: club.name, logoUrl: club.logoUrl || '/qsis-logo.jpg' };
      } else {
        const profile = await prisma.profile.findUnique({ where: { userId: form.createdBy }, select: { name: true } });
        if (profile?.name) publisher = { name: profile.name, logoUrl: '/qsis-logo.jpg' };
      }
    } catch {}
    return NextResponse.json({
      title: form.title,
      description: form.description,
      kind: form.kind,
      formType: form.formType || 'form',
      theme: form.theme || 'classic',
      language: form.language || 'both',
      submitButtonText: form.submitButtonText || null,
      passPercent: form.passPercent ?? null,
      quizShowResult: form.quizShowResult !== false,
      enabled: status.open,
      closedReason: status.reason,
      submissionsCount,
      maxSubmissions: form.maxSubmissions ?? null,
      closesAt: form.closesAt ? new Date(form.closesAt).toISOString() : null,
      eventName: form.eventName,
      publisher,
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
    if (body?.formType !== undefined) data.formType = body.formType === 'quiz' ? 'quiz' : 'form';
    if (body?.theme !== undefined) data.theme = CERT_FORM_THEMES.some(t => t.value === body.theme) ? String(body.theme) : 'classic';
    if (body?.language !== undefined) data.language = ['en', 'bn', 'both'].includes(String(body.language)) ? String(body.language) : 'both';
    if (body?.submitButtonText !== undefined) data.submitButtonText = String(body.submitButtonText || '').trim().slice(0, 60) || null;
    if (body?.maxSubmissions !== undefined) data.maxSubmissions = body.maxSubmissions != null && Number(body.maxSubmissions) > 0 ? Math.floor(Number(body.maxSubmissions)) : null;
    if (body?.closesAt !== undefined) data.closesAt = body.closesAt ? new Date(String(body.closesAt)) : null;
    if (body?.passPercent !== undefined) data.passPercent = body.passPercent != null && Number.isFinite(Number(body.passPercent)) ? Math.max(0, Math.min(100, Math.round(Number(body.passPercent)))) : null;
    if (body?.quizShowResult !== undefined) data.quizShowResult = !!body.quizShowResult;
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
    const countNow = await prisma.certificateFormRequest.count({ where: { formId: form.id } });
    const openStatus = getCertFormOpenStatus(form, countNow);
    if (!openStatus.open) {
      const msg = openStatus.reason === 'max'
        ? 'This form is closed — the maximum number of responses has been reached'
        : openStatus.reason === 'time'
          ? 'This form is closed — the response deadline has passed'
          : 'This form is currently closed';
      return NextResponse.json({ error: msg, closedReason: openStatus.reason }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const fields = parseFormFields(form.fields);
    const { values, error } = validateFormValues(fields, body?.values || {});
    if (error || !values) return NextResponse.json({ error: error || 'Invalid submission' }, { status: 400 });

    const mapped = mapValuesToCertificateFields(fields, values);
    const quizScore = form.formType === 'quiz' ? computeQuizScore(fields, values) : null;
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
        memberName: formatPersonName(mapped.memberName || (form.formType === 'quiz' ? '' : (firstText || '—'))),
        score: quizScore ? quizScore.percent : null,
        passed: quizScore ? (form.passPercent != null ? quizScore.percent >= form.passPercent : null) : null,
        universityId: normalizeUniversityId(mapped.universityId || ''),
        department: (mapped.department || '').slice(0, 120),
        session: mapped.session || null,
        post: mapped.post || null,
        servicePeriod: mapped.servicePeriod || null,
        email: mapped.email || null,
      },
    });
    return NextResponse.json({
      success: true,
      request: { id: request.id },
      ...(quizScore ? {
        score: quizScore.percent,
        correctCount: quizScore.correctCount,
        totalQuestions: quizScore.totalQuestions,
        passed: form.passPercent != null ? quizScore.percent >= form.passPercent : null,
        passPercent: form.passPercent ?? null,
        showResult: form.quizShowResult !== false,
      } : {}),
    });
  } catch {
    return NextResponse.json({ error: 'Failed to submit form' }, { status: 500 });
  }
}
