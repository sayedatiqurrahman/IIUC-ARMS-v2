'use client';

import { useCallback, useEffect, useState } from 'react';
import CertFormBuilder from '@/components/certificates/CertFormBuilder';

// Club admin/moderator panel for the public certificate form-fillup system.
// Submissions stay pending until accepted here; accepting issues a real
// ClubCertificate which then appears in the club's Issued list.

export default function CertFormRequestsPanel({ slug }: { slug: string }) {
  const [formEnabled, setFormEnabled] = useState(false);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/clubs/${slug}/certificates/requests`);
      if (res.ok) {
        const d = await res.json();
        setFormEnabled(!!d.formEnabled);
        setRequests(Array.isArray(d.requests) ? d.requests : []);
      }
    } catch {}
    setLoading(false);
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  async function toggleForm() {
    const next = !formEnabled;
    setFormEnabled(next);
    try {
      await fetch(`/api/clubs/${slug}/certificates/requests`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formEnabled: next }),
      });
    } catch { setFormEnabled(!next); }
  }

  async function review(r: any, action: 'approve' | 'reject') {
    setBusyId(r.id);
    try {
      const res = await fetch(`/api/clubs/${slug}/certificates/requests`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: r.id, action }),
      });
      const d = await res.json();
      if (d.success) setRequests(prev => prev.map(x => x.id === r.id ? d.request : x));
      else alert(d.error || 'Failed to review request');
    } catch { alert('Network error'); }
    setBusyId('');
  }

  function downloadCsv() {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = 'status,memberName,universityId,department,session,post,eventName,servicePeriod,email,certificateId,createdAt';
    const lines = requests.map(r => [r.status, r.memberName, r.universityId, r.department, r.session, r.post, r.eventName, r.servicePeriod, r.email, r.certificateId, r.createdAt].map(esc).join(','));
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `certificate-requests-${slug}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const pending = requests.filter(r => r.status === 'pending').length;
  const publicPath = `/clubs/${slug}/certificates/request`;

  return (
    <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-4 mb-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-[220px] flex-1">
          <p className="text-sm font-semibold text-dark-text"><i className="fas fa-rectangle-list text-qsis mr-1"></i>Certificate Form Submissions</p>
          <p className="text-xs text-dark-text2 mt-1">
            Submissions from your event forms (built below) wait here as pending — accept to issue the certificate (it lands in the Issued list), reject to decline.
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {requests.length > 0 && (
              <button onClick={downloadCsv}
                className="px-3 py-1.5 rounded-lg border border-dark-border text-dark-text2 text-xs font-semibold hover:text-qsis hover:border-qsis/40 transition cursor-pointer bg-dark-bg2">
                <i className="fas fa-file-csv mr-1"></i>Download CSV
              </button>
            )}
            <span className="text-[0.7rem] text-dark-text2">{pending} pending · {requests.length} total submissions</span>
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-dark-text2 mt-4"><i className="fas fa-spinner fa-spin mr-1"></i>Loading requests…</p>
      ) : requests.length > 0 && (
        <div className="space-y-2 mt-3">
          {requests.map((r: any) => (
            <div key={r.id} className="bg-dark-bg border border-dark-border rounded-xl p-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-dark-text">{r.memberName} <span className="text-dark-text2 font-normal">· {r.universityId}</span></p>
                  <p className="text-[0.7rem] text-dark-text2 mt-0.5">
                    {r.department}{r.session ? ` · ${r.session}` : ''}{r.post ? ` · ${r.post}` : ''}
                    {r.eventName ? ` · Event: ${r.eventName}` : ''}{r.email ? ` · ${r.email}` : ''}
                  </p>
                  <p className="text-[0.65rem] text-dark-text3 mt-1">
                    {new Date(r.createdAt).toLocaleString()}{r.score != null && (<> · <span className={`font-bold ${r.passed === false ? 'text-red-400' : 'text-emerald-400'}`}>Score: {r.score}%{r.passed === true ? ' (Passed)' : r.passed === false ? ' (Not passed)' : ''}</span></>)}
                    {r.status === 'issued' && r.certificateId ? <> · Issued as <span className="font-mono text-qsis">{r.certificateId}</span></> : null}
                  </p>
                  {r.values && (() => {
                    let vals: Record<string, unknown> = {};
                    try { vals = JSON.parse(r.values); } catch {}
                    const entries = Object.entries(vals).filter(([, v]) => v !== '' && v !== false);
                    return entries.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {entries.map(([k, v]) => (
                          <span key={k} className="text-[0.65rem] px-2 py-1 rounded-full bg-dark-bg2 border border-dark-border text-dark-text2">
                            <span className="font-semibold text-dark-text">{k}:</span> {String(v)}
                          </span>
                        ))}
                      </div>
                    ) : null;
                  })()}
                </div>
                <span className={`text-[0.65rem] font-bold px-2 py-1 rounded-full shrink-0 ${r.status === 'pending' ? 'bg-yellow-500/15 text-yellow-400' : r.status === 'issued' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                  {String(r.status).toUpperCase()}
                </span>
              </div>
              {r.status === 'pending' && (
                <div className="flex gap-2 mt-2">
                  <button onClick={() => review(r, 'approve')} disabled={busyId === r.id}
                    className="px-3 py-1.5 bg-qsis text-white rounded-lg text-xs font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
                    {busyId === r.id ? <><i className="fas fa-spinner fa-spin mr-1"></i>…</> : <><i className="fas fa-check mr-1"></i>Accept &amp; Issue</>}
                  </button>
                  <button onClick={() => review(r, 'reject')} disabled={busyId === r.id}
                    className="px-3 py-1.5 rounded-lg border border-red-500/40 text-red-400 text-xs font-semibold hover:bg-red-500/10 transition disabled:opacity-50 cursor-pointer bg-transparent">
                    <i className="fas fa-times mr-1"></i>Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-4">
        <CertFormBuilder kind="club" clubSlug={slug} />
      </div>
    </div>
  );
}
