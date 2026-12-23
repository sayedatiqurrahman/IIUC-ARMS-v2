// Shared HTML/CSS certificate template engine.
// Templates use {{placeholder}} tokens which are replaced at render time.

import { googleFontHref, normalizeFontFamily } from './google-fonts';
import { formatPersonName } from './name-format';

export interface CertTemplateAttribute {
  key: string;
  label: string;
  group: 'certificate' | 'recipient' | 'organization' | 'contributor' | 'system';
  sample: string;
  description: string;
}

export const CERT_TEMPLATE_ATTRIBUTES: CertTemplateAttribute[] = [
  { key: 'certificateId', label: 'Certificate ID', group: 'certificate', sample: 'IIUC-XKMR-B572-ETGQ', description: 'Unique certificate ID printed on the certificate and used by the verification page.' },
  { key: 'memberName', label: 'Recipient name', group: 'recipient', sample: 'Sayed Atiqur Rahman', description: 'Full name of the recipient as it should appear on the certificate.' },
  { key: 'universityId', label: 'University ID', group: 'recipient', sample: 'C243155', description: "Recipient's university/student ID." },
  { key: 'department', label: 'Department', group: 'recipient', sample: 'Computer Science & Engineering', description: 'Department name of the recipient.' },
  { key: 'session', label: 'Session', group: 'recipient', sample: '2022-2023', description: 'Academic session or batch (may be empty).' },
  { key: 'post', label: 'Post / role', group: 'recipient', sample: 'General Secretary', description: "Recipient's post, role or designation in the organization." },
  { key: 'eventName', label: 'Event name', group: 'certificate', sample: 'Annual Programming Contest', description: 'Event/program name (empty for contributor certificates).' },
  { key: 'servicePeriod', label: 'Service period', group: 'certificate', sample: 'Jan 2025 – Dec 2025', description: 'Period of service or contribution.' },
  { key: 'organization', label: 'Organization / club', group: 'organization', sample: 'IIUC Computer Club', description: 'Issuing organization/club name. Contributor certificates use "IIUC-ARMS".' },
  { key: 'organizationLogo', label: 'Organization logo URL', group: 'organization', sample: '/arms-logo.png', description: 'Logo URL of the issuing organization/club. Theme previews default to the QSIS club logo (/qsis-logo.jpg); for a specific organization its own uploaded logo is used directly instead. University seals use /iiuc-logo.png. Contributor certificates default to /arms-logo.png.' },
  { key: 'universityLogo', label: 'University logo URL', group: 'organization', sample: '/iiuc-logo.png', description: 'University (IIUC) seal, shown by default (empty when the university logo is disabled). Use alongside {{organizationLogo}} for the classic two-logo header.' },
  { key: 'organizationLogosHtml', label: 'Logo strip (HTML)', group: 'organization', sample: '<span class="cert-logos-strip">...</span>', description: 'Bordered strip with every issuing club/org logo in a row (multi-club events like Ramadan), followed by the university logo when enabled. Place it in the header instead of a single logo.' },
  { key: 'issuedBy', label: 'Issued by', group: 'organization', sample: 'IIUC-ARMS', description: 'Name/email of the issuer.' },
  { key: 'issuedAt', label: 'Issue date', group: 'certificate', sample: '2026-11-08', description: 'Issue date in YYYY-MM-DD format.' },
  { key: 'issuedAtLong', label: 'Issue date (long)', group: 'certificate', sample: 'November 8, 2026', description: 'Issue date in long human-readable format.' },
  { key: 'signatoriesHtml', label: 'Signatories block (HTML)', group: 'system', sample: '<div class="sig">...</div>', description: 'Ready-made HTML block with every signatory (name, title, designation). Place it where the signature line belongs.' },
  { key: 'qrCode', label: 'Verification QR code (HTML)', group: 'system', sample: '<img src="data:image/png;base64,...">', description: 'Ready-made <img> QR code linking to the public verification page.' },
  { key: 'verifyUrl', label: 'Verification URL', group: 'system', sample: 'https://arms.iiuc.net/certificate/preview/IIUC-...', description: 'Plain verification URL. Use it in a link; use {{qrCode}} for the QR image.' },
  { key: 'siteUrl', label: 'Site URL', group: 'system', sample: 'https://arms.iiuc.net', description: 'Base URL of the IIUC-ARMS site.' },
  { key: 'githubLogin', label: 'GitHub username', group: 'contributor', sample: 'sayedatiqurrahman', description: "Contributor's GitHub username." },
  { key: 'githubUrl', label: 'GitHub profile URL', group: 'contributor', sample: 'https://github.com/sayedatiqurrahman', description: "Contributor's GitHub profile URL." },
  { key: 'avatarUrl', label: 'GitHub avatar URL', group: 'contributor', sample: 'https://avatars.githubusercontent.com/u/...', description: "Contributor's GitHub avatar image URL." },
  { key: 'role', label: 'Contributor role', group: 'contributor', sample: 'Founder & Lead', description: 'Contributor role (same value as post for contributor certificates).' },
  { key: 'codeCommits', label: 'Code commits', group: 'contributor', sample: '656', description: 'Number of commits to the source-code repository.' },
  { key: 'dataCommits', label: 'Data commits', group: 'contributor', sample: '231', description: 'Number of commits/files contributed to the academic-files repository.' },
  { key: 'totalCommits', label: 'Total commits', group: 'contributor', sample: '887', description: 'Total commits across both repositories.' },
  { key: 'issueContributions', label: 'Issues opened', group: 'contributor', sample: '12', description: 'Number of GitHub issues opened.' },
  { key: 'designContributions', label: 'Designs published', group: 'contributor', sample: '3', description: 'Number of Creative Hub designs published.' },
  { key: 'prCount', label: 'Pull requests', group: 'contributor', sample: '4', description: 'Number of pull requests.' },
  { key: 'totalContributions', label: 'Total contributions', group: 'contributor', sample: '902', description: 'Overall contribution score (commits + issues + designs).' },
  { key: 'contributionSummary', label: 'Contribution summary', group: 'contributor', sample: '887 commits · 12 issues · 3 designs', description: 'Short human-readable contribution summary. Empty for club/studio certificates.' },
  { key: 'contributionDetails', label: 'Contribution details (HTML)', group: 'contributor', sample: '<ul class="contrib-list">...</ul>', description: 'Ready-made HTML list with the contribution breakdown.' },
  { key: 'firstContribution', label: 'First contribution', group: 'contributor', sample: 'Jan 2024', description: 'Month/year of the first contribution.' },
  { key: 'lastContribution', label: 'Latest contribution', group: 'contributor', sample: 'Nov 2026', description: 'Month/year of the latest contribution.' },
  { key: 'founderName', label: 'Founder name', group: 'organization', sample: 'Sayed Atiqur Rahman', description: "Founder's name, for signature blocks." },
  { key: 'founderTitle', label: 'Founder title', group: 'organization', sample: 'Founder, IIUC-ARMS', description: "Founder's title." },
  { key: 'nameFont', label: 'Recipient name font', group: 'system', sample: 'Dynalight', description: 'Google Font family selected for the recipient name (set in the admin / studio font picker).' },
];

export const MAX_TEMPLATE_HTML = 200_000;
export const MAX_TEMPLATE_CSS = 100_000;

const DANGEROUS_TAGS = /<\s*(script|iframe|object|embed|link|meta|base|form|input|button|textarea|select)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const DANGEROUS_SELF_CLOSING = /<\s*(script|iframe|object|embed|link|meta|base)\b[^>]*\/?\s*>/gi;
const DANGEROUS_ATTRS = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const JAVASCRIPT_URL = /(?:href|src|action|formaction)\s*=\s*(?:"|')?\s*javascript:[^"'>\s]*/gi;

export function sanitizeTemplateHtml(input: string): string {
  return String(input || '')
    .replace(DANGEROUS_TAGS, '')
    .replace(DANGEROUS_SELF_CLOSING, '')
    .replace(DANGEROUS_ATTRS, '')
    .replace(JAVASCRIPT_URL, '');
}

export function sanitizeTemplateCss(input: string): string {
  return String(input || '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/behavior\s*:/gi, '')
    .replace(/-moz-binding\s*:/gi, '')
    .replace(/url\s*\(\s*(['"]?)\s*javascript:[^)]*\)/gi, 'url()');
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(value?: string | null, long = false): string {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  return long
    ? d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : d.toISOString().slice(0, 10);
}

function formatMonth(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function buildSignatoriesHtml(signatories: any[]): string {
  if (!Array.isArray(signatories) || signatories.length === 0) return '';
  return signatories
    .filter((s) => s && s.name)
    .map(
      (s) => `<div class="sig">` +
        (s.signatureUrl ? `<img class="sig-image" src="${escapeHtml(s.signatureUrl)}" alt="" />` : '') +
        `<div class="sig-line"></div><div class="sig-name">${escapeHtml(formatPersonName(s.name))}</div>` +
        (s.title ? `<div class="sig-title">${escapeHtml(s.title)}</div>` : '') +
        (s.designation ? `<div class="sig-designation">${escapeHtml(s.designation)}</div>` : '') +
        `</div>`,
    )
    .join('');
}

function buildContributionDetails(c: any): string {
  if (!c || !c.totals) return '';
  const items: string[] = [];
  if (c.totals.code) items.push(`<li><strong>${c.totals.code}</strong> commits to the source-code repository</li>`);
  if (c.totals.data) items.push(`<li><strong>${c.totals.data}</strong> commits to the academic-files repository</li>`);
  if (c.totals.issues) items.push(`<li><strong>${c.totals.issues}</strong> issues opened</li>`);
  if (c.totals.designs) items.push(`<li><strong>${c.totals.designs}</strong> Creative Hub designs published</li>`);
  if (c.totals.prs) items.push(`<li><strong>${c.totals.prs}</strong> pull requests</li>`);
  if (items.length === 0) return '';
  return `<ul class="contrib-list">${items.join('')}</ul>`;
}

function buildContributionSummary(c: any): string {
  if (!c || !c.totals) return '';
  const parts: string[] = [];
  const commits = (c.totals.code || 0) + (c.totals.data || 0);
  if (commits) parts.push(`${commits} commit${commits === 1 ? '' : 's'}`);
  if (c.totals.issues) parts.push(`${c.totals.issues} issue${c.totals.issues === 1 ? '' : 's'}`);
  if (c.totals.designs) parts.push(`${c.totals.designs} design${c.totals.designs === 1 ? '' : 's'}`);
  if (c.totals.prs) parts.push(`${c.totals.prs} pull request${c.totals.prs === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

export interface TemplateValuesOptions {
  siteUrl?: string;
  qrDataUrl?: string;
  founderName?: string;
}

// Bordered strip of issuing logos (multi-club events) + university seal.
export function buildLogoStripHtml(cert: any): string {
  const logos: string[] = [];
  const push = (u: any) => {
    const s = String(u || '').trim();
    if (s && !logos.includes(s)) logos.push(s);
  };
  if (Array.isArray(cert?.organizationLogos)) cert.organizationLogos.forEach(push);
  push(cert?.organizationLogo);
  const uni = cert?.universityLogo !== undefined && cert?.universityLogo !== null ? cert.universityLogo : '/iiuc-logo.png';
  push(uni);
  if (logos.length === 0) return '';
  const chip = (u: string) => `<img class="cert-logo-chip" src="${escapeHtml(u)}" alt="" style="height:46px;width:46px;object-fit:contain;border:1px solid rgba(0,0,0,0.18);border-radius:10px;padding:4px;background:#ffffff;" />`;
  return `<span class="cert-logos-strip" style="display:inline-flex;gap:10px;align-items:center;flex-wrap:wrap;">${logos.map(chip).join('')}</span>`;
}

export function buildTemplateValues(cert: any, opts: TemplateValuesOptions = {}): Record<string, string> {
  const c = cert?.contributionData || null;
  const siteUrl = opts.siteUrl || 'https://arms.iiuc.net';
  const verifyUrl = `${siteUrl}/certificate/preview/${cert?.certificateId || ''}`;
  const commits = c?.totals ? (c.totals.code || 0) + (c.totals.data || 0) : 0;

  return {
    certificateId: escapeHtml(cert?.certificateId || ''),
    memberName: escapeHtml(formatPersonName(cert?.memberName || '')),
    universityId: escapeHtml(cert?.universityId || ''),
    department: escapeHtml(cert?.department || ''),
    session: escapeHtml(cert?.session || ''),
    post: escapeHtml(cert?.post || ''),
    eventName: escapeHtml(cert?.eventName || ''),
    servicePeriod: escapeHtml(cert?.servicePeriod || ''),
    organization: escapeHtml(cert?.organization || 'IIUC-ARMS'),
    organizationLogo: escapeHtml(cert?.organizationLogo || ''),
    universityLogo: escapeHtml(cert?.universityLogo !== undefined && cert?.universityLogo !== null ? cert.universityLogo : '/iiuc-logo.png'),
    organizationLogosHtml: buildLogoStripHtml(cert),
    issuedBy: escapeHtml(cert?.issuedBy || ''),
    issuedAt: escapeHtml(formatDate(cert?.issuedAt)),
    issuedAtLong: escapeHtml(formatDate(cert?.issuedAt, true)),
    signatoriesHtml: buildSignatoriesHtml(cert?.signatories || []),
    qrCode: opts.qrDataUrl
      ? `<img class="cert-qr" src="${escapeHtml(opts.qrDataUrl)}" alt="Verification QR code" />`
      : '',
    verifyUrl: escapeHtml(verifyUrl),
    siteUrl: escapeHtml(siteUrl),
    githubLogin: escapeHtml(cert?.githubLogin || c?.login || ''),
    githubUrl: escapeHtml(cert?.githubUrl || c?.githubUrl || ''),
    avatarUrl: escapeHtml(cert?.avatarUrl || c?.avatarUrl || ''),
    role: escapeHtml(cert?.post || c?.role || ''),
    codeCommits: escapeHtml(c?.totals?.code ?? ''),
    dataCommits: escapeHtml(c?.totals?.data ?? ''),
    totalCommits: escapeHtml(commits || ''),
    issueContributions: escapeHtml(c?.totals?.issues ?? ''),
    designContributions: escapeHtml(c?.totals?.designs ?? ''),
    prCount: escapeHtml(c?.totals?.prs ?? ''),
    totalContributions: escapeHtml(c?.totals?.total ?? ''),
    contributionSummary: escapeHtml(buildContributionSummary(c)),
    contributionDetails: buildContributionDetails(c),
    firstContribution: escapeHtml(formatMonth(c?.firstContribution)),
    lastContribution: escapeHtml(formatMonth(c?.lastContribution)),
    founderName: escapeHtml(formatPersonName(opts.founderName || 'Sayed Atiqur Rahman')),
    founderTitle: escapeHtml('Founder, IIUC-ARMS'),
    nameFont: normalizeFontFamily(cert?.nameFont) || 'Dynalight',
  };
}

const BASE_GOOGLE_FONTS = [
  'Dynalight',
  'Fleur De Leah',
  'Great Vibes',
  'Allura',
  'Cinzel',
  'Playfair Display',
  'Dancing Script',
  'Inter',
  'Hind Siliguri',
];
const BASE_GOOGLE_FONT_BASE_LINK =
  'https://fonts.googleapis.com/css2?family=Dynalight&family=Fleur+De+Leah&family=Great+Vibes&family=Allura&family=Cinzel:wght@500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;1,500&family=Dancing+Script:wght@600;700&family=Inter:wght@400;500;600;700&family=Hind+Siliguri:wght@400;500;600;700&display=swap';

const SYSTEM_FONT_NAMES = new Set([
  'serif', 'sans-serif', 'cursive', 'monospace', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif',
  'ui-monospace', 'inherit', 'initial', 'unset', 'revert', 'times', 'times new roman', 'georgia',
  'arial', 'helvetica', 'helvetica neue', 'segoe ui', 'courier', 'courier new', 'verdana', 'tahoma',
  'trebuchet ms', 'calibri', 'cambria', 'garamond', 'palatino', 'book antiqua', 'arial black',
  'impact', 'comic sans ms', 'consolas', 'monaco', 'menlo', 'lucida console', 'optima',
]);

function extractCssFontFamilies(css: string): string[] {
  const found: string[] = [];
  const re = /font-family\s*:\s*([^;}{]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(css)) !== null) {
    for (const raw of match[1].split(',')) {
      const name = normalizeFontFamily(raw);
      if (!name) continue;
      const lower = name.toLowerCase();
      if (SYSTEM_FONT_NAMES.has(lower) || lower.startsWith('var(') || lower.startsWith('inherit')) continue;
      found.push(name);
    }
  }
  return found;
}

export function renderTemplateDocument(html: string, css: string, values: Record<string, string>): string {
  const nameFont = normalizeFontFamily(values?.nameFont) || 'Dynalight';
  const safeCss = sanitizeTemplateCss(css || '').replace(/\{\{\s*nameFont\s*\}\}/g, nameFont);

  const baseSet = new Set(BASE_GOOGLE_FONTS.map(f => f.toLowerCase()));
  const extraFonts: string[] = [];
  const seenExtra = new Set<string>();
  const addExtra = (family: string) => {
    const normalized = normalizeFontFamily(family);
    const key = normalized.toLowerCase();
    if (!normalized || baseSet.has(key) || seenExtra.has(key)) return;
    seenExtra.add(key);
    extraFonts.push(normalized);
  };
  addExtra(nameFont);
  for (const family of extractCssFontFamilies(safeCss)) addExtra(family);
  const extraHref = extraFonts.length > 0 ? googleFontHref(extraFonts.slice(0, 12)) : '';

  const source = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="${BASE_GOOGLE_FONT_BASE_LINK}" rel="stylesheet" />
${extraHref ? `<link href="${extraHref}" rel="stylesheet" />` : ''}
<style>${safeCss}</style>
</head>
<body>
${sanitizeTemplateHtml(html || '')}
</body>
</html>`;

  return source.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : '';
  });
}

export const DEFAULT_TEMPLATE_HTML = `<div class="cert">
  <div class="cert-border">
    <div class="cert-top">
      <img class="cert-logo" src="{{organizationLogo}}" alt="" />
      <div class="cert-org">{{organization}}</div>
    </div>
    <div class="cert-title">CERTIFICATE</div>
    <div class="cert-subtitle">OF APPRECIATION</div>
    <div class="cert-intro">This is to certify that</div>
    <div class="cert-name">{{memberName}}</div>
    <div class="cert-rule"></div>
    <div class="cert-body">
      <p class="cert-role">{{post}}<span class="cert-org-inline">&nbsp;&middot;&nbsp;{{organization}}</span></p>
      <p class="cert-event">{{eventName}}</p>
      <p class="cert-summary">{{contributionSummary}}</p>
      {{contributionDetails}}
      <p class="cert-meta">Certificate ID: <strong>{{certificateId}}</strong> &middot; Issued {{issuedAtLong}}</p>
    </div>
    <div class="cert-footer">
      <div class="cert-sigs">{{signatoriesHtml}}</div>
      <div class="cert-qr-wrap">{{qrCode}}<div class="cert-qr-label">Scan to verify</div></div>
    </div>
  </div>
</div>`;

export const DEFAULT_TEMPLATE_CSS = `* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #ffffff; }
body { font-family: 'Inter', 'Segoe UI', Arial, sans-serif; color: #1a1a2e; }
.cert { width: 1123px; height: 794px; padding: 28px; background: #f7f5ef; }
.cert-border { position: relative; width: 100%; height: 100%; border: 3px solid #0f766e; outline: 1px solid #c9a227; outline-offset: -10px; padding: 48px 64px; display: flex; flex-direction: column; align-items: center; background: #fffdf7; }
.cert-top { display: flex; align-items: center; gap: 14px; }
.cert-logo { width: 54px; height: 54px; object-fit: contain; }
.cert-org { font-size: 20px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #0f766e; }
.cert-title { margin-top: 22px; font-family: Georgia, 'Times New Roman', serif; font-size: 58px; letter-spacing: 10px; font-weight: 700; color: #0f766e; white-space: nowrap; }
.cert-subtitle { font-size: 16px; letter-spacing: 8px; color: #c9a227; font-weight: 700; white-space: nowrap; }
.cert-intro { margin-top: 26px; font-size: 17px; letter-spacing: 2px; color: #555; white-space: nowrap; }
.cert-name { margin-top: 8px; font-family: 'Dynalight', 'Great Vibes', cursive; font-size: 62px; font-weight: 400; line-height: 1.05; color: #1a1a2e; text-align: center; word-break: break-word; }
.cert-org-inline { color: #555; font-size: 14px; white-space: nowrap; }
.cert-rule { width: 62%; height: 2px; background: linear-gradient(90deg, transparent, #c9a227, transparent); margin: 10px 0 18px; }
.cert-body { text-align: center; font-size: 16px; line-height: 1.6; max-width: 760px; color: #333; }
.cert-body p { margin: 6px 0; }
.contrib-list { list-style: none; margin: 10px 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 22px; font-size: 14px; width: 100%; }
.contrib-list li { background: #0f766e0d; border: 1px solid #0f766e26; border-radius: 999px; padding: 4px 12px; white-space: nowrap; }
.cert-meta { font-size: 12px; color: #777; margin-top: 14px !important; white-space: nowrap; }
.cert-footer { margin-top: auto; width: 100%; display: flex; align-items: flex-end; justify-content: space-between; }
.cert-sigs { display: flex; gap: 46px; }
.sig { text-align: center; min-width: 160px; }
.sig-image { display: block; height: 34px; max-width: 150px; object-fit: contain; margin: 0 auto 2px; }
.sig-line { width: 160px; height: 1px; background: #1a1a2e; margin: 0 auto 8px; }
.sig-name { font-weight: 700; font-size: 14px; }
.sig-title { font-size: 12px; color: #555; }
.sig-designation { font-size: 11px; color: #888; }
.cert-qr-wrap { text-align: center; }
.cert-qr { width: 86px; height: 86px; display: block; }
.cert-qr-label { font-size: 9px; color: #888; margin-top: 4px; text-transform: uppercase; letter-spacing: 1px; }
@media print { .cert { width: 100%; height: 100vh; } }`;

// ---------------------------------------------------------------------------
// Built-in contributor certificate
//
// Contributor certificates are recognition from IIUC-ARMS as a whole (not a
// club and not a department). This design is used automatically unless the
// admin selects a custom contributor template.
// ---------------------------------------------------------------------------

export const CONTRIBUTOR_TEMPLATE_HTML = `<div class="cc-cert">
  <div class="cc-frame">
    <img class="cc-watermark" src="/pl-logo.png" alt="" />
    <header class="cc-head">
      <div class="cc-brand">
        <img class="cc-logo" src="{{organizationLogo}}" alt="IIUC-ARMS" />
        <div>
          <div class="cc-brand-name">IIUC-ARMS</div>
          <div class="cc-brand-sub">Open Source Community</div>
        </div>
      </div>
    </header>

    <main class="cc-main">
      <h1 class="cc-title">CERTIFICATE OF RECOGNITION</h1>
      <p class="cc-intro">This certificate is proudly presented to</p>
      <div class="cc-name">{{memberName}}</div>
      <div class="cc-rule"></div>
      <p class="cc-text">
        in recognition of outstanding open-source contributions to
        <strong>IIUC-ARMS</strong> and the IIUC student community.
      </p>
      <p class="cc-role">{{post}}<span class="cc-dot">&bull;</span>IIUC-ARMS</p>

      <div class="cc-highlights">{{contributionDetails}}</div>
      <p class="cc-note">{{contributionSummary}}</p>
    </main>

    <footer class="cc-foot">
      <div class="cc-signature">{{signatoriesHtml}}</div>
      <div class="cc-foot-right">
        <div class="cc-presented">
          <img src="/pl-logo.png" alt="Programming Light" />
          <span>Presented by <strong><a href="https://www.linkedin.com/company/iiucarms/" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none;">Programming Light</a></strong> &middot; IIUC-ARMS</span>
        </div>
        <div class="cc-qr-box">
          {{qrCode}}
          <span>Scan to verify</span>
        </div>
      </div>
    </footer>

    <div class="cc-meta">
      <span>Certificate ID: <strong>{{certificateId}}</strong></span>
      <span>Issued {{issuedAtLong}}</span>
      <span>Verified at arms.iiuc.net</span>
    </div>
  </div>
</div>`;

// The contributor certificate is an IIUC-ARMS recognition, so its main logo is
// always the IIUC-ARMS mark. Older certificates stored the Programming Light
// logo here — normalize those (and empty values) to the IIUC-ARMS logo.
export const CONTRIBUTOR_MAIN_LOGO = '/arms-logo.png';
// Default founder signature bundled with the app; admin uploads/URLs override it.
export const DEFAULT_CONTRIBUTOR_SIGNATURE = '/personal-online-signature.png';
export function normalizeContributorLogo(value?: string | null): string {
  const v = (value || '').trim();
  if (!v || v === '/pl-logo.png' || v === '/arms-logo-icon.png') return CONTRIBUTOR_MAIN_LOGO;
  return v;
}

// Contributor certificates are issued by IIUC-ARMS as a whole, with
// Programming Light as the parent/presenting organization. Keep both names on
// the founder's signature block so the issuer is never ambiguous.
export function withContributorIssuer(designation?: string | null): string {
  const base = (designation || '').trim();
  if (!base) return 'Programming Light · IIUC-ARMS';
  if (/iiuc[\s-]*arms/i.test(base)) return base;
  return `${base} · IIUC-ARMS`;
}

export const CONTRIBUTOR_TEMPLATE_CSS = `* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #eef5ee; }
body { font-family: 'Inter', 'Segoe UI', Arial, sans-serif; color: #14261a; }
.cc-cert { width: 1123px; height: 794px; padding: 22px; background: linear-gradient(145deg, #e8f3e8 0%, #f2f8ee 100%); }
.cc-frame { position: relative; width: 100%; height: 100%; padding: 34px 52px 22px; background: linear-gradient(160deg, #ffffff 0%, #f7fbf4 100%); border: 2px solid #14532d; border-radius: 6px; display: flex; flex-direction: column; overflow: hidden; }
.cc-frame::before { content: ''; position: absolute; inset: 9px; border: 1px solid #65a30d; pointer-events: none; z-index: 0; }
.cc-watermark { position: absolute; right: -70px; bottom: -55px; width: 400px; height: 400px; object-fit: contain; opacity: 0.07; pointer-events: none; z-index: 0; }
.cc-head { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.cc-brand { display: flex; align-items: center; gap: 14px; }
.cc-logo { width: 58px; height: 58px; object-fit: contain; }
.cc-brand-name { font-size: 22px; font-weight: 800; letter-spacing: 3.5px; color: #14532d; line-height: 1.1; white-space: nowrap; }
.cc-brand-sub { margin-top: 3px; font-size: 9.5px; letter-spacing: 2.2px; text-transform: uppercase; color: #4d7c0f; white-space: nowrap; }
.cc-main { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 6px 54px 0; }
.cc-kicker { font-family: Georgia, 'Times New Roman', serif; font-size: 12.5px; letter-spacing: 5px; text-transform: uppercase; color: #4d7c0f; }
.cc-title { margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 33px; font-weight: 700; letter-spacing: 3.6px; color: #14532d; white-space: nowrap; }
.cc-intro { margin: 15px 0 0; font-size: 13.5px; letter-spacing: 1.2px; color: #56705d; white-space: nowrap; }
.cc-name { margin-top: 2px; padding: 0 14px; font-family: '{{nameFont}}', 'Dynalight', 'Fleur De Leah', cursive; font-size: 64px; font-weight: 400; line-height: 1.2; color: #0f3d21; word-break: break-word; }
.cc-rule { width: 310px; height: 2px; margin: 8px auto 12px; background: linear-gradient(90deg, transparent, #65a30d, transparent); }
.cc-text { max-width: 730px; margin: 0; font-size: 14px; line-height: 1.65; color: #40594a; white-space: nowrap; }
.cc-text strong { color: #166534; }
.cc-role { margin: 11px 0 0; font-size: 10.5px; font-weight: 700; letter-spacing: 1.7px; text-transform: uppercase; color: #166534; white-space: nowrap; }
.cc-dot { margin: 0 8px; color: #65a30d; }
.cc-highlights { margin-top: 14px; width: 100%; }
.contrib-list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; max-width: 900px; width: 100%; }
.contrib-list li { padding: 5px 12px; border: 1px solid #16653426; border-radius: 999px; background: #1665340a; color: #40594a; font-size: 10.8px; white-space: nowrap; }
.contrib-list li strong { color: #166534; font-size: 12px; }
.cc-note { margin: 9px 0 0; font-size: 10.5px; letter-spacing: 0.3px; color: #7b9482; white-space: nowrap; }
.cc-foot { position: relative; z-index: 1; display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; padding-top: 12px; }
.cc-signature { min-width: 300px; text-align: center; }
.cc-signature .sig { text-align: center; }
.sig-image { display: block; height: 42px; max-width: 200px; object-fit: contain; margin: 0 auto 1px; }
.sig-line { width: 210px; height: 1px; background: #1a2a1a; margin: 0 auto 7px; }
.sig-name { font-size: 13px; font-weight: 700; color: #14532d; }
.sig-title { margin-top: 2px; font-size: 10.5px; color: #526a58; }
.sig-designation { margin-top: 1px; font-size: 9.5px; letter-spacing: 0.8px; color: #4d7c0f; }
.cc-foot-right { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.cc-presented { display: flex; align-items: center; gap: 7px; white-space: nowrap; flex-shrink: 0; }
.cc-presented img { width: 18px; height: 18px; object-fit: contain; border-radius: 4px; flex-shrink: 0; }
.cc-presented span { font-size: 8.5px; letter-spacing: 0.4px; color: #7b9482; white-space: nowrap; }
.cc-presented strong { color: #166534; }
.cc-qr-box { text-align: center; }
.cc-qr-box .cert-qr { width: 78px; height: 78px; display: block; margin: 0 auto; }
.cc-qr-box span { display: block; margin-top: 4px; font-size: 8.5px; letter-spacing: 1.2px; text-transform: uppercase; color: #7b9482; }
.cc-meta { position: relative; z-index: 1; display: flex; justify-content: space-between; gap: 18px; margin-top: 10px; padding-top: 7px; border-top: 1px solid #16653422; font-size: 9px; letter-spacing: 0.4px; color: #7b9482; white-space: nowrap; }
.cc-meta span { white-space: nowrap; flex-shrink: 0; }
.cc-meta strong { color: #40594a; }
@media print { .cc-cert { width: 100%; height: 100vh; } }`;

// ---------------------------------------------------------------------------
// Single-file theme format
//
// A certificate theme can be exported as one complete .html file that contains
// the design markup, its internal CSS, and a commented attribute guide. The
// same file can be imported back into the editor. This keeps "one HTML file
// bears everything related to a certificate theme" true for both humans and
// the application.
// ---------------------------------------------------------------------------

export const EXAMPLE_TEMPLATE_HTML = `<!--
  IIUC-ARMS CERTIFICATE THEME - WORKING EXAMPLE
  ================================================
  This is a complete example design. Download it, edit it, and upload it back.
  Every {{placeholder}} below is a data input filled by the application.
  The attribute guide above lists every available input with an explanation.
-->
<div class="cert">
  <div class="cert-border">

    <!-- [ORGANIZATION LOGO] {{organizationLogo}} = logo URL of the issuer.
         Use /iiuc-logo.png for IIUC-ARMS certificates, or a full URL. -->
    <div class="cert-top">
      <img class="cert-logo" src="{{organizationLogo}}" alt="" />

      <!-- [ORGANIZATION NAME] {{organization}} = club name,
           or "IIUC-ARMS" for contributor certificates. -->
      <div class="cert-org">{{organization}}</div>
    </div>

    <!-- [TITLE] Static text. Change it freely; no data input needed. -->
    <div class="cert-title">CERTIFICATE</div>
    <div class="cert-subtitle">OF APPRECIATION</div>

    <div class="cert-intro">This is to certify that</div>

    <!-- [RECIPIENT NAME] {{memberName}} = the person receiving the certificate. -->
    <div class="cert-name">{{memberName}}</div>
    <div class="cert-rule"></div>

    <div class="cert-body">
      <!-- [POST / ROLE] {{post}} = e.g. General Secretary, or a contributor role.
           [ORGANIZATION, INLINE] {{organization}} is repeated on the role line. -->
      <p class="cert-role">{{post}}<span class="cert-org-inline">&nbsp;&middot;&nbsp;{{organization}}</span></p>

      <!-- [EVENT NAME] {{eventName}} = contest/program name.
           Renders empty for contributor certificates. -->
      <p class="cert-event">{{eventName}}</p>

      <!-- [CONTRIBUTION SUMMARY] {{contributionSummary}} = short text such as
           "887 commits · 12 issues". Renders empty for club/studio certificates. -->
      <p class="cert-summary">{{contributionSummary}}</p>

      <!-- [CONTRIBUTION DETAILS] {{contributionDetails}} = ready-made HTML <ul>
           with the breakdown. Place it where the badges should appear. -->
      {{contributionDetails}}

      <!-- [CERTIFICATE META] {{certificateId}} = unique ID.
           {{issuedAtLong}} = long issue date. -->
      <p class="cert-meta">Certificate ID: <strong>{{certificateId}}</strong> &middot; Issued {{issuedAtLong}}</p>
    </div>

    <div class="cert-footer">
      <!-- [SIGNATORIES] {{signatoriesHtml}} = ready-made HTML with every
           signatory name/title/designation. Put it where signatures belong. -->
      <div class="cert-sigs">{{signatoriesHtml}}</div>

      <!-- [QR CODE] {{qrCode}} = ready-made <img> that links to verification.
           [VERIFY LINK] {{verifyUrl}} = plain URL if you prefer a text link. -->
      <div class="cert-qr-wrap">{{qrCode}}<div class="cert-qr-label">Scan to verify</div></div>
    </div>

  </div>
</div>`;

export const EXAMPLE_TEMPLATE_CSS = `/*
  IIUC-ARMS CERTIFICATE THEME - EXAMPLE STYLES
  --------------------------------------------
  This <style> block is the internal CSS for the theme. It is intentionally
  included inside the same .html file, so the whole design is portable.

  Tip: use the class names from the example markup, or add your own.
  Keep the artboard at 1123 x 794 px (A4 landscape) for best output.
*/
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #ffffff; }
body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a2e; }

/* Outer artboard + decorative border */
.cert { width: 1123px; height: 794px; padding: 28px; background: #f7f5ef; }
.cert-border { position: relative; width: 100%; height: 100%; border: 3px solid #0f766e; outline: 1px solid #c9a227; outline-offset: -10px; padding: 48px 64px; display: flex; flex-direction: column; align-items: center; background: #fffdf7; }

/* Issuer header */
.cert-top { display: flex; align-items: center; gap: 14px; }
.cert-logo { width: 54px; height: 54px; object-fit: contain; }
.cert-org { font-size: 20px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #0f766e; }

/* Title block */
.cert-title { margin-top: 22px; font-family: Georgia, 'Times New Roman', serif; font-size: 58px; letter-spacing: 10px; font-weight: 700; color: #0f766e; white-space: nowrap; }
.cert-subtitle { font-size: 16px; letter-spacing: 8px; color: #c9a227; font-weight: 700; white-space: nowrap; }
.cert-intro { margin-top: 26px; font-size: 17px; letter-spacing: 2px; color: #555; white-space: nowrap; }
.cert-name { margin-top: 8px; font-family: 'Dynalight', 'Great Vibes', cursive; font-size: 62px; font-weight: 400; line-height: 1.05; color: #1a1a2e; text-align: center; word-break: break-word; }
.cert-org-inline { color: #555; font-size: 14px; }
.cert-rule { width: 62%; height: 2px; background: linear-gradient(90deg, transparent, #c9a227, transparent); margin: 10px 0 18px; }

/* Body: role, event, contribution summary/details, meta */
.cert-body { text-align: center; font-size: 16px; line-height: 1.6; max-width: 760px; color: #333; }
.cert-body p { margin: 6px 0; }
.contrib-list { list-style: none; margin: 10px 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 22px; font-size: 14px; }
.contrib-list li { background: #0f766e0d; border: 1px solid #0f766e26; border-radius: 999px; padding: 4px 12px; white-space: nowrap; }
.cert-meta { font-size: 12px; color: #777; margin-top: 14px !important; white-space: nowrap; }

/* Footer: signatures + verification QR */
.cert-footer { margin-top: auto; width: 100%; display: flex; align-items: flex-end; justify-content: space-between; }
.cert-sigs { display: flex; gap: 46px; }
.sig { text-align: center; min-width: 160px; }
.sig-image { display: block; height: 34px; max-width: 150px; object-fit: contain; margin: 0 auto 2px; }
.sig-line { width: 160px; height: 1px; background: #1a1a2e; margin: 0 auto 8px; }
.sig-name { font-weight: 700; font-size: 14px; }
.sig-title { font-size: 12px; color: #555; }
.sig-designation { font-size: 11px; color: #888; }
.cert-qr-wrap { text-align: center; }
.cert-qr { width: 86px; height: 86px; display: block; }
.cert-qr-label { font-size: 9px; color: #888; margin-top: 4px; text-transform: uppercase; letter-spacing: 1px; }

/* Printing */
@media print { .cert { width: 100%; height: 100vh; } }`;

const ATTRIBUTE_GROUP_TITLES: Record<CertTemplateAttribute['group'], string> = {
  certificate: 'CERTIFICATE',
  recipient: 'RECIPIENT',
  organization: 'ORGANIZATION',
  contributor: 'CONTRIBUTOR',
  system: 'SYSTEM / READY-MADE HTML',
};

export function buildAttributeGuideComment(): string {
  const lines: string[] = [];
  for (const group of Object.keys(ATTRIBUTE_GROUP_TITLES) as CertTemplateAttribute['group'][]) {
    const attrs = CERT_TEMPLATE_ATTRIBUTES.filter((a) => a.group === group);
    if (attrs.length === 0) continue;
    lines.push(`  ${ATTRIBUTE_GROUP_TITLES[group]}`);
    for (const a of attrs) {
      const token = `{{${a.key}}}`.padEnd(30, ' ');
      lines.push(`    ${token} - ${a.description}  (e.g. "${a.sample}")`);
    }
    lines.push('');
  }
  return `<!--
  ============================================================================
  IIUC-ARMS CERTIFICATE THEME - SINGLE FILE FORMAT
  ============================================================================
  This single HTML file contains everything about this certificate design:
    * <style> ... </style>  : internal CSS (the visual design)
    * <body> ... </body>    : certificate layout and markup
    * {{attribute}}         : data inputs replaced when a certificate is issued

  Inline style="..." attributes are also supported. JavaScript is not allowed
  and is stripped automatically for security.

  Keep the artboard at 1123 x 794 px (A4 landscape) for the best results.
  Unknown placeholders render as empty text; empty fields render as blank.

  ============================================================================
  ATTRIBUTE GUIDE - each {{...}} is a data input, and here is why it exists
  ============================================================================
${lines.join('\n')}  ============================================================================
  TIPS
  ============================================================================
    * {{qrCode}} and {{signatoriesHtml}} output ready-made HTML. Place them
      exactly where the QR code and signature block should appear.
    * {{contributionDetails}} outputs a ready-made <ul> with the breakdown.
    * Use {{verifyUrl}} inside an <a href="..."> link for a text verify link.
    * Do not add <script>, <iframe>, <form>, <input>, <link> or <meta> tags.
      They are removed automatically.
  ============================================================================
-->`;
}

export interface TemplateFileOptions {
  name?: string;
  html: string;
  css: string;
}

export function buildTemplateFile(opts: TemplateFileOptions): string {
  const title = (opts.name || '').trim() || 'IIUC-ARMS Certificate Theme';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
${opts.css || ''}
</style>
</head>
<body>
${buildAttributeGuideComment()}

${opts.html || ''}
</body>
</html>`;
}

export function buildExampleTemplateFile(): string {
  return buildTemplateFile({
    name: 'IIUC-ARMS Certificate Theme - Example',
    html: EXAMPLE_TEMPLATE_HTML,
    css: EXAMPLE_TEMPLATE_CSS,
  });
}

export function templateFileName(name?: string): string {
  const base = String(name || 'certificate-theme')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'certificate-theme'}.html`;
}

function stripAutoGuideComments(input: string): string {
  return String(input || '').replace(
    /<!--[\s\S]*?IIUC-ARMS CERTIFICATE THEME[\s\S]*?-->/gi,
    '',
  );
}

export interface ParsedTemplateFile {
  html: string;
  css: string;
  name: string;
}

// Parse a single-file theme back into { html, css, name }. Works in the
// browser (DOMParser) and falls back to regex in non-DOM runtimes.
export function parseTemplateFile(content: string): ParsedTemplateFile {
  const source = String(content || '');

  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(source, 'text/html');
    const name = doc.querySelector('title')?.textContent?.trim() || '';
    const css = Array.from(doc.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .join('\n')
      .trim();
    doc.querySelectorAll('style, script, link[rel="stylesheet"]').forEach((el) => el.remove());
    const html = stripAutoGuideComments(doc.body ? doc.body.innerHTML : '').trim();
    return { html, css, name };
  }

  const styles: string[] = [];
  let remainder = source.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_m, css) => {
    styles.push(css);
    return '';
  });
  const titleMatch = source.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  // Locate <body> while ignoring tag-like text inside comments.
  const masked = remainder.replace(/<!--[\s\S]*?-->/g, (m) => ' '.repeat(m.length));
  const bodyMatch = masked.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch && bodyMatch.index !== undefined && bodyMatch[1] !== undefined && bodyMatch[1].trim()) {
    const contentStart = bodyMatch.index + bodyMatch[0].indexOf(bodyMatch[1]);
    remainder = remainder.slice(contentStart, contentStart + bodyMatch[1].length);
  }
  remainder = remainder
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<\/?html\b[^>]*>/gi, '');

  return {
    html: stripAutoGuideComments(remainder).trim(),
    css: styles.join('\n').trim(),
    name: (titleMatch?.[1] || '').trim(),
  };
}

// ─── Visual (Canva-style) designer → HTML template ──────────────────────────
// Turns a CertTheme (preset colors + CertDesignPanel settings) into a normal
// HTML/CSS certificate template so visual and code designs share one system.

export interface VisualTemplateTheme {
  colors: { background: [number, number, number]; primary: [number, number, number]; secondary: [number, number, number]; text: [number, number, number]; muted: [number, number, number]; border: [number, number, number] };
  design?: any;
}

// The visual theme is embedded in the generated HTML as a comment so a
// published visual design can be re-opened and edited in the visual designer
// later (HTML designs without the marker start the visual editor from a preset).
export function serializeVisualTheme(theme: VisualTemplateTheme): string {
  try {
    return `<!--visual-theme:${encodeURIComponent(JSON.stringify(theme))}-->`;
  } catch {
    return '';
  }
}

export function parseVisualTheme(html: string): VisualTemplateTheme | null {
  const m = String(html || '').match(/<!--visual-theme:([\s\S]*?)-->/);
  if (!m) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(m[1]));
    if (!parsed?.colors?.primary) return null;
    return parsed as VisualTemplateTheme;
  } catch {
    return null;
  }
}

export function buildVisualTemplate(theme: VisualTemplateTheme & { name?: string }): { html: string; css: string } {
  const rgb = (c: [number, number, number]) => `rgb(${c.join(',')})`;
  const d = theme.design || {};
  const text = d.text || {};
  const fonts = d.fonts || {};
  const primary = rgb(theme.colors.primary);
  const secondary = rgb(theme.colors.secondary);
  const bg = rgb(theme.colors.background);
  const fg = rgb(theme.colors.text);
  const muted = rgb(theme.colors.muted);
  const nameFont = fonts.nameScriptFont || 'Dynalight';
  const esc = (s: string) => String(s || '').replace(/</g, '&lt;');
  const marker = serializeVisualTheme(theme);

  // Every placeholder (club/studio + contributor) is wired into the blank
  // visual layout; value-less tokens render empty and hide themselves.
  const tOr = (v: string | undefined, fb: string) => (v !== undefined ? v : fb);
  const num = (v: any, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
  // Per-element position offset + border/background from the visual editor.
  const vs = (key: string): string => {
    const pos = (d.positions || {})[key];
    const es = (d.elementStyles || {})[key];
    const parts: string[] = [];
    if (pos) parts.push(`transform:translate(${num(pos.x)}px,${num(pos.y)}px)`);
    if (es?.borderWidth) parts.push(`border:${num(es.borderWidth)}px solid ${es.borderColor || '#111827'}`);
    if (es?.borderRadius) parts.push(`border-radius:${num(es.borderRadius)}px`);
    if (es?.background) parts.push(`background:${es.background}`);
    return parts.length ? ` style="${parts.join(';')}"` : '';
  };
  const shapesHtml = (Array.isArray(d.shapes) ? d.shapes : []).map((sh: any) => {
    const radius = sh.kind === 'circle' ? '50%' : sh.kind === 'diamond' ? '0' : `${num(sh.borderRadius, 8)}px`;
    const clip = sh.kind === 'diamond' ? 'clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);' : '';
    const border = sh.borderWidth ? `border:${num(sh.borderWidth)}px solid ${sh.borderColor || '#111827'};` : '';
    return `<div class="vcert-shape" data-shape="${esc(String(sh.id))}" style="position:absolute;left:${num(sh.x)}px;top:${num(sh.y)}px;width:${num(sh.w, 100)}px;height:${num(sh.h, 60)}px;background:${sh.fill || '#059669'};${border}border-radius:${radius};${clip}"></div>`;
  }).join('');
  const imagesHtml = (Array.isArray(d.images) ? d.images : []).map((im: any) =>
    `<img class="vcert-added-img" data-image="${esc(String(im.id))}" src="${esc(String(im.src || ''))}" alt="" style="position:absolute;left:${num(im.x)}px;top:${num(im.y)}px;width:${num(im.w, 200)}px;height:auto;border-radius:${num(im.borderRadius, 8)}px;object-fit:contain;" />`
  ).join('');
  const html = `
${marker}
<div class="vcert">
  ${shapesHtml}${imagesHtml}
  <div class="vcert-logos" data-token="organizationLogosHtml"${vs('organizationLogosHtml')}>{{organizationLogosHtml}}</div>
  <div class="vcert-org" data-token="organization"${vs('organization')}>{{organization}}</div>
  <div class="vcert-bismillah" data-vfield="bismillahText" data-placeholder="Click to add bismillah line"${vs('bismillahText')}>${esc(text.bismillahText || '')}</div>
  <h1 class="vcert-title" data-vfield="mainTitle" data-placeholder="Click to add title"${vs('mainTitle')}>${esc(tOr(text.mainTitle, 'CERTIFICATE'))}</h1>
  <div class="vcert-subtitle" data-vfield="subtitle" data-placeholder="Click to add subtitle"${vs('subtitle')}>${esc(tOr(text.subtitle, 'OF ACHIEVEMENT'))}</div>
  <div class="vcert-rule"></div>
  <p class="vcert-intro" data-vfield="intro" data-placeholder="Click to add intro line"${vs('intro')}>${esc(tOr(text.intro, 'Proudly presented to'))}</p>
  <div class="vcert-name" data-token="memberName"${vs('memberName')}>{{memberName}}</div>
  <p class="vcert-meta" data-token="recipientMeta"${vs('recipientMeta')}><span class="vtok" data-label="">{{universityId}}</span> &middot; <span class="vtok" data-label="">{{department}}</span><span class="vtok" data-label=" · ">{{session}}</span></p>
  <p class="vcert-event" data-token="eventLine"${vs('eventLine')}><span class="vtok" data-label="">{{eventName}}</span><span class="vtok" data-label=" — ">{{post}}</span><span class="vtok" data-label=" — ">{{role}}</span></p>
  <p class="vcert-service" data-token="servicePeriod"${vs('servicePeriod')}><span class="vtok" data-label="Service period: ">{{servicePeriod}}</span></p>
  <div class="vcert-contrib" data-token="contributorStats"${vs('contributorStats')}>
    <img class="vcert-avatar" src="{{avatarUrl}}" alt="" />
    <span class="vstat"><span class="vtok" data-label="GitHub: ">{{githubLogin}}</span></span>
    <a class="vcert-ghlink" href="{{githubUrl}}">GitHub profile</a>
    <span class="vstat"><span class="vtok" data-label="Code commits: ">{{codeCommits}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Data commits: ">{{dataCommits}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Total commits: ">{{totalCommits}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Issues: ">{{issueContributions}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Designs: ">{{designContributions}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Pull requests: ">{{prCount}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Total score: ">{{totalContributions}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Contributions: ">{{contributionSummary}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Since: ">{{firstContribution}}</span></span>
    <span class="vstat"><span class="vtok" data-label="Latest: ">{{lastContribution}}</span></span>
    <div class="vcert-contrib-details">{{contributionDetails}}</div>
  </div>
  <p class="vcert-appreciation" data-vfield="appreciation" data-placeholder="Click to add appreciation / description paragraph"${vs('appreciation')}>${esc(text.appreciation || '')}</p>
  <div class="vcert-rule"></div>
  <p class="vcert-closing" data-vfield="closing" data-placeholder="Click to add closing line"${vs('closing')}>${esc(text.closing || '')}</p>
  <div class="vcert-foot">
    <div class="vcert-sigs" data-token="signatoriesHtml"${vs('signatoriesHtml')}>{{signatoriesHtml}}</div>
    <div class="vcert-qr" data-token="qrCode"${vs('qrCode')}>{{qrCode}}<span data-vfield="scanLabel" data-placeholder="QR caption">${esc(tOr(text.scanLabel, 'Scan to verify'))}</span></div>
  </div>
  <div class="vcert-founder" data-token="founderLine"${vs('founderLine')}><span class="vtok" data-label="">{{founderName}}</span><span class="vtok" data-label=" · ">{{founderTitle}}</span><span class="vtok" data-label=" · Issued by ">{{issuedBy}}</span></div>
  <div class="vcert-id"${vs('idLine')}><span data-vfield="certIdLabel" data-placeholder="ID label">${esc(tOr(text.certIdLabel, 'Certificate ID:'))}</span> <span data-token="certificateId">{{certificateId}}</span> &middot; <span data-vfield="issuedLabel" data-placeholder="Issued label">${esc(tOr(text.issuedLabel, 'Issued'))}</span> <span data-token="issuedAt">{{issuedAtLong}}</span> &middot; <span data-vfield="verifiedLabel" data-placeholder="Verification line">${esc(tOr(text.verifiedLabel, 'Verified at arms.iiuc.net'))}</span> &middot; <span data-token="siteUrl">{{siteUrl}}</span></div>
</div>`;

  const css = `
.vcert { position: relative; width: 1123px; min-height: 794px; box-sizing: border-box; background: ${bg}; color: ${fg}; border: 3px solid ${primary}; outline: 1px solid ${secondary}; outline-offset: 6px; margin: 6px; padding: 44px 64px 28px; text-align: center; font-family: Inter, Arial, sans-serif; display: flex; flex-direction: column; align-items: center; }
.vcert-logos { display: flex; justify-content: center; }
.vcert-org { margin-top: 10px; font-size: 15px; font-weight: 800; letter-spacing: 2.5px; text-transform: uppercase; color: ${primary}; white-space: nowrap; }
.vcert-bismillah { margin-top: 14px; font-size: 14px; color: ${muted}; white-space: nowrap; }
.vcert-bismillah:empty, .vcert-closing:empty, .vcert-appreciation:empty, .vcert-service:empty { display: none; }
.vcert-title { margin: 16px 0 0; font-family: Georgia, 'Times New Roman', serif; font-size: ${fonts.titleFontSize || 52}px; font-weight: 700; letter-spacing: ${fonts.titleLetterSpacing || 6}px; color: ${primary}; white-space: nowrap; }
.vcert-subtitle { margin-top: 6px; font-size: ${fonts.subtitleFontSize || 15}px; font-weight: 700; letter-spacing: 7px; color: ${secondary}; white-space: nowrap; }
.vcert-rule { width: 220px; height: 2px; background: ${secondary}; margin: 22px 0; }
.vcert-intro { margin: 0; font-size: ${fonts.bodySize ? fonts.bodySize + 3 : 16}px; color: ${muted}; white-space: nowrap; }
.vcert-name { margin-top: 10px; font-family: '{{nameFont}}', '${nameFont}', cursive; font-size: ${fonts.nameSize ? fonts.nameSize * 1.9 : 54}px; color: ${fg}; white-space: nowrap; }
.vcert-meta, .vcert-event, .vcert-service { margin: 8px 0 0; font-size: 13px; color: ${muted}; white-space: nowrap; }
.vcert-appreciation { margin: 14px 0 0; max-width: 760px; font-size: 13px; line-height: 1.7; color: ${muted}; }
.vcert-closing { margin: 0; font-size: 11px; font-weight: 700; letter-spacing: 2.5px; color: ${primary}; white-space: nowrap; }
.vcert-contrib { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 8px 18px; justify-content: center; align-items: center; font-size: 12px; color: ${muted}; }
.vcert-contrib .vtok:empty { display: none; }
.vtok::before { content: attr(data-label); }
.vcert-contrib:has(> .vstat > .vtok:not(:empty)) { display: flex; }
.vcert-avatar { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; }
.vcert-avatar[src=""], a.vcert-ghlink[href=""] { display: none; }
.vcert-contrib-details:empty { display: none; }
.vcert-foot { margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: flex-end; }
.vcert-sigs { display: flex; gap: 48px; }
.vcert-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 9px; color: ${muted}; }
.vcert-qr img { width: 64px; height: 64px; }
.vcert-founder { margin-top: 14px; font-size: 11px; color: ${muted}; white-space: nowrap; }
.vcert-founder .vtok:empty { display: none; }
.vcert-id { margin-top: 8px; font-size: 10px; color: ${muted}; white-space: nowrap; }
.vcert-id a { color: ${primary}; text-decoration: none; }
.sig { text-align: center; min-width: 170px; }
.sig-name { font-weight: 700; font-size: 14px; white-space: nowrap; }
.sig-title, .sig-designation { font-size: 10px; color: ${muted}; white-space: nowrap; }`;

  return { html: html.trim(), css: css.trim() };
}
