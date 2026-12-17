import { after, NextRequest, NextResponse } from 'next/server';
import { getUserEmail } from '@/lib/get-user';
import { config } from '@/lib/config';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { hasPermission } from '@/lib/permissions';
import { readNoticesIndex, writeNoticesIndex, uploadNoticeAttachment, isNoticeExpired, renameNoticeAttachment, deleteNoticeAttachments, deleteNoticeAttachmentUrl, mainCategoryOf, type Notice, type NoticeCategory, type MainNoticeCategory } from '@/lib/notices';

const GITHUB_API = 'https://api.github.com';

/** Default auto-delete TTL in days (≈6 months). */
const DEFAULT_NOTICE_TTL_DAYS = 183;

export async function GET(req: NextRequest) {
  let notices = await readNoticesIndex();
  // Lazy self-heal: no cron is required. Whenever a notice route is opened, any
  // expired notices are deleted from the GitHub index (and their attachments)
  // before the response is returned, so the repo stays clean without a cron.
  const expired = notices.some(n => isNoticeExpired(n));
  if (expired) {
    const email = await getUserEmail(req).catch(() => '');
    const token = await getToken(email || '');
    if (token) {
      // Runs after the response is sent (Vercel keeps the function alive), so
      // the page is fast while expired notices + attachments are still removed
      // from GitHub on this very visit.
      after(async () => {
        try {
          const { removeExpiredNotices } = await import('@/lib/notices');
          await removeExpiredNotices(token, {
            name: 'IIUC-ARMS Auto Cleanup',
            email: 'bot@iiuc-arms.eu.cc',
          });
        } catch (err: any) {
          console.error('[notices] lazy cleanup failed:', err?.message || err);
        }
      });
    }
  }
  // Filter out expired and scheduled (not yet published) notices
  notices = notices.filter(n => !isNoticeExpired(n) && n.status !== 'scheduled');
  return NextResponse.json(
    { success: true, notices },
    { headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' } },
  );
}

export async function POST(req: NextRequest) {
  const rl = rateLimit(req, RATE_LIMITS.general);
  if (!rl.success) return rl.response!;

  const email = await getUserEmail(req);
  if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const profile = await (await import('@/lib/prisma')).prisma.profile.findUnique({ where: { userId: email } });
  const effectiveRole = config.getEffectiveRole(email, profile?.role);
  if (!(await hasPermission('publishNotice', effectiveRole, profile?.isCR || false, email))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Resolve a token that can actually write to the notices repo before doing
  // any work, so failures are reported clearly instead of surfacing as a 500.
  const writeToken = await getToken(email);

  try {
    const body = await req.json();
      const { action } = body;

    if (!writeToken) {
      return NextResponse.json(
        { error: 'GitHub write token is not configured or has no write access to the notices repo' },
        { status: 500 },
      );
    }

    if (action === 'create' || action === 'update') {
      const { notice, scheduledAt, telegramTargets } = body as { notice: Omit<Notice, 'id' | 'publishedAt'> & { id?: string; ttlDays?: number | null }; scheduledAt?: string; telegramTargets?: ('channel' | 'group' | 'personal')[] };
      if (!notice?.title?.trim()) return NextResponse.json({ error: 'Title required' }, { status: 400 });

      const notices = await readNoticesIndex();
      const now = new Date().toISOString();
      const author = { name: profile?.name || email.split('@')[0], email };

      // Compute expiresAt: null = never expire, number = days from now, default = 6 months
      let expiresAt: string | undefined;
      if (notice.ttlDays === null) {
        expiresAt = undefined; // never expires
      } else if (typeof notice.ttlDays === 'number' && notice.ttlDays > 0) {
        const d = new Date();
        d.setDate(d.getDate() + notice.ttlDays);
        expiresAt = d.toISOString();
      } else {
        const d = new Date();
        d.setDate(d.getDate() + DEFAULT_NOTICE_TTL_DAYS);
        expiresAt = d.toISOString();
      }

      if (action === 'create') {
        // Determine if this is a scheduled or immediate publish
        const isScheduled = scheduledAt && new Date(scheduledAt) > new Date();
        const rawCategory = (notice.category as string) || 'notice';
        const newNotice: Notice = {
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: notice.title.trim(),
          description: (notice.description || '').trim(),
          mainCategory: (notice.mainCategory as MainNoticeCategory) || mainCategoryOf(rawCategory),
          category: (rawCategory === 'notice' ? 'non-academic' : rawCategory) as NoticeCategory,
          date: notice.date || now.split('T')[0],
          pinned: !!notice.pinned,
          attachmentUrl: notice.attachmentUrl,
          attachmentName: notice.attachmentName,
          link: notice.link?.trim() || undefined,
          publishedBy: email,
          publishedByName: profile?.name || email.split('@')[0],
          publishedAt: now,
          expiresAt,
          scheduledAt: isScheduled ? scheduledAt : undefined,
          status: isScheduled ? 'scheduled' : 'published',
          telegramTargets: telegramTargets && telegramTargets.length > 0 ? telegramTargets : undefined,
        };
        notices.unshift(newNotice);

        await writeNoticesIndex(notices, writeToken, `notice: ${isScheduled ? 'schedule' : 'publish'} "${newNotice.title}"`, author);

        // Rename attachment to canonical name (title + category + date)
        if (newNotice.attachmentUrl) {
          const renameToken = writeToken;
          renameNoticeAttachment(newNotice.attachmentUrl, newNotice.title, newNotice.category, newNotice.date, renameToken, author)
            .then(result => {
              if (result) {
                const idx2 = notices.findIndex(n => n.id === newNotice.id);
                if (idx2 !== -1) {
                  notices[idx2].attachmentUrl = result.url;
                  notices[idx2].attachmentName = result.name;
                  writeNoticesIndex(notices, renameToken, `notice: rename attachment → ${result.name}`, author).catch(() => {});
                }
              }
            }).catch(() => {});
        }

        // Only broadcast immediately if not scheduled
        if (!isScheduled) {
          broadcastNotice(newNotice, telegramTargets).catch(() => {});
        }

        return NextResponse.json({ success: true, notice: newNotice });
      }

      // Update
      const idx = notices.findIndex(n => n.id === notice.id);
      if (idx === -1) return NextResponse.json({ error: 'Notice not found' }, { status: 404 });

      const oldAttachmentUrl = notices[idx].attachmentUrl;
      const prevCategory = notices[idx].category;
      const rawCategory = (notice.category as string) || prevCategory || 'notice';

      notices[idx] = {
        ...notices[idx],
        title: notice.title.trim(),
        description: (notice.description || '').trim(),
        mainCategory: (notice.mainCategory as MainNoticeCategory) || notices[idx].mainCategory || mainCategoryOf(rawCategory),
        category: (rawCategory === 'notice' ? 'non-academic' : rawCategory) as NoticeCategory,
        date: notice.date || notices[idx].date,
        pinned: !!notice.pinned,
        attachmentUrl: notice.attachmentUrl ?? notices[idx].attachmentUrl,
        attachmentName: notice.attachmentName ?? notices[idx].attachmentName,
        link: notice.link?.trim() || undefined,
        expiresAt,
      };

      await writeNoticesIndex(notices, writeToken, `notice: update "${notices[idx].title}"`, author);

      // Remove the previous attachment file from GitHub when it was replaced
      if (oldAttachmentUrl && notices[idx].attachmentUrl && oldAttachmentUrl !== notices[idx].attachmentUrl) {
        await deleteNoticeAttachmentUrl(oldAttachmentUrl, writeToken, author).catch(() => {});
      }

      // Rename attachment to canonical name if it exists and title/category/date changed
      if (notices[idx].attachmentUrl) {
        const renameToken = writeToken;
        renameNoticeAttachment(notices[idx].attachmentUrl!, notices[idx].title, notices[idx].category, notices[idx].date, renameToken, author)
          .then(result => {
            if (result) {
              const idx2 = notices.findIndex(n => n.id === notices[idx].id);
              if (idx2 !== -1) {
                notices[idx2].attachmentUrl = result.url;
                notices[idx2].attachmentName = result.name;
                writeNoticesIndex(notices, renameToken, `notice: rename attachment → ${result.name}`, author).catch(() => {});
              }
            }
          }).catch(() => {});
      }

      return NextResponse.json({ success: true, notice: notices[idx] });
    }

    if (action === 'delete') {
      const { id } = body as { id: string };
      const notices = await readNoticesIndex();
      const target = notices.find(n => n.id === id);
      if (!target) {
        return NextResponse.json({ error: 'Notice not found' }, { status: 404 });
      }
      const author = { name: profile?.name || email.split('@')[0], email };

      // Delete the attachment best-effort so a missing/stale file can never
      // block removing the notice itself from the index.
      try {
        await deleteNoticeAttachments(target, writeToken, author);
      } catch (err: any) {
        console.error('[notices] attachment delete failed:', err?.message || err);
      }

      // Remove from JSON index
      const filtered = notices.filter(n => n.id !== id);
      await writeNoticesIndex(filtered, writeToken, `notice: delete "${target.title}"`, author);
      return NextResponse.json({ success: true, notices: filtered });
    }

    if (action === 'upload') {
      const { fileBase64, fileName } = body as { fileBase64: string; fileName: string };
      if (!fileBase64 || !fileName) {
        return NextResponse.json({ error: 'File required' }, { status: 400 });
      }
      const author = { name: profile?.name || email.split('@')[0], email };
      const url = await uploadNoticeAttachment(fileBase64, fileName, writeToken, author);
      return NextResponse.json({ success: true, url, fileName });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    const msg = err?.message || 'Failed';
    const hint = /blob:|tree:|commit:|refupdate|\b(401|403|404)\b/.test(msg)
      ? ' — the GitHub token needs Contents: Read & write access to the notices repo and the branch must not be protected.'
      : '';
    console.error('[notices] write failed:', msg);
    return NextResponse.json({ error: `Notice update failed: ${msg}${hint}` }, { status: 500 });
  }
}

async function tokenCanWrite(token: string): Promise<boolean> {
  try {
    const res = await fetch(`${GITHUB_API}/repos/${config.owner}/${config.repo}`, {
      headers: {
        Authorization: `token ${token}`,
        Accept: 'application/vnd.github.v3+json',
      },
    });
    if (!res.ok) return false;
    const data = await res.json();
    return !!(data?.permissions?.push || data?.permissions?.admin || data?.permissions?.maintain);
  } catch {
    return false;
  }
}

// Resolve a token that can actually write to the notices repo. The previous
// version tried the GitHub App token first and returned it even when the app
// was installed on a different repo, which made every delete fail with 500.
async function getToken(email: string): Promise<string> {
  const candidates: string[] = [];

  // 1. The signed-in user's own GitHub token. Profiles store it encrypted.
  try {
    const { prisma } = await import('@/lib/prisma');
    const profile = await prisma.profile.findUnique({
      where: { userId: email },
      select: { githubToken: true },
    });
    if (profile?.githubToken) {
      const { decrypt, isEncrypted } = await import('@/lib/crypto');
      const raw = isEncrypted(profile.githubToken)
        ? decrypt(profile.githubToken)
        : profile.githubToken;
      if (raw) candidates.push(raw);
    }
  } catch {}

  // 2. The GitHub access token attached to the current session.
  try {
    const { getServerSession } = await import('next-auth');
    const { authOptions } = await import('@/lib/auth-options');
    const session = await getServerSession(authOptions);
    const accessToken = (session as any)?.accessToken;
    if (accessToken) candidates.push(accessToken);
  } catch {}

  // 3. A server-side PAT.
  if (process.env.GITHUB_TOKEN) candidates.push(process.env.GITHUB_TOKEN);

  // 4. The GitHub App installation token.
  try {
    const { getRepoBotToken } = await import('@/lib/github-app');
    const bot = await getRepoBotToken(config.owner, config.repo);
    if (bot) candidates.push(bot);
  } catch {}

  const unique = Array.from(new Set(candidates.filter(Boolean)));
  for (const token of unique) {
    if (await tokenCanWrite(token)) return token;
  }
  return unique[0] || '';
}

async function broadcastNotice(notice: Notice, targetTypes?: ('channel' | 'group' | 'personal')[]) {
  try {
    const { sendMessage, sendDocument, CHANNEL_ID, GROUP_ID, SITE_URL } = await import('@/lib/telegram/api');

    // Determine which target types to send to (default: all if not specified)
    const sendToChannel = !targetTypes || targetTypes.includes('channel');
    const sendToGroup = !targetTypes || targetTypes.includes('group');
    const sendToPersonal = !targetTypes || targetTypes.includes('personal');

    // Load dynamic broadcast targets from DB (unifies both postingChannels and
    // broadcastTargets so channels configured from either UI are honoured).
    let dynamicTargets: { chatId: string; type: string; enabled: boolean }[] = [];
    try {
      const { getEffectiveBroadcastTargets } = await import('@/lib/telegram/api');
      dynamicTargets = await getEffectiveBroadcastTargets();
    } catch {}

    const catLabel = notice.category === 'academic-calendar' ? 'Academic Calendar'
      : notice.category === 'bus-schedule' ? 'Bus Schedule'
      : notice.category === 'academic' ? 'Academic Notice' : 'General Notice';
    const mainLabel = notice.mainCategory === 'academic' ? 'Academic' : 'Non-Academic';
    const emoji = notice.category === 'academic-calendar' ? '📅'
      : notice.category === 'bus-schedule' ? '🚌' : '📢';

    const hasAttachment = !!notice.attachmentUrl;
    const isImage = hasAttachment && /\.(jpg|jpeg|png|gif|webp)$/i.test(notice.attachmentUrl!);
    const isPdf = hasAttachment && /\.pdf$/i.test(notice.attachmentUrl!);

    // --- Promotional footer ---
    const footer = [
      '',
      '━━━━━━━━━━━━━━━━━━',
      `🏛️ <b>Published by IIUC-ARMS</b>`,
      `📅 ${notice.date || new Date().toISOString().split('T')[0]}`,
      '',
      '🔗 <b>Follow us:</b>',
      `• 📢 Telegram Channel: <a href="https://t.me/iiuc_arms">t.me/iiuc_arms</a>`,
      `• 💬 Telegram Group: <a href="https://t.me/iiuc_arms_chat">t.me/iiuc_arms_chat</a>`,
      `• 🤖 Talk to Bot: <a href="https://t.me/${process.env.TELEGRAM_BOT_USERNAME || 'iiuc_arms_bot'}">@${process.env.TELEGRAM_BOT_USERNAME || 'iiuc_arms_bot'}</a>`,
      `• 🌐 Open App: <a href="${SITE_URL}">IIUC-ARMS</a>`,
      '',
      `📋 <a href="${SITE_URL}/notices/${notice.id}">View this Notice →</a>`,
      `📋 <a href="${SITE_URL}/notices">View All Notices →</a>`,
    ].filter(Boolean).join('\n');

    // --- Main message body ---
    let body = `${emoji} <b>${mainLabel} · ${catLabel}</b>\n`;
    body += `<b>${notice.title}</b>\n`;
    if (notice.description) body += `\n${notice.description}\n`;
    if (notice.link) body += `\n🔗 <a href="${notice.link}">Open Link</a>`;
    if (hasAttachment && !isImage && !isPdf) {
      body += `\n📎 <a href="${notice.attachmentUrl}">Download: ${notice.attachmentName || 'Attachment'}</a>`;
    }

    const fullText = body + footer;

    // --- Send to dynamic targets (DB-configured) ---
    const sentChatIds = new Set<string>();

    for (const target of dynamicTargets) {
      if (target.type === 'channel' && !sendToChannel) continue;
      if (target.type === 'group' && !sendToGroup) continue;
      if (target.type === 'personal' && !sendToPersonal) continue;
      if (!target.chatId) continue;

      try {
        if (target.type === 'personal') {
          // Skip individual DMs in dynamic targets — handled below
          continue;
        }
        if (hasAttachment && (isImage || isPdf)) {
          await sendDocument(target.chatId, notice.attachmentUrl!, fullText);
        } else {
          await sendMessage(target.chatId, fullText, { disable_web_page_preview: !hasAttachment });
        }
        sentChatIds.add(target.chatId);
        console.log(`[TG] Broadcast to ${target.type} ${target.chatId} OK`);
      } catch (e) { console.error(`[TG] Broadcast to ${target.type} ${target.chatId} failed:`, e); }
    }

    // --- Fallback: send to env-var targets if not already sent via dynamic targets ---
    // Channel fallback
    if (sendToChannel && CHANNEL_ID && !sentChatIds.has(CHANNEL_ID)) {
      try {
        if (hasAttachment && (isImage || isPdf)) {
          await sendDocument(CHANNEL_ID, notice.attachmentUrl!, fullText);
        } else {
          await sendMessage(CHANNEL_ID, fullText, { disable_web_page_preview: !hasAttachment });
        }
      } catch (e) { console.error('[TG] Channel send failed:', e); }
    }

    // Group fallback
    if (sendToGroup && GROUP_ID && !sentChatIds.has(GROUP_ID)) {
      try {
        if (hasAttachment && (isImage || isPdf)) {
          await sendDocument(GROUP_ID, notice.attachmentUrl!, fullText);
        } else {
          await sendMessage(GROUP_ID, fullText, { disable_web_page_preview: !hasAttachment });
        }
      } catch (e) { console.error('[TG] Group send failed:', e); }
    }

    // --- Send to individual users (bot DM) ---
    if (sendToPersonal) {
      const hasPersonalTargets = dynamicTargets.some(t => t.type === 'personal');
      if (!hasPersonalTargets) {
        // Fallback to department notifications
        const { sendDepartmentNotifications } = await import('@/lib/telegram/notifications');
        await sendDepartmentNotifications(['ALL'], fullText, {
          type: 'notice', title: `${catLabel}: ${notice.title}`,
        }).catch(() => {});
      }
    }
  } catch (e) { console.error('[TG] broadcastNotice failed:', e); }
}
