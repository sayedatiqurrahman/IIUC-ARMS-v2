import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { config } from '@/lib/config';
import { hasAnyClubRole } from '@/lib/club-member-roles';
import { sanitizeFormFields, buildFormPublicSlug, randomFormSuffix, defaultFormFields, CERT_FORM_THEMES } from '@/lib/cert-form';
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

// Resolve + authorize the target (studio org owner or club cert manager).
async function resolveTarget(kind: string, orgSlug: string, clubSlug: string, email: string) {
  const { prisma } = await import('@/lib/prisma');
  if (kind === 'studio') {
    if (!orgSlug) return { error: 'orgSlug is required for studio forms', status: 400 as const };
    const org = await prisma.studioOrganization.findUnique({ where: { slug: orgSlug } });
    if (!org) return { error: 'Organization not found', status: 404 as const };
    if (!canManageStudioOrg(await getStudioOrgRole(org, email))) return { error: 'Not authorized for this organization', status: 403 as const };
    return { org };
  }
  if (kind === 'club') {
    if (!clubSlug) return { error: 'clubSlug is required for club forms', status: 400 as const };
    const club = await prisma.club.findUnique({ where: { slug: clubSlug } });
    if (!club) return { error: 'Club not found', status: 404 as const };
    if (!(await canManageClubCerts(email, club.id))) return { error: 'Not authorized for this club', status: 403 as const };
    return { club };
  }
  return { error: 'kind must be club or studio', status: 400 as const };
}

// GET ?kind=studio&orgSlug=… | ?kind=club&clubSlug=…  (manager lists own forms)
export async function GET(req: NextRequest, { params: _p }: { params: Promise<Record<string, string>> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const kind = String(req.nextUrl.searchParams.get('kind') || '');
    const orgSlug = String(req.nextUrl.searchParams.get('orgSlug') || '');
    const clubSlug = String(req.nextUrl.searchParams.get('clubSlug') || '');
    if (kind === 'standalone') {
      const { prisma } = await import('@/lib/prisma');
      const { isArmsAdminOrManager } = await import('@/lib/studio-org-access');
      const arms = await isArmsAdminOrManager(email);
      const forms = await prisma.certificateForm.findMany({
        where: arms ? { kind: 'standalone' } : { kind: 'standalone', createdBy: email },
        orderBy: { createdAt: 'desc' },
      });
      const withCounts = await Promise.all(forms.map(async f => {
        const submissions = await prisma.certificateFormRequest.count({ where: { formId: f.id } });
        return { ...f, submissions };
      }));
      return NextResponse.json({ forms: withCounts });
    }
    const r = await resolveTarget(kind, orgSlug, clubSlug, email);
    if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
    const { prisma } = await import('@/lib/prisma');
    const forms = await prisma.certificateForm.findMany({
      where: kind === 'studio' ? { kind: 'studio', orgSlug } : { kind: 'club', clubSlug },
      orderBy: { createdAt: 'desc' },
    });
    const withCounts = await Promise.all(forms.map(async f => {
      const submissions = await prisma.certificateFormRequest.count({ where: { formId: f.id } });
      return { ...f, submissions };
    }));
    return NextResponse.json({ forms: withCounts });
  } catch {
    return NextResponse.json({ error: 'Failed to load forms' }, { status: 500 });
  }
}

// POST { kind, orgSlug|clubSlug, title, description?, eventId?, fields? }
export async function POST(req: NextRequest) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const kind = String(body?.kind || '');
    const orgSlug = String(body?.orgSlug || '');
    const clubSlug = String(body?.clubSlug || '');
    const isStandalone = kind === 'standalone';
    let r: any = {};
    if (!isStandalone) {
      r = await resolveTarget(kind, orgSlug, clubSlug, email);
      if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
    }

    const title = String(body?.title || '').trim().slice(0, 120);
    if (title.length < 3) return NextResponse.json({ error: 'Form title is required (min 3 characters)' }, { status: 400 });

    const { fields, error } = sanitizeFormFields(body?.fields ?? defaultFormFields());
    if (error || !fields) return NextResponse.json({ error: error || 'Invalid fields' }, { status: 400 });

    const { prisma } = await import('@/lib/prisma');
    let eventName: string | null = null;
    const eventId = String(body?.eventId || '').trim() || null;
    if (!isStandalone && !eventId) return NextResponse.json({ error: 'Select an event first — every certificate form lives under an event' }, { status: 400 });
    if (isStandalone) {
      eventName = null;
    } else if (kind === 'studio' && 'org' in r && r.org) {
      const ev = await prisma.studioCertEvent.findFirst({ where: { id: eventId, orgId: r.org.id } });
      if (!ev) return NextResponse.json({ error: 'Selected event was not found in this organization' }, { status: 400 });
      eventName = ev.title;
    } else if (kind === 'club' && 'club' in r && r.club) {
      const ev = await prisma.clubEvent.findFirst({ where: { id: eventId, clubId: r.club.id } });
      if (!ev) return NextResponse.json({ error: 'Selected event was not found in this club' }, { status: 400 });
      eventName = ev.title;
    }

    // Structured, short public slug: <org>-<event>-<form>-<rand>
    let orgDisplayName: string | null = null;
    if (!isStandalone) {
      orgDisplayName = ('org' in r && r.org?.name) || ('club' in r && r.club?.name) || null;
    } else {
      try {
        const profile = await prisma.profile.findUnique({ where: { userId: email }, select: { name: true } });
        orgDisplayName = profile?.name || null;
      } catch {}
    }
    let publicSlug = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      publicSlug = buildFormPublicSlug({
        orgName: orgDisplayName,
        eventName,
        title,
        suffix: randomFormSuffix().slice(0, 5),
      });
      const dup = await prisma.certificateForm.findUnique({ where: { publicSlug }, select: { id: true } });
      if (!dup) break;
    }

    const form = await prisma.certificateForm.create({
      data: {
        kind,
        orgSlug: kind === 'studio' ? orgSlug : null,
        clubSlug: kind === 'club' ? clubSlug : null,
        eventId: isStandalone ? null : eventId,
        eventName,
        title,
        description: String(body?.description || '').trim().slice(0, 500) || null,
        publicSlug,
        isEnabled: body?.isEnabled !== undefined ? !!body.isEnabled : true,
        formType: body?.formType === 'quiz' ? 'quiz' : 'form',
        theme: CERT_FORM_THEMES.some(t => t.value === body?.theme) ? String(body.theme) : 'classic',
        language: ['en', 'bn', 'both'].includes(String(body?.language)) ? String(body.language) : 'both',
        submitButtonText: String(body?.submitButtonText || '').trim().slice(0, 60) || null,
        maxSubmissions: body?.maxSubmissions != null && Number(body.maxSubmissions) > 0 ? Math.floor(Number(body.maxSubmissions)) : null,
        closesAt: body?.closesAt ? new Date(String(body.closesAt)) : null,
        passPercent: body?.passPercent != null && Number.isFinite(Number(body.passPercent)) ? Math.max(0, Math.min(100, Math.round(Number(body.passPercent)))) : null,
        quizShowResult: body?.quizShowResult !== undefined ? !!body.quizShowResult : true,
        issuanceMode: body?.issuanceMode === 'auto' ? 'auto' : 'approval',
        requireLogin: !!body?.requireLogin,
        themeColor: typeof body?.themeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.themeColor) ? body.themeColor : null,
        themeMode: body?.themeMode === 'dark' ? 'dark' : 'light',
        fields: JSON.stringify(fields),
        createdBy: email,
      },
    });
    return NextResponse.json({ success: true, form });
  } catch {
    return NextResponse.json({ error: 'Failed to create form' }, { status: 500 });
  }
}
