import { createHash } from 'crypto';
import { NextRequest } from 'next/server';
import { config } from '@/lib/config';
import { resolveUploadContext } from '@/lib/github-upload';
import { getRepoBotToken } from '@/lib/github-app';
import { commitFilesToBranch, ghFetch } from '@/lib/github-commit';

const GITHUB_API = 'https://api.github.com';

export interface PersistedAsset {
  url: string;
  rawUrl: string;
  path: string;
  commitSha: string;
}

const DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif);base64,([a-z0-9+/=\s]+)$/i;

export function isDataImageUrl(value?: string | null): boolean {
  return DATA_URL_RE.test(String(value || '').trim());
}

function parseDataUrl(value: string): { mime: string; ext: string; buffer: Buffer } | null {
  const match = String(value || '').trim().match(DATA_URL_RE);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ext = mime === 'jpeg' ? 'jpg' : mime;
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) return null;
  return { mime, ext, buffer };
}

async function getBaseSha(token: string, owner: string, repo: string, branch: string): Promise<{ baseSha: string; branch: string }> {
  const repoRes = await ghFetch(`${GITHUB_API}/repos/${owner}/${repo}`, token);
  if (!repoRes.ok) throw new Error(`repo:${repoRes.status}`);
  const info = await repoRes.json();
  const targetBranch = branch || info.default_branch || 'main';
  const refRes = await ghFetch(`${GITHUB_API}/repos/${owner}/${repo}/git/refs/heads/${targetBranch}`, token);
  if (!refRes.ok) throw new Error(`ref:${refRes.status}`);
  const ref = await refRes.json();
  return { baseSha: ref.object.sha, branch: targetBranch };
}

/**
 * Persist an uploaded image data URL to the GitHub file-manager repository
 * (config.repo, under upload_academic_files/certificates) and return a stable
 * raw GitHub URL that is stored in the database. Falls back to null when no
 * write-capable GitHub credential is available (caller then keeps the data URL).
 */
export async function persistPublicAsset(
  req: NextRequest,
  options: { dataUrl: string; kind: 'signature' | 'logo'; commitMessage?: string },
): Promise<PersistedAsset | null> {
  const parsed = parseDataUrl(options.dataUrl);
  if (!parsed) return null;

  const owner = config.owner;
  const repo = config.repo;
  const hash = createHash('sha256').update(parsed.buffer).digest('hex').slice(0, 12);
  const filename = `${options.kind}-${hash}.${parsed.ext}`;
  const repoPath = `${config.uploadPath}/certificates/${filename}`;

  const tokens: string[] = [];
  try {
    const resolved = await resolveUploadContext(req, '');
    if ('ctx' in resolved && resolved.ctx.token) tokens.push(resolved.ctx.token);
  } catch {}
  try {
    const bot = await getRepoBotToken(owner, repo);
    if (bot) tokens.push(bot);
  } catch {}
  if (process.env.GITHUB_TOKEN) tokens.push(process.env.GITHUB_TOKEN);

  const uniqueTokens = Array.from(new Set(tokens.filter(Boolean)));
  for (const token of uniqueTokens) {
    try {
      const { baseSha, branch } = await getBaseSha(token, owner, repo, config.branch || 'main');
      const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${repoPath}`;
      // The asset may already exist from a previous save (content-addressed
      // filename) — reuse it instead of creating an identical commit.
      const existingRes = await ghFetch(`${GITHUB_API}/repos/${owner}/${repo}/contents/${repoPath}?ref=${branch}`, token);
      if (existingRes.ok) {
        const existing = await existingRes.json();
        return {
          url: rawUrl,
          rawUrl,
          path: `/${repoPath.replace(/^public\//, '')}`,
          commitSha: existing?.sha || '',
        };
      }
      const commitSha = await commitFilesToBranch({
        token,
        owner,
        repo,
        branch,
        baseSha,
        files: [{ path: repoPath, content: parsed.buffer.toString('base64') }],
        message: options.commitMessage || `Update contributor certificate ${options.kind}`,
      });
      return {
        url: rawUrl,
        rawUrl,
        path: `/${repoPath.replace(/^public\//, '')}`,
        commitSha,
      };
    } catch {
      // Try the next token candidate.
    }
  }

  return null;
}
