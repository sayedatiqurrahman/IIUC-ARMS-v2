import crypto from 'crypto';

const GITHUB_API = 'https://api.github.com';

function getPrivateKey(): string {
  const key = process.env.GITHUB_PRIVATE_KEY || '';
  return key.replace(/\\n/g, '\n').replace(/"/g, '');
}

export function generateJWT(): string {
  const privateKey = getPrivateKey();
  const now = Math.floor(Date.now() / 1000);
  // The GitHub App's numeric App ID (NOT the OAuth client id). GITHUB_ID is the
  // NextAuth OAuth client id (format Iv1.xxx) and can never be used as `iss`,
  // so a dedicated GITHUB_APP_ID is required; GITHUB_ID is kept only as a
  // legacy fallback for older setups.
  const appId = process.env.GITHUB_APP_ID || process.env.GITHUB_ID;
  if (!appId || !privateKey) {
    throw new Error('GitHub App not configured (GITHUB_APP_ID / GITHUB_PRIVATE_KEY missing).');
  }
  const payload = {
    iat: now - 60,
    exp: now + 240,
    iss: appId,
  };

  const header = { alg: 'RS256', typ: 'JWT' };
  const base64url = (obj: any) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const signingInput = `${base64url(header)}.${base64url(payload)}`;

  const sign = crypto.createSign('RSA-SHA256');
  sign.update(signingInput);
  sign.end();
  const signature = sign.sign(privateKey, 'base64url');

  return `${signingInput}.${signature}`;
}

let installationsCache: { at: number; value: any[] } | null = null;
let installationsInflight: Promise<any[]> | null = null;

export async function getAppInstallations() {
  if (installationsCache && Date.now() - installationsCache.at < 10 * 60 * 1000) return installationsCache.value;
  if (installationsInflight) return installationsInflight;
  installationsInflight = (async () => {
    const jwt = generateJWT();
    const res = await fetch(`${GITHUB_API}/app/installations`, {
      headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github.v3+json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    installationsCache = { at: Date.now(), value: Array.isArray(data) ? data : [] };
    return installationsCache.value;
  })().finally(() => {
    installationsInflight = null;
  });
  return installationsInflight;
}

export async function getInstallationInfo(installationId: number): Promise<{ accountLogin: string; accountId: number; avatarUrl: string } | null> {
  const jwt = generateJWT();
  const res = await fetch(`${GITHUB_API}/app/installations/${installationId}`, {
    headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github.v3+json' },
  });
  if (!res.ok) {
    return null;
  }
  const data = await res.json();
  return {
    accountLogin: data.account?.login || '',
    accountId: data.account?.id || 0,
    avatarUrl: data.account?.avatar_url || '',
  };
}

const tokenCache = new Map<number, { token: string; expiresAt: number }>();

export async function getInstallationAccessToken(installationId: number): Promise<string> {
  const cached = tokenCache.get(installationId);
  if (cached && cached.expiresAt - Date.now() > 60 * 1000) return cached.token;
  const jwt = generateJWT();
  const res = await fetch(`${GITHUB_API}/app/installations/${installationId}/access_tokens`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github.v3+json' },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Failed to get installation token: ${res.status}`);
  }
  const data = await res.json();
  const expiresAt = data.expires_at ? Date.parse(data.expires_at) : Date.now() + 50 * 60 * 1000;
  if (data.token) tokenCache.set(installationId, { token: data.token, expiresAt });
  return data.token;
}

/**
 * Find the installation that actually has access to a given repo.
 * Unlike listing all app installations and picking [0], this resolves the
 * exact installation for the target repo — robust when the app is installed
 * on more than one account/org.
 */
export async function getRepoInstallation(owner: string, repo: string): Promise<number | null> {
  const jwt = generateJWT();
  const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}/installation`, {
    headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github.v3+json' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.id || null;
}

/** Fresh installation access token scoped to the repo the app is installed on (or null). */
export async function getRepoBotToken(owner: string, repo: string): Promise<string | null> {
  try {
    let installationId = await getRepoInstallation(owner, repo);
    if (!installationId) {
      // Fallback: resolve the installation by account so a repo-rename/redirect
      // hiccup on the repo-scoped lookup can never silently break uploads.
      const installations = await getAppInstallations();
      const match = installations.find((i: any) => i.account?.login === owner) || installations[0];
      installationId = match?.id || null;
    }
    if (!installationId) return null;
    return await getInstallationAccessToken(installationId);
  } catch {
    return null;
  }
}

export async function getAppInfo() {
  const jwt = generateJWT();
  const res = await fetch(`${GITHUB_API}/app`, {
    headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github.v3+json' },
  });
  if (!res.ok) return null;
  return res.json();
}
