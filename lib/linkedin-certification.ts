export interface LinkedInCertificationFields {
  name: string;
  organizationName: string;
  issueMonth: string;
  issueYear: string;
  credentialId: string;
  credentialUrl: string;
}

export function defaultLinkedInCertification(
  cert: any,
  previewLink: string,
): LinkedInCertificationFields {
  const issued = cert?.issuedAt ? new Date(cert.issuedAt) : new Date();
  const validIssued = !isNaN(issued.getTime()) ? issued : new Date();
  const eventName = String(cert?.eventName || '').trim();
  const post = String(cert?.post || '').trim();
  const rawOrganization = String(
    cert?.organization || cert?.club?.name || cert?.org?.name || 'IIUC ARMS',
  ).trim();
  const organization = /^iiuc[\s-]*arms$/i.test(rawOrganization) ? 'IIUC ARMS' : rawOrganization;

  const isContributor =
    cert?.source === 'contributor' ||
    !!cert?.contributionData ||
    /^iiuc[\s-]*arms$/i.test(organization);

  let name = 'Certificate of Recognition';
  if (isContributor) name = 'Open Source Contribution to IIUC ARMS';
  else if (eventName) name = eventName;
  else if (post) name = `${post} Certificate`;

  return {
    name,
    organizationName: organization || 'IIUC ARMS',
    issueMonth: String(validIssued.getMonth() + 1),
    issueYear: String(validIssued.getFullYear()),
    credentialId: String(cert?.certificateId || '').trim(),
    credentialUrl: String(previewLink || '').trim(),
  };
}

export function buildLinkedInCertificationUrl(fields: LinkedInCertificationFields): string {
  const params = new URLSearchParams();
  params.set('startTask', 'CERTIFICATION_NAME');
  params.set('name', fields.name.trim());
  if (fields.organizationName.trim()) params.set('organizationName', fields.organizationName.trim());
  if (fields.issueMonth.trim()) params.set('issueMonth', fields.issueMonth.trim());
  if (fields.issueYear.trim()) params.set('issueYear', fields.issueYear.trim());
  if (fields.credentialId.trim()) params.set('certId', fields.credentialId.trim());
  if (fields.credentialUrl.trim()) params.set('certUrl', fields.credentialUrl.trim());
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

export const LINKEDIN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
