// Per-form team access.
// Maker (createdBy) is the owner. Form members (added by email) are
// admin/moderator for that specific form. Org/club managers also manage
// forms that belong to their organization/club.
//  - manage: edit fields/settings, view responses, open/close
//  - admin:  manage + team management + delete form

import { hasAnyClubRole } from './club-member-roles';

export type FormRole = 'owner' | 'admin' | 'moderator' | null;

interface FormLike {
  id: string;
  kind: string;
  orgSlug?: string | null;
  clubSlug?: string | null;
  createdBy: string;
}

export async function getFormRole(form: FormLike, email: string | null): Promise<FormRole> {
  if (!email) return null;
  const lower = email.toLowerCase();
  if (form.createdBy.toLowerCase() === lower) return 'owner';
  try {
    const { prisma } = await import('@/lib/prisma');
    const { config } = await import('./config');
    const profile = await prisma.profile.findUnique({ where: { userId: email } });
    if (config.isAdminOrAbove(email, profile?.role) || config.isManager(email, profile?.role)) return 'admin';

    const member = await prisma.certificateFormMember.findUnique({
      where: { formId_email: { formId: form.id, email: lower } },
      select: { role: true },
    });
    if (member?.role === 'admin') return 'admin';
    if (member?.role === 'moderator') return 'moderator';

    if (form.kind === 'studio' && form.orgSlug) {
      const { getStudioOrgRole } = await import('./studio-org-access');
      const org = await prisma.studioOrganization.findUnique({ where: { slug: form.orgSlug } });
      if (org) {
        const r = await getStudioOrgRole(org, email);
        if (r === 'owner' || r === 'admin') return 'admin';
        if (r === 'moderator') return 'moderator';
      }
    }
    if (form.kind === 'club' && form.clubSlug) {
      const club = await prisma.club.findUnique({ where: { slug: form.clubSlug } });
      if (club) {
        const membership = await prisma.clubMember.findUnique({ where: { clubId_userId: { clubId: club.id, userId: email } } });
        if (membership) {
          if (membership.isClubAdmin || hasAnyClubRole(membership.clubRoles, ['club_admin'])) return 'admin';
          if (['gs', 'ags'].includes(membership.role) || hasAnyClubRole(membership.clubRoles, ['club_maintainer', 'club_cert_issuer'])) return 'moderator';
        }
      }
    }
  } catch {}
  return null;
}

export function canManageFormRole(role: FormRole): boolean {
  return role === 'owner' || role === 'admin' || role === 'moderator';
}

export function canAdminFormRole(role: FormRole): boolean {
  return role === 'owner' || role === 'admin';
}
