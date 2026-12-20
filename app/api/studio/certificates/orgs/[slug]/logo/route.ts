import { NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { config } from '@/lib/config';
import { getRepoBotToken } from '@/lib/github-app';
import { getStudioOrgRole, canManageStudioOrg, isArmsAdminOrManager } from '@/lib/studio-org-access';

// Upload the organization logo to the app's GitHub repository (same pattern
// as club logos): GitHub App bot token first, then server PAT fallback.
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(req, RATE_LIMITS.upload);
  if (!rl.success) return rl.response!;
  try {
    const email = await getUserEmail(req);
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { slug } = await params;
    const { prisma } = await import('@/lib/prisma');

    const org = await prisma.studioOrganization.findUnique({ where: { slug } });
    if (!org) return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    const role = await getStudioOrgRole(org, email);
    if (!canManageStudioOrg(role) && !(await isArmsAdminOrManager(email))) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    const formData = await req.formData().catch(() => null);
    const file = formData?.get('logo') as File | null;
    if (!file || typeof file === 'string') return NextResponse.json({ error: 'No logo file provided' }, { status: 400 });
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'Max 5MB' }, { status: 400 });

    const rawExt = (file.name.split('.').pop() || '').toLowerCase();
    const ext = ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(rawExt) ? (rawExt === 'jpeg' ? 'jpg' : rawExt) : 'png';
    const base64 = Buffer.from(await file.arrayBuffer()).toString('base64');
    const filePath = `studio-orgs/${org.slug}/logo.${ext}`;

    const token = (await getRepoBotToken(config.owner, config.repo)) || process.env.GITHUB_TOKEN || process.env.GITHUB_PAT;
    if (!token) return NextResponse.json({ error: 'GitHub not configured' }, { status: 500 });

    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
    };

    // Existing file SHA (required to replace via Contents API).
    let sha: string | null = null;
    try {
      const res = await fetch(`https://api.github.com/repos/${config.owner}/${config.repo}/contents/${filePath}?ref=${config.branch}`, { headers });
      if (res.ok) {
        const meta = await res.json();
        sha = meta.sha || null;
      }
    } catch {}

    const body: any = {
      message: `Update studio org logo: ${org.slug}`,
      content: base64,
      branch: config.branch,
    };
    if (sha) body.sha = sha;

    const res = await fetch(`https://api.github.com/repos/${config.owner}/${config.repo}/contents/${filePath}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('Org logo GitHub upload failed:', res.status, detail.slice(0, 300));
      return NextResponse.json({ error: 'Failed to upload logo to GitHub' }, { status: 500 });
    }

    const logoUrl = `https://raw.githubusercontent.com/${config.owner}/${config.repo}/${config.branch}/${filePath}`;
    await prisma.studioOrganization.update({ where: { id: org.id }, data: { logoUrl } });
    return NextResponse.json({ success: true, logoUrl });
  } catch {
    return NextResponse.json({ error: 'Failed to upload logo' }, { status: 500 });
  }
}
