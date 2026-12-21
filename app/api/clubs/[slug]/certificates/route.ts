import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { config } from '@/lib/config';
import { normalizeUniversityId } from '@/lib/utils';
import { hasPermission } from '@/lib/permissions';
import { hasAnyClubRole, parseClubRoles } from '@/lib/club-member-roles';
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

// Every certificate recipient is treated as a member: ensure a (stub) Profile +
// club membership exists so the person appears in the member list and their
// certificates stay linked. Already-registered students link their real account.
async function ensureRecipientMember(clubId: string, cert: { memberName: string; universityId: string; department: string }) {
  try {
    const { prisma } = await import('@/lib/prisma');
    const uniId = normalizeUniversityId(cert.universityId || '');
    const name = formatPersonName(cert.memberName);
    const dept = cert.department?.trim();
    if (!uniId || !name) return;

    const existing = await prisma.profile.findFirst({ where: { universityId: uniId } });
    if (existing) {
      await prisma.clubMember.upsert({
        where: { clubId_userId: { clubId, userId: existing.userId } },
        update: {},
        create: { clubId, userId: existing.userId, role: 'member', assignedBy: 'system' },
      });
      return;
    }

    const userId = `stub.uid.${uniId.toLowerCase()}`;
    await prisma.profile.upsert({
      where: { userId },
      update: { name: name || undefined, department: dept || undefined, universityId: uniId },
      create: { userId, name, department: dept || undefined, universityId: uniId },
    });
    await prisma.clubMember.upsert({
      where: { clubId_userId: { clubId, userId } },
      update: {},
      create: { clubId, userId, role: 'member', assignedBy: 'system' },
    });
  } catch {}
}

async function canIssueCertificates(email: string, clubId: string): Promise<boolean> {
  const { prisma } = await import('@/lib/prisma');
  const profile = await prisma.profile.findUnique({ where: { userId: email } });
  const role = config.getEffectiveRole(email, profile?.role);

  // Site-wide: admin/manager always allowed
  if (config.isAdminOrAbove(email, profile?.role)) return true;
  if (config.isManager(email, profile?.role)) return true;

  // Site-wide: has issueCertificates permission (admin-togglable in Permissions tab)
  if (await hasPermission('issueCertificates', role, false, email)) return true;

  // Club-level: must be a member
  const member = await prisma.clubMember.findUnique({
    where: { clubId_userId: { clubId, userId: email } }
  });
  if (!member) return false;

  // Club officer roles (GS/AGS always allowed)
  if (['gs', 'ags'].includes(member.role)) return true;

  // Club permission roles (club_admin, club_maintainer, club_cert_issuer)
  if (hasAnyClubRole(member.clubRoles, ['club_admin', 'club_maintainer', 'club_cert_issuer'])) return true;

  return false;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const url = new URL(req.url);
    const search = url.searchParams.get('search');
    const universityId = url.searchParams.get('universityId');
    const eventId = url.searchParams.get('eventId');
    const { slug } = await params;
    if (!slug) return NextResponse.json({ certificates: [] });
    const { prisma } = await import('@/lib/prisma');
    const club = await prisma.club.findUnique({ where: { slug } });
    if (!club) return NextResponse.json({ certificates: [] });

    const where: any = { clubId: club.id };
    if (eventId) {
      where.eventId = eventId;
    }
    if (search) {
      where.OR = [
        { memberName: { contains: search } },
        { certificateId: { contains: search } },
        { universityId: { contains: search } },
      ];
    } else if (universityId) {
      where.universityId = universityId;
    }

    const certificates = await prisma.clubCertificate.findMany({
      where,
      orderBy: { issuedAt: 'desc' },
      take: 100,
    });
    return NextResponse.json({ certificates: certificates.map(c => ({ ...c, memberName: formatPersonName(c.memberName) })) });
  } catch {
    return NextResponse.json({ certificates: [] });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const club = await prisma.club.findUnique({ where: { slug } });
    if (!club) return NextResponse.json({ error: 'Club not found' }, { status: 404 });

    if (!(await canIssueCertificates(email, club.id))) {
      return NextResponse.json({ error: 'Not authorized to issue certificates' }, { status: 403 });
    }

    const body = await req.json();
    const { certificates } = body;
    if (!Array.isArray(certificates) || certificates.length === 0) {
      return NextResponse.json({ error: 'certificates array required' }, { status: 400 });
    }

    if (certificates.length > 500) {
      return NextResponse.json({ error: 'Too many certificates in one batch (max 500). Please split the file.' }, { status: 400 });
    }

    // Resolve the design used when the caller doesn't pick one explicitly:
    // a club-scoped default wins, then a global default.
    let defaultTemplateId: string | null = null;
    try {
      const tpl = await prisma.certificateTemplate.findFirst({
        where: { scope: 'club', isDefault: true },
        orderBy: { updatedAt: 'desc' },
        select: { id: true },
      }) || await prisma.certificateTemplate.findFirst({
        where: { scope: 'global', isDefault: true },
        orderBy: { updatedAt: 'desc' },
        select: { id: true },
      });
      defaultTemplateId = tpl?.id || null;
    } catch {}

    const created: any[] = [];
    const results: Array<{ index: number; status: 'success' | 'error'; certificateId?: string; error?: string }> = [];
    for (let i = 0; i < certificates.length; i++) {
      const cert = certificates[i];
      try {
        const { memberName, universityId, department, session, post, eventName, servicePeriod, signatories } = cert;
        const uniId = normalizeUniversityId(universityId);
        if (!memberName?.trim() || !uniId || !department?.trim()) {
          results.push({ index: i, status: 'error', error: 'Name, university ID and department are required' });
          continue;
        }
        let certificateId = generateCertId();
        let c: any = null;
        for (let attempt = 0; attempt < 3 && !c; attempt++) {
          try {
            c = await prisma.clubCertificate.create({
              data: {
                certificateId,
                clubId: club.id,
                eventId: cert.eventId || null,
                memberName: formatPersonName(memberName),
                universityId: uniId,
                department: department.trim(),
                session: session || null,
                post: post || null,
                eventName: eventName || null,
                servicePeriod: servicePeriod || null,
                signatories: signatories ? JSON.stringify(signatories) : null,
                email: typeof cert.email === 'string' && cert.email.trim() ? cert.email.trim().toLowerCase() : null,
                issuedBy: email,
                templateId: cert.templateId || defaultTemplateId,
              },
            });
          } catch (e: any) {
            // Retry only on a rare certificateId collision.
            if (String(e?.message || '').toLowerCase().includes('unique') && attempt < 2) {
              certificateId = generateCertId();
              continue;
            }
            throw e;
          }
        }
        created.push(c);
        results.push({ index: i, status: 'success', certificateId: c.certificateId });
        // Recipients become members (stub profile auto-created when needed).
        await ensureRecipientMember(club.id, { memberName: formatPersonName(memberName), universityId: uniId, department: department.trim() });
      } catch (e: any) {
        console.error('[cert-issue] row failed:', e?.message || e);
        results.push({ index: i, status: 'error', error: e?.message || 'Failed to create certificate' });
      }
    }

    return NextResponse.json({
      success: created.length > 0,
      certificates: created,
      count: created.length,
      summary: { total: certificates.length, created: created.length, failed: certificates.length - created.length },
      results,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to issue certificates' }, { status: 500 });
  }
}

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

    if (!(await canIssueCertificates(email, club.id))) {
      return NextResponse.json({ error: 'Not authorized to edit certificates' }, { status: 403 });
    }

    const body = await req.json();
    const { certificateId, data } = body;
    if (!certificateId || !data) {
      return NextResponse.json({ error: 'certificateId and data required' }, { status: 400 });
    }

    const { memberName, universityId, department, session, post, eventName, servicePeriod, signatories } = data || {};
    const uniId = normalizeUniversityId(universityId);
    if (!memberName?.trim() || !uniId || !department?.trim()) {
      return NextResponse.json({ error: 'memberName, universityId, department are required' }, { status: 400 });
    }

    const existing = await prisma.clubCertificate.findFirst({
      where: { certificateId, clubId: club.id },
    });
    if (!existing) return NextResponse.json({ error: 'Certificate not found' }, { status: 404 });

    const updated = await prisma.clubCertificate.update({
      where: { id: existing.id },
      data: {
        memberName: formatPersonName(memberName),
        universityId: uniId,
        department: department.trim(),
        session: session || null,
        post: post || null,
        eventName: eventName || null,
        servicePeriod: servicePeriod || null,
        signatories: signatories ? JSON.stringify(signatories) : null,
        templateId: (data as any)?.templateId || null,
      },
    });

    return NextResponse.json({ success: true, certificate: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update certificate' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.faculty);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');
    const club = await prisma.club.findUnique({ where: { slug } });
    if (!club) return NextResponse.json({ error: 'Club not found' }, { status: 404 });

    // ARMS admins/managers, club admins/maintainers/cert issuers and GS/AGS
    // (canIssueCertificates covers all of these) may delete certificates.
    if (!(await canIssueCertificates(email, club.id))) {
      return NextResponse.json({ error: 'Not authorized to delete certificates' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const certificateId = String(req.nextUrl.searchParams.get('certificateId') || (body as any)?.certificateId || '');
    if (!certificateId) return NextResponse.json({ error: 'certificateId required' }, { status: 400 });

    const deleted = await prisma.clubCertificate.deleteMany({
      where: { certificateId, clubId: club.id },
    });
    await prisma.certificateFormRequest.deleteMany({ where: { certificateId } }).catch(() => {});

    if (deleted.count === 0) {
      return NextResponse.json({ error: 'Certificate not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete certificate' }, { status: 500 });
  }
}
