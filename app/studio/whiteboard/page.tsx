'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { deleteDraft, listDraftMeta, newDraftId, saveDraft, type WhiteboardMeta } from '@/lib/whiteboard-store';

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export default function WhiteboardsPage() {
  const router = useRouter();
  const [drafts, setDrafts] = useState<WhiteboardMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setDrafts(await listDraftMeta());
    } catch {
      setDrafts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const newBoard = async () => {
    if (creating) return;
    setCreating(true);
    const id = newDraftId();
    const url = `/studio/whiteboard/${id}`;
    // Start downloading the editor chunk immediately (in parallel with the
    // IndexedDB save) so navigation doesn't feel stuck on slow devices.
    router.prefetch(url);
    try {
      await saveDraft(id, 'Untitled', '');
      router.push(url);
    } catch {
      setCreating(false);
    }
  };

  const remove = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm('Delete this whiteboard? This cannot be undone.')) return;
    setDeletingId(id);
    setDrafts(prev => prev.filter(d => d.id !== id)); // optimistic
    try {
      await deleteDraft(id);
    } catch {
      refresh();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-[60vh]">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <Link href="/studio" className="inline-flex items-center gap-1.5 text-[0.72rem] font-medium text-dark-text2 hover:text-qsis transition mb-2 no-underline">
            <i className="fas fa-arrow-left"></i> Studio
          </Link>
          <h1 className="text-xl font-bold text-dark-text flex items-center">
            <i className="fas fa-draw-polygon text-qsis mr-2"></i>Whiteboard
          </h1>
          <p className="text-[0.78rem] text-dark-text2 mt-1 max-w-xl">
            Your boards live on this device. Start a new blank board, or reopen a draft and keep drawing.
          </p>
        </div>
        <button
          onClick={newBoard}
          disabled={creating}
          className="pdf-btn !w-auto px-4 !h-9 !text-[0.8rem]"
          style={{ background: '#7c3aed', color: 'white', border: '1px solid #8b5cf6', borderRadius: '8px' }}
        >
          {creating ? <><i className="fas fa-spinner fa-spin mr-1.5"></i>Creating board…</> : <><i className="fas fa-plus mr-1.5"></i>New blank board</>}
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
          {[0, 1, 2].map(i => (
            <div key={i} className="rounded-2xl border border-dark-border bg-dark-bg2 p-5 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-dark-bg3 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded bg-dark-bg3" />
                  <div className="h-3 w-1/3 rounded bg-dark-bg3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : drafts.length === 0 ? (
        <div className="min-h-[40vh] flex flex-col items-center justify-center text-center text-dark-text2 rounded-2xl border border-dashed border-dark-border">
          <i className="fas fa-chalkboard text-3xl text-dark-text3 mb-3"></i>
          <p className="text-sm font-semibold text-dark-text">No boards yet</p>
          <p className="text-[0.72rem] mt-1 mb-4">Create a blank board to start drawing.</p>
          <button
            onClick={newBoard}
            disabled={creating}
            className="pdf-btn !w-auto px-4 !text-[0.8rem]"
            style={{ background: '#7c3aed', color: 'white', border: '1px solid #8b5cf6', borderRadius: '8px' }}
          >
            {creating ? <><i className="fas fa-spinner fa-spin mr-1.5"></i>Creating board…</> : <><i className="fas fa-plus mr-1.5"></i>New blank board</>}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {drafts.map((d) => (
            <Link
              key={d.id}
              href={`/studio/whiteboard/${d.id}`}
              onClick={() => setOpeningId(d.id)}
              onMouseEnter={() => router.prefetch(`/studio/whiteboard/${d.id}`)}
              onFocus={() => router.prefetch(`/studio/whiteboard/${d.id}`)}
              className="group rounded-2xl border border-dark-border bg-dark-bg2 p-5 hover:border-qsis/50 hover:bg-dark-bg3 transition-all no-underline block"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center flex-shrink-0">
                  {openingId === d.id
                    ? <i className="fas fa-spinner fa-spin"></i>
                    : <i className="fas fa-draw-polygon"></i>}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[0.88rem] font-bold text-dark-text truncate">
                    {d.title || 'Untitled'}
                  </h3>
                  <p className="text-[0.7rem] text-dark-text2 mt-0.5">{timeAgo(d.updatedAt)}</p>
                </div>
                <button
                  onClick={(e) => remove(e, d.id)}
                  disabled={deletingId === d.id}
                  className="text-dark-text3 hover:text-red-400 transition-colors p-1 opacity-0 group-hover:opacity-100"
                  title="Delete board"
                >
                  {deletingId === d.id ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-trash-alt"></i>}
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
