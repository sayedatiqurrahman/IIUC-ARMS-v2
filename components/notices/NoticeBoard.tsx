'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { config } from '@/lib/config';
import { noticeAttachmentUrl } from '@/lib/notice-proxy';
import type { Notice, NoticeCategory, MainNoticeCategory } from '@/lib/notices';
import { CATEGORY_META, MAIN_CATEGORY_META, SUBCATEGORIES_FOR_MAIN, mainCategoryOf } from '@/lib/notices';
import NoticePublishModal, { type NoticePublishOptions } from './NoticePublishModal';
import { useConfirm } from '@/components/ConfirmModal';
import { showToast } from '@/lib/utils';

const MAIN_CATEGORIES: { key: MainNoticeCategory; label: string; icon: string }[] = [
  { key: 'academic', label: 'Academic', icon: 'fas fa-graduation-cap' },
  { key: 'non-academic', label: 'Non-Academic', icon: 'fas fa-bullhorn' },
];

function linkLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '');
    return host || 'Open link';
  } catch {
    return 'Open link';
  }
}

export default function NoticeBoardView() {
  const { data: session } = useSession();
  const { confirm, confirmDialog } = useConfirm();
  const email = session?.user?.email || '';
  const userRole = email ? config.detectRole(email) : null;
  const isPrivileged = userRole === 'admin' || userRole === 'teacher' || userRole === 'manager';

  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [mainFilter, setMainFilter] = useState<MainNoticeCategory | 'all'>('all');
  const [subFilter, setSubFilter] = useState<NoticeCategory | 'all'>('all');
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);

  // Create/Edit state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Notice | null>(null);
  const [form, setForm] = useState({ title: '', description: '', mainCategory: 'academic' as MainNoticeCategory, category: 'academic' as NoticeCategory, date: '', pinned: false, link: '', ttlDays: 183 as number | null });
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);
  const pendingAttachmentRef = useRef<File | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState(''); // blob URL for local preview

  // Publish modal state
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [pendingNotice, setPendingNotice] = useState<{ notice: any; action: string } | null>(null);

  const fetchNotices = useCallback(async () => {
    try {
      const res = await fetch(`/api/notices?t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) setNotices(data.notices);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchNotices(); }, [fetchNotices]);

  const filtered = notices
    .filter(n => mainFilter === 'all' || (n.mainCategory || mainCategoryOf(n.category)) === mainFilter)
    .filter(n => subFilter === 'all' || n.category === subFilter)
    .filter(n => {
      if (!search) return true;
      const q = search.toLowerCase();
      return n.title.toLowerCase().includes(q) || n.description.toLowerCase().includes(q);
    })
    .filter(n => {
      if (!dateFrom && !dateTo) return true;
      const nd = new Date(n.date).getTime();
      if (dateFrom && nd < new Date(dateFrom).getTime()) return false;
      if (dateTo && nd > new Date(dateTo + 'T23:59:59').getTime()) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', description: '', mainCategory: 'academic', category: 'academic', date: new Date().toISOString().split('T')[0], pinned: false, link: '', ttlDays: 183 });
    pendingAttachmentRef.current = null;
    if (attachmentPreview.startsWith('blob:')) URL.revokeObjectURL(attachmentPreview);
    setAttachmentPreview('');
    setShowForm(true);
  };

  const openEdit = (n: Notice) => {
    setEditing(n);
    // Compute remaining TTL days from expiresAt
    let ttlDays: number | null = 183;
    if (n.expiresAt) {
      const remaining = Math.ceil((new Date(n.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      ttlDays = remaining > 0 ? remaining : 0;
    } else {
      ttlDays = null; // never expires
    }
    setForm({ title: n.title, description: n.description, mainCategory: n.mainCategory || mainCategoryOf(n.category), category: n.category, date: n.date, pinned: n.pinned, link: n.link || '', ttlDays });
    pendingAttachmentRef.current = null;
    if (attachmentPreview.startsWith('blob:')) URL.revokeObjectURL(attachmentPreview);
    setAttachmentPreview('');
    setShowForm(true);
  };

  // ─── Store file locally only — upload happens on save ───
  const handleAttachmentSelect = (file: File) => {
    // Revoke old preview
    if (attachmentPreview.startsWith('blob:')) URL.revokeObjectURL(attachmentPreview);
    const blobUrl = URL.createObjectURL(file);
    setAttachmentPreview(blobUrl);
    pendingAttachmentRef.current = file;
    setForm(f => ({ ...f, attachmentName: file.name } as any));
  };

  const removeAttachment = () => {
    if (attachmentPreview.startsWith('blob:')) URL.revokeObjectURL(attachmentPreview);
    setAttachmentPreview('');
    pendingAttachmentRef.current = null;
    setForm(f => ({ ...f, attachmentUrl: '', attachmentName: '' } as any));
  };

  const closeForm = () => {
    setShowForm(false);
    removeAttachment();
  };

  // Upload attachment to GitHub — called only during save
  const uploadPendingAttachment = async (): Promise<{ url: string; name: string } | null> => {
    if (!pendingAttachmentRef.current) return null;
    const file = pendingAttachmentRef.current;
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upload', fileBase64: base64.split(',')[1], fileName: file.name }),
      });
      const data = await res.json();
      if (data.success) {
        pendingAttachmentRef.current = null;
        return { url: data.url, name: data.fileName };
      }
    } catch {}
    return null;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleAttachmentSelect(file);
    if (e.target) e.target.value = '';
  };

  const handlePaste = useCallback((e: ClipboardEvent) => {
    if (!showForm) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) { e.preventDefault(); handleAttachmentSelect(file); break; }
      }
    }
  }, [showForm]);

  useEffect(() => {
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  const handleSave = async () => {
    if (!form.title.trim()) return;

    // Upload pending attachment first
    let attachmentUrl = (form as any).attachmentUrl || '';
    let attachmentName = (form as any).attachmentName || '';
    if (pendingAttachmentRef.current) {
      setSaving(true);
      const uploaded = await uploadPendingAttachment();
      if (uploaded) {
        attachmentUrl = uploaded.url;
        attachmentName = uploaded.name;
        setForm(f => ({ ...f, attachmentUrl, attachmentName } as any));
      }
    }

    // For edits, save directly (no publish modal)
    if (editing) {
      setSaving(true);
      try {
        const res = await fetch('/api/notices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update',
            notice: { ...form, id: editing.id, attachmentUrl, attachmentName },
          }),
        });
        const data = await res.json();
        if (data.success) {
          closeForm();
          fetchNotices();
        }
      } catch {}
      setSaving(false);
    } else {
      // For new notices, open publish modal
      setPendingNotice({
        notice: { ...form, attachmentUrl, attachmentName },
        action: 'create',
      });
      setShowForm(false);
      setShowPublishModal(true);
      setSaving(false);
    }
  };

  const handlePublishConfirm = async (options: NoticePublishOptions) => {
    if (!pendingNotice) return;
    setSaving(true);
    setShowPublishModal(false);
    try {
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: pendingNotice.action,
          notice: pendingNotice.notice,
          scheduledAt: options.scheduledAt,
          telegramTargets: options.telegramTargets,
        }),
      });
      const data = await res.json();
      if (data.success) {
        removeAttachment();
        fetchNotices();
      }
    } catch {}
    setSaving(false);
    setPendingNotice(null);
  };

  const handleDelete = async (id: string) => {
    const target = notices.find(n => n.id === id);
    const ok = await confirm({
      title: 'Delete notice',
      message: `Delete “${target?.title || 'this notice'}”? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast(data.error || 'Failed to delete notice', 'error');
        return;
      }
      showToast('Notice deleted', 'success');
      setNotices(prev => prev.filter(n => n.id !== id));
      setSelectedNotice(prev => (prev?.id === id ? null : prev));
      fetchNotices();
    } catch {
      showToast('Failed to delete notice — check your connection', 'error');
    }
  };

  const formatDate = (d: string) => {
    try { return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch { return d; }
  };

  return (
    <div className="min-h-[80vh] max-w-5xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-dark-text flex items-center gap-2">
            <i className="fas fa-bullhorn text-qsis"></i> Notice Board
          </h1>
          <p className="text-[0.78rem] text-dark-text2 mt-0.5">Academic notices, calendar updates, and bus schedules</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isPrivileged && (
            <button onClick={openCreate} className="px-4 py-2 rounded-xl bg-qsis text-white text-[0.8rem] font-semibold hover:brightness-110 transition cursor-pointer">
              <i className="fas fa-plus mr-1.5"></i>New Notice
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-5">
        <div className="flex gap-1.5 flex-wrap flex-col w-full sm:w-auto">
          <div className="flex gap-1.5 flex-wrap">
            <button onClick={() => { setMainFilter('all'); setSubFilter('all'); }}
              className={`px-3 py-1.5 rounded-lg text-[0.75rem] font-medium border cursor-pointer transition ${mainFilter === 'all' ? 'bg-qsis/15 border-qsis/30 text-qsis' : 'bg-dark-bg2 border-dark-border text-dark-text2 hover:text-dark-text'}`}>
              <i className="fas fa-layer-group mr-1"></i>All
            </button>
            {MAIN_CATEGORIES.map(m => (
              <button key={m.key} onClick={() => { setMainFilter(m.key); setSubFilter('all'); }}
                className={`px-3 py-1.5 rounded-lg text-[0.75rem] font-medium border cursor-pointer transition ${mainFilter === m.key ? 'bg-qsis/15 border-qsis/30 text-qsis' : 'bg-dark-bg2 border-dark-border text-dark-text2 hover:text-dark-text'}`}>
                <i className={`${m.icon} mr-1`}></i>{m.label}
              </button>
            ))}
          </div>
          {mainFilter !== 'all' && SUBCATEGORIES_FOR_MAIN[mainFilter].length > 1 && (
            <div className="flex gap-1.5 flex-wrap">
              <button onClick={() => setSubFilter('all')}
                className={`px-2.5 py-1 rounded-md text-[0.7rem] font-medium border cursor-pointer transition ${subFilter === 'all' ? 'bg-qsis/15 border-qsis/30 text-qsis' : 'bg-dark-bg3 border-dark-border text-dark-text3 hover:text-dark-text'}`}>
                All types
              </button>
              {SUBCATEGORIES_FOR_MAIN[mainFilter].map(key => {
                const m = CATEGORY_META[key];
                return (
                  <button key={key} onClick={() => setSubFilter(key)}
                    className={`px-2.5 py-1 rounded-md text-[0.7rem] font-medium border cursor-pointer transition ${subFilter === key ? 'bg-qsis/15 border-qsis/30 text-qsis' : 'bg-dark-bg3 border-dark-border text-dark-text3 hover:text-dark-text'}`}>
                    <i className={`${m.icon} mr-1`}></i>{m.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 sm:ml-auto flex-wrap">
          <div className="flex items-center gap-1.5">
            <i className="fas fa-calendar-day text-dark-text3 text-[0.65rem]"></i>
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} placeholder="From"
              className="px-2 py-1.5 rounded-lg bg-dark-bg2 border border-dark-border text-[0.72rem] text-dark-text w-[130px] focus:border-qsis outline-none" />
            <span className="text-dark-text3 text-[0.65rem]">to</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} placeholder="To"
              className="px-2 py-1.5 rounded-lg bg-dark-bg2 border border-dark-border text-[0.72rem] text-dark-text w-[130px] focus:border-qsis outline-none" />
            {(dateFrom || dateTo) && (
              <button onClick={() => { setDateFrom(''); setDateTo(''); }}
                className="w-6 h-6 rounded-md bg-dark-bg3 flex items-center justify-center text-dark-text3 hover:text-red-400 cursor-pointer border-none" title="Clear dates">
                <i className="fas fa-times text-[0.6rem]"></i>
              </button>
            )}
          </div>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..."
            className="px-3 py-1.5 rounded-lg bg-dark-bg2 border border-dark-border text-[0.78rem] text-dark-text w-40 focus:border-qsis outline-none" />
          <button onClick={() => setViewMode(v => v === 'card' ? 'list' : 'card')}
            className="w-8 h-8 rounded-lg bg-dark-bg2 border border-dark-border flex items-center justify-center text-dark-text2 hover:text-dark-text cursor-pointer">
            <i className={`fas ${viewMode === 'card' ? 'fa-list' : 'fa-th-large'} text-sm`}></i>
          </button>
        </div>
      </div>

      {/* Notices */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="rounded-2xl border border-dark-border bg-dark-bg2 p-5 animate-pulse">
              <div className="h-4 w-1/3 bg-dark-bg3 rounded mb-3"></div>
              <div className="h-5 w-2/3 bg-dark-bg3 rounded mb-2"></div>
              <div className="h-3 w-full bg-dark-bg3 rounded"></div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <i className="fas fa-bullhorn text-4xl text-dark-text3 mb-3"></i>
          <p className="text-dark-text2 text-[0.85rem]">No notices found</p>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map(n => {
            const meta = CATEGORY_META[n.category];
            return (
              <div key={n.id} className={`min-w-0 rounded-2xl border bg-dark-bg2 p-5 transition-all hover:border-qsis/30 ${n.pinned ? 'border-qsis/40 ring-1 ring-qsis/10' : 'border-dark-border'}`}>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[0.65rem] font-medium ${meta.bg} ${meta.color}`}>
                      <i className={`${meta.icon} mr-1`}></i>{meta.label}
                    </span>
                    {n.pinned && <i className="fas fa-thumbtack text-qsis text-[0.7rem]"></i>}
                  </div>
                  {isPrivileged && (
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(n)} className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis cursor-pointer border-none"><i className="fas fa-edit text-[0.65rem]"></i></button>
                      <button onClick={() => handleDelete(n.id)} className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-red-400 cursor-pointer border-none"><i className="fas fa-trash text-[0.65rem]"></i></button>
                    </div>
                  )}
                </div>
                <Link href={`/notices/${n.id}`} className="block">
                  <h3 className="text-[0.9rem] font-bold text-dark-text mb-1.5 leading-snug hover:text-qsis transition break-words">{n.title}</h3>
                </Link>
                {n.link && (
                  <a href={n.link} target="_blank" rel="noopener noreferrer" title={n.link}
                    className="flex max-w-full min-w-0 items-center gap-1.5 text-[0.75rem] text-qsis hover:underline mb-3">
                    <i className="fas fa-external-link-alt shrink-0"></i>
                    <span className="truncate">{linkLabel(n.link)}</span>
                  </a>
                )}
                {n.attachmentUrl && (() => {
                  const ext = (n.attachmentName || n.attachmentUrl).split('.').pop()?.toLowerCase() || '';
                  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
                  const isPdf = ext === 'pdf';
                  return (
                    <div className="mb-3">
                      <Link href={`/notices/${n.id}`} className="block">
                        {isImage ? (
                          <div className="rounded-xl overflow-hidden border border-dark-border hover:border-qsis/40 transition">
                            <img src={noticeAttachmentUrl(n.attachmentUrl)} alt={n.attachmentName || 'Attachment'} className="w-full max-h-48 object-cover" loading="lazy" />
                          </div>
                        ) : isPdf ? (
                          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20 hover:bg-red-500/15 transition">
                            <i className="fas fa-file-pdf text-red-400 text-lg"></i>
                            <div className="min-w-0">
                              <p className="text-[0.75rem] font-medium text-dark-text truncate">{n.attachmentName || 'PDF Attachment'}</p>
                              <p className="text-[0.65rem] text-dark-text3">Click to preview</p>
                            </div>
                            <i className="fas fa-eye text-dark-text3 text-[0.65rem] ml-auto"></i>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-dark-bg3 border border-dark-border hover:border-qsis/40 transition">
                            <i className="fas fa-file text-dark-text3 text-lg"></i>
                            <div className="min-w-0">
                              <p className="text-[0.75rem] font-medium text-dark-text truncate">{n.attachmentName || 'Attachment'}</p>
                              <p className="text-[0.65rem] text-dark-text3">Click to view</p>
                            </div>
                            <i className="fas fa-eye text-dark-text3 text-[0.65rem] ml-auto"></i>
                          </div>
                        )}
                      </Link>
                    </div>
                  );
                })()}
                <div className="flex items-center justify-between text-[0.65rem] text-dark-text3 mt-auto pt-2 border-t border-dark-border">
                  <span>{formatDate(n.date)}</span>
                  <div className="flex items-center gap-2">
                    {n.expiresAt && (
                      <span className="text-amber-400/60" title={`Auto-deletes ${formatDate(n.expiresAt)}`}>
                        <i className="fas fa-clock mr-0.5"></i>{formatDate(n.expiresAt)}
                      </span>
                    )}
                    <span>by {n.publishedByName || n.publishedBy}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(n => {
            const meta = CATEGORY_META[n.category];
            return (
              <div key={n.id} className={`rounded-xl border bg-dark-bg2 transition-all hover:border-qsis/30 ${n.pinned ? 'border-qsis/40' : 'border-dark-border'}`}>
              <div className="flex items-center gap-3 px-4 py-3">
                {n.attachmentUrl && ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes((n.attachmentName || n.attachmentUrl).split('.').pop()?.toLowerCase() || '') ? (
                  <Link href={`/notices/${n.id}`} className="shrink-0">
                    <img src={noticeAttachmentUrl(n.attachmentUrl)} alt="" className="w-10 h-10 rounded-lg object-cover border border-dark-border" loading="lazy" />
                  </Link>
                ) : (
                  <span className={`w-8 h-8 rounded-lg ${meta.bg} flex items-center justify-center shrink-0`}>
                    <i className={`${meta.icon} ${meta.color} text-sm`}></i>
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Link href={`/notices/${n.id}`} className="block">
                      <h3 className="text-[0.82rem] font-semibold text-dark-text truncate hover:text-qsis transition">{n.title}</h3>
                    </Link>
                    {n.pinned && <i className="fas fa-thumbtack text-qsis text-[0.6rem]"></i>}
                  </div>
                  <div className="flex items-center gap-3 text-[0.65rem] text-dark-text3 mt-0.5">
                    <span>{formatDate(n.date)}</span>
                    <span>{n.publishedByName || n.publishedBy}</span>
                    {n.link && <a href={n.link} target="_blank" rel="noopener noreferrer" className="text-qsis hover:underline"><i className="fas fa-link mr-0.5"></i>Link</a>}
                    {n.attachmentUrl && (() => {
                      const ext = (n.attachmentName || n.attachmentUrl).split('.').pop()?.toLowerCase() || '';
                      const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
                      return (
                        <Link href={`/notices/${n.id}`} className="hover:underline">
                          {isImage ? (
                            <span className="text-qsis"><i className="fas fa-image mr-0.5"></i>Image</span>
                          ) : ext === 'pdf' ? (
                            <span className="text-red-400"><i className="fas fa-file-pdf mr-0.5"></i>PDF</span>
                          ) : (
                            <span className="text-qsis"><i className="fas fa-paperclip mr-0.5"></i>Attachment</span>
                          )}
                        </Link>
                      );
                    })()}
                  </div>
                </div>
                {isPrivileged && (
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => openEdit(n)} className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis cursor-pointer border-none"><i className="fas fa-edit text-[0.65rem]"></i></button>
                    <button onClick={() => handleDelete(n.id)} className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-red-400 cursor-pointer border-none"><i className="fas fa-trash text-[0.65rem]"></i></button>
                  </div>
                )}
              </div>
              {n.attachmentUrl && (() => {
                const ext = (n.attachmentName || n.attachmentUrl).split('.').pop()?.toLowerCase() || '';
                const isPdf = ext === 'pdf';
                return isPdf ? (
                  <Link href={`/notices/${n.id}`} className="flex items-center gap-2 px-4 py-2 border-t border-dark-border bg-red-500/5 hover:bg-red-500/10 transition">
                    <i className="fas fa-file-pdf text-red-400"></i>
                    <span className="text-[0.72rem] text-dark-text truncate">{n.attachmentName || 'PDF'}</span>
                    <i className="fas fa-eye text-dark-text3 text-[0.6rem] ml-auto"></i>
                  </Link>
                ) : null;
              })()}
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4" onClick={closeForm}>
          <div className="w-full max-w-lg rounded-2xl border border-dark-border bg-dark-bg2 p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-dark-text">{editing ? 'Edit Notice' : 'New Notice'}</h2>
              <button onClick={closeForm} className="w-8 h-8 rounded-full bg-dark-bg3 flex items-center justify-center text-dark-text2 border-none cursor-pointer"><i className="fas fa-times text-sm"></i></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[0.75rem] font-medium text-dark-text2 mb-1">Main Category</label>
                <div className="flex gap-2">
                  {MAIN_CATEGORIES.map(m => {
                    const mm = MAIN_CATEGORY_META[m.key];
                    return (
                      <button key={m.key} type="button" onClick={() => setForm(f => ({ ...f, mainCategory: m.key, category: SUBCATEGORIES_FOR_MAIN[m.key][0] }))}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[0.78rem] font-medium border cursor-pointer transition ${form.mainCategory === m.key ? 'bg-qsis/15 border-qsis/30 text-qsis' : 'bg-dark-bg3 border-dark-border text-dark-text2'}`}>
                        <i className={m.icon}></i>{m.label}
                      </button>
                    );
                  })}
                </div>
                {form.mainCategory && SUBCATEGORIES_FOR_MAIN[form.mainCategory].length > 0 && (
                  <>
                    <label className="block text-[0.75rem] font-medium text-dark-text2 mt-2 mb-1">Type</label>
                    <div className="flex gap-2 flex-wrap">
                      {SUBCATEGORIES_FOR_MAIN[form.mainCategory].map(key => {
                        const m = CATEGORY_META[key];
                        const active = form.category === key;
                        return (
                          <button key={key} type="button" onClick={() => setForm(f => ({ ...f, category: key }))}
                            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[0.78rem] font-medium border cursor-pointer transition ${active ? 'text-qsis border-qsis/30 bg-qsis/10' : 'bg-dark-bg3 border-dark-border text-dark-text2'}`}>
                            <span className={`w-4 h-4 rounded-md border flex items-center justify-center ${active ? 'bg-qsis border-qsis' : 'border-dark-text3'}`}>
                              {active && <i className="fas fa-check text-white text-[0.5rem]"></i>}
                            </span>
                            <i className={`${m.icon} mx-0.5`}></i>{m.label}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
              <div>
                <label className="block text-[0.75rem] font-medium text-dark-text2 mb-1">Title *</label>
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg3 border border-dark-border text-[0.85rem] text-dark-text focus:border-qsis outline-none" placeholder="Notice title" />
              </div>
              <div>
                <label className="block text-[0.75rem] font-medium text-dark-text2 mb-1">Description</label>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={4}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg3 border border-dark-border text-[0.85rem] text-dark-text focus:border-qsis outline-none resize-none" placeholder="Notice details (optional)" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[0.75rem] font-medium text-dark-text2 mb-1">Date</label>
                  <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-dark-bg3 border border-dark-border text-[0.85rem] text-dark-text focus:border-qsis outline-none" />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-dark-bg3 border border-dark-border cursor-pointer hover:border-qsis/40 transition">
                    <input type="checkbox" checked={form.pinned} onChange={e => setForm(f => ({ ...f, pinned: e.target.checked }))} className="accent-qsis" />
                    <i className="fas fa-thumbtack text-qsis text-[0.75rem]"></i>
                    <span className="text-[0.78rem] text-dark-text2">Pin to top</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-[0.75rem] font-medium text-dark-text2 mb-1">Auto-delete after</label>
                <select value={form.ttlDays === null ? 'never' : String(form.ttlDays)}
                  onChange={e => setForm(f => ({ ...f, ttlDays: e.target.value === 'never' ? null : Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg3 border border-dark-border text-[0.85rem] text-dark-text focus:border-qsis outline-none">
                  <option value="30">30 days</option>
                  <option value="90">3 months</option>
                  <option value="183">6 months (default)</option>
                  <option value="365">1 year</option>
                  <option value="never">Never delete</option>
                </select>
              </div>
              <div>
                <label className="block text-[0.75rem] font-medium text-dark-text2 mb-1">Link (optional)</label>
                <input value={(form as any).link || ''} onChange={e => setForm(f => ({ ...f, link: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-dark-bg3 border border-dark-border text-[0.85rem] text-dark-text focus:border-qsis outline-none" placeholder="https://..." />
              </div>
              <div>
                <label className="block text-[0.75rem] font-medium text-dark-text2 mb-1">Attachment (optional)</label>
                <div
                  ref={dropRef}
                  onDragOver={e => { e.preventDefault(); e.stopPropagation(); setDragOver(true); }}
                  onDragLeave={e => { e.preventDefault(); setDragOver(false); }}
                  onDrop={e => {
                    e.preventDefault(); e.stopPropagation(); setDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleAttachmentSelect(file);
                  }}
                  className={`rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-all ${dragOver ? 'border-qsis bg-qsis/10' : 'border-dark-border hover:border-qsis/40 bg-dark-bg3'}`}
                  onClick={() => dropRef.current?.querySelector('input')?.click()}
                >
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={handleFileUpload} className="hidden" />
                  <i className={`fas ${dragOver ? 'fa-cloud-upload-alt text-qsis' : 'fa-paperclip text-dark-text3'} text-lg mb-1 block`}></i>
                  <p className="text-[0.75rem] text-dark-text2 font-medium">{dragOver ? 'Drop file here' : 'Click, drag & drop, or paste (Ctrl+V)'}</p>
                  <p className="text-[0.65rem] text-dark-text3 mt-0.5">PDF, Image, or Document</p>
                </div>
                {saving && pendingAttachmentRef.current && <p className="text-[0.72rem] text-dark-text3 mt-1"><i className="fas fa-spinner fa-spin mr-1"></i>Uploading attachment...</p>}
                {(attachmentPreview || (form as any).attachmentUrl) && (() => {
                  const name = (form as any).attachmentName || '';
                  const rawAttachment = (form as any).attachmentUrl || '';
                  const src = attachmentPreview || (rawAttachment ? noticeAttachmentUrl(rawAttachment) : '');
                  const ext = name.split('.').pop()?.toLowerCase() || src.split('.').pop()?.toLowerCase() || '';
                  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
                  const isLocal = !!pendingAttachmentRef.current;
                  return (
                    <div className="mt-2 flex items-center gap-2 p-2 rounded-lg bg-dark-bg2 border border-dark-border">
                      {isImage ? (
                        <div className="relative">
                          <img src={src} alt="" className="w-12 h-12 rounded-lg object-cover border border-dark-border" />
                          {isLocal && <span className="absolute -bottom-1 left-0 right-0 text-center text-[0.45rem] text-dark-text3 bg-dark-bg2/80 rounded">local</span>}
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-amber-500/15 flex items-center justify-center">
                          <i className="fas fa-file text-amber-400"></i>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className={`text-[0.72rem] font-medium truncate ${isLocal ? 'text-yellow-400' : 'text-green-400'}`}>
                          <i className={`fas ${isLocal ? 'fa-clock' : 'fa-check'} mr-1`}></i>{name}
                        </p>
                        {isLocal && <p className="text-[0.6rem] text-dark-text3">No upload until you save</p>}
                      </div>
                      <button type="button" onClick={removeAttachment}
                        className="w-6 h-6 rounded-full bg-dark-bg3 flex items-center justify-center text-dark-text3 hover:text-red-400 cursor-pointer border-none">
                        <i className="fas fa-times text-[0.55rem]"></i>
                      </button>
                    </div>
                  );
                })()}
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={handleSave} disabled={saving || !form.title.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-qsis text-white text-[0.85rem] font-semibold hover:brightness-110 transition cursor-pointer disabled:opacity-50">
                  {saving ? <><i className="fas fa-spinner fa-spin mr-1"></i>Saving...</> : editing ? 'Update Notice' : 'Continue to Publish'}
                </button>
                <button onClick={closeForm} className="px-5 py-2.5 rounded-xl bg-dark-bg3 border border-dark-border text-dark-text2 text-[0.85rem] hover:text-dark-text cursor-pointer">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Publish Modal */}
      {showPublishModal && (
        <NoticePublishModal
          onPublish={handlePublishConfirm}
          onClose={() => { setShowPublishModal(false); setPendingNotice(null); }}
        />
      )}

      {confirmDialog}
    </div>
  );
}
