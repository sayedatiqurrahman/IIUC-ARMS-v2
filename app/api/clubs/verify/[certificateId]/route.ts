import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { CONTRIBUTOR_TEMPLATE_CSS, CONTRIBUTOR_TEMPLATE_HTML, DEFAULT_CONTRIBUTOR_SIGNATURE, normalizeContributorLogo, withContributorIssuer } from '@/lib/cert-template';
import { formatPersonName } from '@/lib/name-format';
import type { PrismaClient } from '@prisma/client';

const BUILTIN_CONTRIBUTOR_TEMPLATE = {
  id: 'builtin-contributor',
  name: 'IIUC-ARMS Contributor',
  scope: 'contributor',
  html: CONTRIBUTOR_TEMPLATE_HTML,
  css: CONTRIBUTOR_TEMPLATE_CSS,
};

// Resolve the person who issued the certificate (issuedBy stores the issuer's
// email) into a public profile + club memberships, so views can show a linked
// "Issued By: Name — Position — Club" row. Null when issuedBy is not an email.
async function getIssuer(prisma: PrismaClient, issuedBy: string) {
  if (!issuedBy || !issuedBy.includes('@')) return null;
  const profile = await prisma.profile.findUnique({
    where: { userId: issuedBy.toLowerCase() },
    select: {
      userId: true,
      name: true,
      title: true,
      department: true,
      universityId: true,
      image: true,
      githubAvatar: true,
      hideUniversityId: true,
    },
  });
  if (!profile) return null;
  const memberships = await prisma.clubMember.findMany({
    where: { userId: profile.userId },
    select: {
      role: true,
      isClubAdmin: true,
      club: { select: { name: true, slug: true } },
    },
    orderBy: [{ isClubAdmin: 'desc' }, { createdAt: 'asc' }],
  });
  return {
    userId: profile.userId,
    name: profile.name || profile.userId.split('@')[0],
    title: profile.title || null,
    department: profile.department || null,
    universityId: profile.hideUniversityId ? null : (profile.universityId || null),
    image: profile.githubAvatar || profile.image || null,
    clubMemberships: memberships,
  };
}

async function getTemplate(prisma: PrismaClient, templateId?: string | null) {
  if (!templateId) return null;
  try {
    return await prisma.certificateTemplate.findUnique({
      where: { id: templateId },
      select: { id: true, name: true, scope: true, html: true, css: true },
    });
  } catch {
    return null;
  }
}

function formatPeriod(first?: string | null, last?: string | null): string | null {
  const fmt = (iso?: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };
  const a = fmt(first);
  const b = fmt(last);
  if (a && b && a !== b) return `${a} – ${b}`;
  if (a) return `Since ${a}`;
  if (b) return `Until ${b}`;
  return null;
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ certificateId: string }> }) {
  const rl = rateLimit(_req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const { certificateId } = await params;
    const upperId = certificateId.toUpperCase();
    const { prisma } = await import('@/lib/prisma');

    // Check all three certificate tables in parallel and pick in priority order.
    const [cert, studioCertPre, contributorCertPre] = await Promise.all([
      prisma.clubCertificate.findUnique({
        where: { certificateId: upperId },
        include: { club: { select: { name: true, slug: true, department: true, logoUrl: true } } },
      }),
      prisma.studioCertificate.findUnique({
        where: { certificateId: upperId },
        include: { org: { select: { name: true, slug: true, logoUrl: true, type: true } } },
      }),
      prisma.contributorCertificate.findUnique({
        where: { certificateId: upperId },
      }),
    ]);
    if (cert) {
      // Resolve the design used for this certificate: event theme first, then
      // the club's custom theme, otherwise the client falls back to the default.
      let theme: any = null;
      try {
        if (cert.eventId) {
          const ev = await prisma.clubEvent.findUnique({
            where: { id: cert.eventId },
            select: { theme: true },
          });
          if (ev?.theme) theme = JSON.parse(ev.theme);
        }
        if (!theme) {
          const { readClubTheme } = await import('@/lib/club-data');
          theme = await readClubTheme(cert.club.slug) || null;
        }
      } catch {
        theme = null;
      }
      const [clubTemplate, clubIssuer] = await Promise.all([
        getTemplate(prisma, cert.templateId),
        getIssuer(prisma, cert.issuedBy),
      ]);
      return NextResponse.json({
        valid: true,
        source: 'club',
        theme,
        template: clubTemplate,
        certificate: {
          certificateId: cert.certificateId,
          memberName: formatPersonName(cert.memberName),
          universityId: cert.universityId,
          department: cert.department,
          session: cert.session,
          post: cert.post,
          eventName: cert.eventName,
          servicePeriod: cert.servicePeriod,
          signatories: cert.signatories ? JSON.parse(cert.signatories) : [],
          issuedAt: cert.issuedAt,
          issuedBy: cert.issuedBy,
          issuer: clubIssuer,
          organization: cert.club.name,
          organizationLogo: cert.club.logoUrl,
          organizationDepartment: cert.club.department,
          organizationSlug: cert.club.slug,
        },
      }, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } });
    }

    const studioCert = studioCertPre;
    if (studioCert) {
      const [studioTemplate, studioIssuer] = await Promise.all([
        getTemplate(prisma, studioCert.templateId),
        getIssuer(prisma, studioCert.issuedBy),
      ]);
      // Live per-event theme: edits in the event's design apply to already-issued certs.
      let studioTheme: any = null;
      try {
        if (studioCert.eventId) {
          const ev = await prisma.studioCertEvent.findUnique({ where: { id: studioCert.eventId }, select: { theme: true } });
          if (ev?.theme) studioTheme = JSON.parse(ev.theme);
        }
      } catch {}
      return NextResponse.json({
        valid: true,
        source: 'studio',
        theme: studioTheme,
        template: studioTemplate,
        certificate: {
          certificateId: studioCert.certificateId,
          memberName: formatPersonName(studioCert.memberName),
          universityId: studioCert.universityId,
          department: studioCert.department,
          session: studioCert.session,
          post: studioCert.post,
          eventName: studioCert.eventName,
          servicePeriod: studioCert.servicePeriod,
          signatories: studioCert.signatories ? JSON.parse(studioCert.signatories) : [],
          issuedAt: studioCert.issuedAt,
          issuedBy: studioCert.issuedBy,
          issuer: studioIssuer,
          organization: studioCert.org.name,
          organizationLogo: studioCert.org.logoUrl,
          organizationType: studioCert.org.type,
          organizationSlug: studioCert.org.slug,
        },
      }, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } });
    }

    const contributorCert = contributorCertPre;
    if (contributorCert) {
      let snapshot: any = null;
      let signatories: any[] = [];
      try { snapshot = JSON.parse(contributorCert.contributionData || 'null'); } catch {}
      try { signatories = JSON.parse(contributorCert.signatories || '[]'); } catch {}
      // One global admin customization applies to every contributor
      // certificate. Read the shared settings row so a saved signature/logo/
      // design is reflected for all contributors immediately, even before an
      // individual row is regenerated.
      let settings: any = null;
      try {
        settings = await prisma.contributorCertificateSettings.findUnique({ where: { id: 'default' } });
      } catch {}

      // Contributor certificates are recognition from IIUC-ARMS as a whole; they
      // are never a club or department certificate and never use a canned
      // signature. The signatory keeps the founder name with both the
      // Programming Light and IIUC-ARMS issuer brands.
      if (settings) {
        const sig: any = {
          name: settings.signatoryName || 'Sayed Atiqur Rahman',
          title: settings.signatoryTitle || 'Founder',
          designation: withContributorIssuer(settings.signatoryDesignation || 'Programming Light'),
          autoSignature: false,
        };
        // Legacy NULL uses the bundled default signature; '' means removed.
        const effectiveSignature = settings.signatureUrl === ''
          ? ''
          : (settings.signatureUrl || DEFAULT_CONTRIBUTOR_SIGNATURE);
        if (effectiveSignature) sig.signatureUrl = effectiveSignature;
        signatories = [sig];
      } else {
        signatories = signatories.map((s: any) => ({
          ...s,
          title: s?.title || 'Founder',
          designation: withContributorIssuer(s?.designation),
          signatureUrl: s?.signatureUrl || DEFAULT_CONTRIBUTOR_SIGNATURE,
          autoSignature: false,
        }));
        if (signatories.length === 0) {
          signatories = [{
            name: 'Sayed Atiqur Rahman',
            title: 'Founder',
            designation: withContributorIssuer('Programming Light'),
            signatureUrl: DEFAULT_CONTRIBUTOR_SIGNATURE,
            autoSignature: false,
          }];
        }
      }

      const effectiveTemplateId = settings ? (settings.templateId || null) : contributorCert.templateId;
      const leadSignatory = signatories.find((s: any) => s?.name);
      const effectiveLogo = normalizeContributorLogo(
        settings?.organizationLogo || contributorCert.organizationLogo,
      );

      return NextResponse.json({
        valid: true,
        source: 'contributor',
        theme: null,
        template: (await getTemplate(prisma, effectiveTemplateId)) || BUILTIN_CONTRIBUTOR_TEMPLATE,
        certificate: {
          certificateId: contributorCert.certificateId,
          memberName: formatPersonName(contributorCert.memberName),
          universityId: contributorCert.universityId || contributorCert.githubLogin,
          department: null,
          session: null,
          post: contributorCert.role || 'Contributor',
          eventName: 'Open Source Contribution',
          servicePeriod: formatPeriod(snapshot?.firstContribution, snapshot?.lastContribution),
          signatories,
          issuedAt: contributorCert.issuedAt,
          issuedBy: contributorCert.issuedBy,
          issuer: leadSignatory
              ? {
                  userId: '',
                  name: leadSignatory.name,
                  title: leadSignatory.title || leadSignatory.designation || null,
                  designation: leadSignatory.designation || null,
                  department: null,
                  clubMemberships: [],
                }
              : null,
          organization: 'IIUC-ARMS',
          organizationLogo: effectiveLogo,
          nameFont: settings?.nameFont || 'Dynalight',
          organizationSlug: 'iiuc-arms',
          githubLogin: contributorCert.githubLogin,
          githubUrl: contributorCert.githubUrl,
          avatarUrl: contributorCert.avatarUrl,
          contributionData: snapshot,
        },
      }, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } });
    }

    return NextResponse.json({ valid: false, error: 'Certificate not found' });
  } catch {
    return NextResponse.json({ valid: false, error: 'Verification failed' }, { status: 500 });
  }
}
