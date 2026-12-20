// Studio organization team access.
// The creator is the owner. Admins/moderators are added by email
// (StudioOrgMember) and can log in to manage the organization:
//  - owner/admin/moderator ("manage"): events, certificates, forms,
//    form-request reviews, theme/design, logo
//  - owner/admin ("administer"): team management + org settings

export type StudioOrgRole = 'owner' | 'admin' | 'moderator' | null;

interface OrgLike {
  id: string;
  createdBy: string;
}

export async function getStudioOrgRole(org: OrgLike, email: string | null): Promise<StudioOrgRole> {
  if (!email) return null;
  const lower = email.toLowerCase();
  if (org.createdBy.toLowerCase() === lower) return 'owner';
  try {
    const { prisma } = await import('@/lib/prisma');
    const member = await prisma.studioOrgMember.findUnique({
      where: { orgId_email: { orgId: org.id, email: lower } },
      select: { role: true },
    });
    if (member?.role === 'admin') return 'admin';
    if (member?.role === 'moderator') return 'moderator';
  } catch {}
  return null;
}

export function canManageStudioOrg(role: StudioOrgRole): boolean {
  return role === 'owner' || role === 'admin' || role === 'moderator';
}

export function canAdministerStudioOrg(role: StudioOrgRole): boolean {
  return role === 'owner' || role === 'admin';
}
