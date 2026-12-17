import { config } from './config';
import { commitFilesToBranch } from './github-commit';

const GITHUB_API = 'https://api.github.com';
const NOTICES_PATH = 'notices';
const NOTICES_INDEX = `${NOTICES_PATH}/notices.json`;

export type MainNoticeCategory = 'academic' | 'non-academic';

export type NoticeCategory = 'academic' | 'academic-calendar' | 'bus-schedule' | 'non-academic';

export interface Notice {
  id: string;
  title: string;
  description: string;
  mainCategory?: MainNoticeCategory;
  category: NoticeCategory;
  date: string;           // ISO date string
  pinned: boolean;
  attachmentUrl?: string;  // GitHub raw URL to PDF/image/doc
  attachmentName?: string; // original filename
  link?: string;           // external URL link
  publishedBy: string;
  publishedByName?: string;
  publishedAt: string;     // ISO datetime
  expiresAt?: string;      // ISO datetime — auto-delete after this date
  scheduledAt?: string;    // ISO datetime — auto-publish at this time
  status?: 'published' | 'scheduled'; // publish status
  telegramTargets?: ('channel' | 'group' | 'personal')[]; // where to forward
}

export const MAIN_CATEGORY_META: Record<MainNoticeCategory, { label: string; icon: string; color: string; bg: string }> = {
  'academic':     { label: 'Academic',     icon: 'fas fa-graduation-cap', color: 'text-sky-400',     bg: 'bg-sky-500/15' },
  'non-academic': { label: 'Non-Academic', icon: 'fas fa-bullhorn',      color: 'text-fuchsia-400', bg: 'bg-fuchsia-500/15' },
};

export const CATEGORY_META: Record<NoticeCategory, { label: string; icon: string; color: string; bg: string }> = {
  'academic':          { label: 'Academic Notice',  icon: 'fas fa-graduation-cap', color: 'text-sky-400',     bg: 'bg-sky-500/15' },
  'academic-calendar': { label: 'Academic Calendar', icon: 'fas fa-calendar-days',  color: 'text-blue-400',    bg: 'bg-blue-500/15' },
  'bus-schedule':      { label: 'Bus Schedule',      icon: 'fas fa-bus',            color: 'text-green-400',   bg: 'bg-green-500/15' },
  'non-academic':      { label: 'General Notice',    icon: 'fas fa-bullhorn',       color: 'text-fuchsia-400', bg: 'bg-fuchsia-500/15' },
};

/** Sub-categories available under each main category. */
export const SUBCATEGORIES_FOR_MAIN: Record<MainNoticeCategory, NoticeCategory[]> = {
  'academic': ['academic', 'academic-calendar', 'bus-schedule'],
  'non-academic': ['non-academic'],
};

/** Resolve the main category for a sub-category, mapping pre-split legacy values. */
export function mainCategoryOf(category?: string | null): MainNoticeCategory {
  if (category === 'academic-calendar' || category === 'bus-schedule' || category === 'academic') return 'academic';
  return 'non-academic';
}

/** Normalize legacy notices (published before the Academic/Non-Academic split). */
export function normalizeNotice(n: Notice): Notice {
  const mainCategory = n.mainCategory || mainCategoryOf(n.category || 'notice');
  const category = (n.category === ('notice' as string) ? 'non-academic' : n.category) as NoticeCategory;
  return { ...n, mainCategory, category: category || 'non-academic' };
}

function ghHeaders(token: string) {
  return {
    Authorization: `token ${token}`,
    Accept: 'application/vnd.github.v3+json',
    'Content-Type': 'application/json',
  };
}

/** Read notices.json from GitHub (raw first, then contents API fallback). */
export async function readNoticesIndex(): Promise<Notice[]> {
  const owner = config.owner;
  const repo = config.repo;
  const branch = config.branch;

  // Try raw first. The cache-busting query keeps GitHub's raw CDN from serving
  // a stale notices.json right after a delete/create commit.
  try {
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${NOTICES_INDEX}?t=${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const res = await fetch(rawUrl, { cache: 'no-store' });
    if (res.ok) {
      const text = await res.text();
      const data = JSON.parse(text);
      return Array.isArray(data) ? data.map(normalizeNotice) : [];
    }
  } catch {}

  // Fallback: Contents API
  try {
    const token = await getNoticesToken();
    if (!token) return [];
    const url = `${GITHUB_API}/repos/${owner}/${repo}/contents/${NOTICES_INDEX}?ref=${branch}`;
    const res = await fetch(url, { headers: ghHeaders(token) });
    if (!res.ok) return [];
    const meta = await res.json();
    const content = Buffer.from(meta.content, 'base64').toString('utf8');
    const data = JSON.parse(content);
    return Array.isArray(data) ? data.map(normalizeNotice) : [];
  } catch {
    return [];
  }
}

/** Write notices.json to GitHub via atomic commit. */
export async function writeNoticesIndex(
  notices: Notice[],
  token: string,
  message: string,
  author?: { name: string; email: string },
): Promise<string> {
  const owner = config.owner;
  const repo = config.repo;
  const branch = config.branch;

  // Get current ref
  const refRes = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
    headers: ghHeaders(token),
  });
  if (!refRes.ok) throw new Error('Failed to read ref');
  const refData = await refRes.json();
  const baseSha = refData.object.sha;

  const jsonContent = Buffer.from(JSON.stringify(notices, null, 2)).toString('base64');
  const files = [{ path: NOTICES_INDEX, content: jsonContent }];

  return commitFilesToBranch({
    token, owner, repo, branch, baseSha, files, message, author,
  });
}

/** Upload an attachment file to GitHub and return the raw URL. */
export async function uploadNoticeAttachment(
  fileBase64: string,
  fileName: string,
  token: string,
  author?: { name: string; email: string },
): Promise<string> {
  const owner = config.owner;
  const repo = config.repo;
  const branch = config.branch;

  // Rename to: notice-{name}-{year}.{ext}
  const ext = fileName.includes('.') ? fileName.split('.').pop() || 'pdf' : 'pdf';
  const baseName = fileName.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  const year = new Date().getFullYear();
  const renamed = `notice-${baseName}-${year}.${ext}`;
  const filePath = `${NOTICES_PATH}/attachments/${renamed}`;

  // Get current ref
  const refRes = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
    headers: ghHeaders(token),
  });
  if (!refRes.ok) throw new Error('Failed to read ref');
  const refData = await refRes.json();
  const baseSha = refData.object.sha;

  const files = [{ path: filePath, content: fileBase64 }];
  await commitFilesToBranch({
    token, owner, repo, branch, baseSha, files,
    message: `notice: add attachment ${renamed}`,
    author,
  });

  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
}

async function getNoticesToken(): Promise<string | null> {
  try {
    const { getRepoBotToken } = await import('./github-app');
    const token = await getRepoBotToken(config.owner, config.repo);
    if (token) return token;
  } catch {}
  return process.env.GITHUB_TOKEN || null;
}

// Alias exported so cron jobs can reuse the same token resolution.
export { getNoticesToken };

async function tokenCanWriteRepo(token: string): Promise<boolean> {
  try {
    const res = await fetch(`${GITHUB_API}/repos/${config.owner}/${config.repo}`, {
      headers: ghHeaders(token),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return !!(data?.permissions?.push || data?.permissions?.admin || data?.permissions?.maintain);
  } catch {
    return false;
  }
}

/**
 * Resolve a token that can write to the notices repo. Prefers the caller's
 * token when supplied, then a server PAT, then the GitHub App token.
 */
export async function getNoticesWriteToken(preferred?: string[]): Promise<string | null> {
  const candidates: string[] = [];
  for (const t of preferred || []) if (t) candidates.push(t);
  if (process.env.GITHUB_TOKEN) candidates.push(process.env.GITHUB_TOKEN);
  try {
    const { getRepoBotToken } = await import('./github-app');
    const bot = await getRepoBotToken(config.owner, config.repo);
    if (bot) candidates.push(bot);
  } catch {}
  const unique = Array.from(new Set(candidates.filter(Boolean)));
  for (const token of unique) {
    if (await tokenCanWriteRepo(token)) return token;
  }
  return unique[0] || null;
}

/** Check if a notice has expired based on its expiresAt field. */
export function isNoticeExpired(notice: Notice): boolean {
  if (!notice.expiresAt) return false;
  return new Date(notice.expiresAt) < new Date();
}

/**
 * Generate a proper filename for a notice attachment:
 * {category}_{sanitized-title}_{date}.{ext}
 */
export function buildNoticeFilename(title: string, category: string, date: string): string {
  const ext = title.includes('.') ? title.split('.').pop() || 'pdf' : 'pdf';
  const titlePart = title
    .replace(/\.[^.]+$/, '') // strip extension if present
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const datePart = date.replace(/-/g, '').slice(0, 8);
  return `${category}_${titlePart || 'untitled'}_${datePart}.${ext}`;
}

/**
 * Rename a notice attachment file on GitHub to the canonical name.
 * Returns the new raw URL and filename.
 */
export async function renameNoticeAttachment(
  oldUrl: string,
  title: string,
  category: string,
  date: string,
  token: string,
  author?: { name: string; email: string },
): Promise<{ url: string; name: string } | null> {
  const owner = config.owner;
  const repo = config.repo;
  const branch = config.branch;

  // Extract old file path from raw URL
  const rawPrefix = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/`;
  if (!oldUrl.startsWith(rawPrefix)) return null;
  const oldPath = oldUrl.slice(rawPrefix.length);

  // Skip if the file is already named correctly
  const newName = buildNoticeFilename(title, category, date);
  const newPath = `${NOTICES_PATH}/attachments/${newName}`;
  if (oldPath === newPath) return null;

  // Download old file
  const dlRes = await fetch(oldUrl);
  if (!dlRes.ok) return null;
  const arrayBuf = await dlRes.arrayBuffer();
  const base64 = Buffer.from(arrayBuf).toString('base64');

  // Get current ref
  const refRes = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
    headers: ghHeaders(token),
  });
  if (!refRes.ok) return null;
  const refData = await refRes.json();
  const baseSha = refData.object.sha;

  // Commit new file and delete old file
  await commitFilesToBranch({
    token, owner, repo, branch, baseSha,
    files: [{ path: newPath, content: base64 }],
    deletePaths: oldPath !== newPath ? [oldPath] : [],
    message: `notice: rename attachment → ${newName}`,
    author,
  });

  return { url: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${newPath}`, name: newName };
}

/** Delete notice attachment files from GitHub. */
export async function deleteNoticeAttachments(
  notice: Notice,
  token: string,
  author?: { name: string; email: string },
): Promise<void> {
  if (!notice.attachmentUrl) return;
  const owner = config.owner;
  const repo = config.repo;
  const branch = config.branch;

  const rawPrefix = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/`;
  const filePath = notice.attachmentUrl.startsWith(rawPrefix)
    ? notice.attachmentUrl.slice(rawPrefix.length)
    : null;
  if (!filePath) return;

  const refRes = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
    headers: ghHeaders(token),
  });
  if (!refRes.ok) return;
  const refData = await refRes.json();
  const baseSha = refData.object.sha;

  await commitFilesToBranch({
    token, owner, repo, branch, baseSha,
    files: [],
    deletePaths: [filePath],
    message: `notice: delete attachment "${notice.title}"`,
    author,
  });
}

/** Delete a single notice attachment file from GitHub by raw URL. */
export async function deleteNoticeAttachmentUrl(
  url: string,
  token: string,
  author?: { name: string; email: string },
): Promise<void> {
  await deleteNoticeAttachments({ attachmentUrl: url, title: 'attachment' } as unknown as Notice, token, author);
}

/** Remove expired notices from the index. Returns the number removed. */
export async function removeExpiredNotices(
  token: string,
  author?: { name: string; email: string },
): Promise<number> {
  const notices = await readNoticesIndex();
  const before = notices.length;
  const expired = notices.filter(n => isNoticeExpired(n));
  const alive = notices.filter(n => !isNoticeExpired(n));
  const removed = before - alive.length;
  if (removed > 0) {
    // Delete attachments of expired notices from GitHub (log failures, keep going)
    for (const notice of expired) {
      try {
        await deleteNoticeAttachments(notice, token, author);
      } catch (e: any) {
        console.error(`[notices] attachment delete failed for "${notice.title}":`, e?.message);
      }
    }
    await writeNoticesIndex(alive, token, `notice: auto-delete ${removed} expired notice(s)`, author);
  }
  return removed;
}
