'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Props {
  infoUrl: string;   // GET ?public=1 → { name, formEnabled, events[{id,title}] }
  submitUrl: string; // POST form-fillup
  backHref: string;
}

const inputCls = 'w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis transition';
const labelCls = 'text-[0.68rem] text-dark-text2 mb-1 block font-semibold';

export default function CertFormPage({ infoUrl, submitUrl, backHref }: Props) {
  const [loading, setLoading] = useState(true);
  const [entityName, setEntityName] = useState('');
  const [formEnabled, setFormEnabled] = useState(false);
  const [events, setEvents] = useState<{ id: string; title: string }[]>([]);
  const [form, setForm] = useState({ memberName: '', universityId: '', department: '', session: '', post: '', servicePeriod: '', email: '', eventId: '' });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(infoUrl)
      .then(r => r.json())
      .then(d => {
        setEntityName(d.name || '');
        setFormEnabled(!!d.formEnabled);
        setEvents(Array.isArray(d.events) ? d.events : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [infoUrl]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(submitUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDone(true);
      } else {
        setError(data.error || 'Submission failed');
      }
    } catch {
      setError('Network error — please try again');
    }
    setSubmitting(false);
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  if (loading) return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-full max-w-md space-y-3 animate-pulse" aria-busy="true">
        <div className="h-24 rounded-2xl bg-dark-bg3" />
        <div className="h-16 rounded-2xl bg-dark-bg3" />
        <div className="h-16 rounded-2xl bg-dark-bg3" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-xl mx-auto">
        <Link href={backHref} className="text-qsis text-xs hover:underline no-underline"><i className="fas fa-arrow-left mr-1"></i>Back</Link>
        <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-6 mt-4">
          <h1 className="text-lg font-bold text-dark-text flex items-center gap-2">
            <i className="fas fa-id-card text-qsis"></i>Certificate Form
          </h1>
          <p className="text-xs text-dark-text2 mt-1">
            {entityName ? <>Request a certificate from <span className="font-semibold text-dark-text">{entityName}</span>. </> : null}
            Fill in your details — the organizer reviews submissions and issued certificates appear in their certificate list.
          </p>

          {!formEnabled ? (
            <div className="mt-6 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-4 text-center">
              <i className="fas fa-lock text-yellow-400 text-xl mb-2 block"></i>
              <p className="text-sm text-dark-text font-semibold">This form is currently closed</p>
              <p className="text-xs text-dark-text2 mt-1">The admins/moderators have disabled new certificate submissions right now. Please check back later.</p>
            </div>
          ) : done ? (
            <div className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
              <i className="fas fa-check-circle text-emerald-400 text-2xl mb-2 block"></i>
              <p className="text-sm text-dark-text font-semibold">Request submitted successfully</p>
              <p className="text-xs text-dark-text2 mt-1">Thank you, {form.memberName}. Once an admin/moderator accepts your request, your certificate will be issued{form.email ? ` and can be sent to ${form.email}` : ''}.</p>
              <button onClick={() => { setDone(false); setForm({ memberName: '', universityId: '', department: '', session: '', post: '', servicePeriod: '', email: '', eventId: '' }); }}
                className="mt-4 px-4 py-2 rounded-lg bg-qsis text-white text-sm font-semibold hover:opacity-90 transition cursor-pointer border-none">
                Submit another
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {events.length > 0 && (
                <div>
                  <label className={labelCls}>Event</label>
                  <select value={form.eventId} onChange={set('eventId')} className={inputCls}>
                    <option value="">General / no specific event</option>
                    {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className={labelCls}>Full Name *</label>
                <input required value={form.memberName} onChange={set('memberName')} className={inputCls} placeholder="Md. Abdul Karim" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>University ID *</label>
                  <input required value={form.universityId} onChange={set('universityId')} className={inputCls} placeholder="Q233099" />
                </div>
                <div>
                  <label className={labelCls}>Department *</label>
                  <input required value={form.department} onChange={set('department')} className={inputCls} placeholder="CSE" />
                </div>
                <div>
                  <label className={labelCls}>Post / Role</label>
                  <input value={form.post} onChange={set('post')} className={inputCls} placeholder="Participant" />
                </div>
                <div>
                  <label className={labelCls}>Session</label>
                  <input value={form.session} onChange={set('session')} className={inputCls} placeholder="2022-23" />
                </div>
                <div>
                  <label className={labelCls}>Service Period</label>
                  <input value={form.servicePeriod} onChange={set('servicePeriod')} className={inputCls} placeholder="2024-2025" />
                </div>
                <div>
                  <label className={labelCls}>Email (optional)</label>
                  <input type="email" value={form.email} onChange={set('email')} className={inputCls} placeholder="you@example.com" />
                </div>
              </div>
              {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{error}</p>}
              <button type="submit" disabled={submitting}
                className="w-full px-6 py-3 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
                {submitting ? <><i className="fas fa-spinner fa-spin mr-1"></i>Submitting…</> : <><i className="fas fa-paper-plane mr-1"></i>Submit Certificate Request</>}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
