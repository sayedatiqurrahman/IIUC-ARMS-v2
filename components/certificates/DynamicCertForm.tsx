'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { CertFormField } from '@/lib/cert-form';
import { FACULTIES } from '@/lib/departments';

interface Props {
  slug: string;
}

const inputCls = 'w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis transition';
const labelCls = 'text-[0.68rem] text-dark-text2 mb-1 block font-semibold';

// Flat searchable list of system departments: { value: shortName, label: "CSE — Computer Science and Engineering (FSE)" }
const DEPT_OPTIONS = FACULTIES.flatMap(f => f.departments.map(d => ({
  value: d.shortName,
  label: `${d.shortName} — ${d.name} (${f.shortName})`,
  search: `${d.shortName} ${d.name} ${f.shortName} ${f.name}`.toLowerCase(),
})));

function DepartmentField({ value, onChange, placeholder, required }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(value); }, [value]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DEPT_OPTIONS.slice(0, 8);
    return DEPT_OPTIONS.filter(o => o.search.includes(q)).slice(0, 8);
  }, [query]);

  return (
    <div ref={boxRef} className="relative">
      <input
        value={query}
        required={required}
        onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        className={inputCls}
        placeholder={placeholder || 'Search department, e.g. CSE, Pharmacy…'}
        autoComplete="off"
      />
      {open && matches.length > 0 && (
        <div className="absolute z-20 mt-1 w-full max-h-56 overflow-y-auto rounded-lg border border-dark-border bg-dark-bg2 shadow-xl">
          {matches.map(o => (
            <button key={o.value} type="button"
              onClick={() => { onChange(o.value); setQuery(o.value); setOpen(false); }}
              className="w-full text-left px-3 py-2 text-sm text-dark-text hover:bg-qsis/10 transition cursor-pointer border-none bg-transparent">
              <span className="font-bold text-qsis">{o.value}</span>
              <span className="text-dark-text2"> — {o.label.split(' — ')[1]}</span>
            </button>
          ))}
        </div>
      )}
      {value && DEPT_OPTIONS.some(o => o.value === value) && (
        <p className="text-[0.62rem] text-dark-text3 mt-1">{DEPT_OPTIONS.find(o => o.value === value)?.label}</p>
      )}
    </div>
  );
}

export default function DynamicCertForm({ slug }: Props) {
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState<{ title: string; description?: string | null; enabled: boolean; eventName?: string | null; fields: CertFormField[] } | null>(null);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/certificates/forms/${slug}`)
      .then(async r => {
        if (!r.ok) { setNotFound(true); return null; }
        return r.json();
      })
      .then(d => { if (d) setForm(d); })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  function setVal(key: string, v: string | boolean) {
    setValues(prev => ({ ...prev, [key]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/certificates/forms/${slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      });
      const data = await res.json();
      if (res.ok && data.success) setDone(true);
      else setError(data.error || 'Submission failed');
    } catch {
      setError('Network error — please try again');
    }
    setSubmitting(false);
  }

  if (loading) return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <i className="fas fa-spinner fa-spin text-qsis text-2xl"></i>
    </div>
  );

  if (notFound || !form) return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <i className="fas fa-exclamation-triangle text-yellow-400 text-4xl mb-4"></i>
      <h2 className="text-lg font-bold text-dark-text mb-2">Form not found</h2>
      <p className="text-sm text-dark-text2 max-w-md">This certificate form link is invalid or the form was removed by its organizer.</p>
      <Link href="/studio/certificates" className="text-qsis text-sm hover:underline no-underline mt-3"><i className="fas fa-arrow-left mr-1"></i>Certificate Studio</Link>
    </div>
  );

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-xl mx-auto">
        <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-6">
          <h1 className="text-lg font-bold text-dark-text flex items-center gap-2">
            <i className="fas fa-wpforms text-qsis"></i>{form.title}
          </h1>
          {form.description && <p className="text-xs text-dark-text2 mt-1.5 whitespace-pre-wrap">{form.description}</p>}
          {form.eventName && (
            <p className="mt-2"><span className="text-[0.65rem] font-bold px-2 py-1 rounded-full bg-qsis/15 text-qsis"><i className="fas fa-calendar-check mr-1"></i>{form.eventName}</span></p>
          )}

          {!form.enabled ? (
            <div className="mt-6 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-4 text-center">
              <i className="fas fa-lock text-yellow-400 text-xl mb-2 block"></i>
              <p className="text-sm text-dark-text font-semibold">This form is currently closed</p>
              <p className="text-xs text-dark-text2 mt-1">The organizer has disabled this form. Please check back later.</p>
            </div>
          ) : done ? (
            <div className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
              <i className="fas fa-check-circle text-emerald-400 text-2xl mb-2 block"></i>
              <p className="text-sm text-dark-text font-semibold">Request submitted successfully</p>
              <p className="text-xs text-dark-text2 mt-1">Thank you! The organizer will review your submission — once accepted, your certificate will be issued.</p>
              <button onClick={() => { setDone(false); setValues({}); }}
                className="mt-4 px-4 py-2 rounded-lg bg-qsis text-white text-sm font-semibold hover:opacity-90 transition cursor-pointer border-none">
                Submit another response
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {form.fields.map(f => (
                <div key={f.key}>
                  <label className={labelCls}>{f.label}{f.required && <span className="text-red-400"> *</span>}</label>
                  {f.type === 'department' ? (
                    <DepartmentField value={typeof values[f.key] === 'string' ? values[f.key] as string : ''} onChange={v => setVal(f.key, v)} placeholder={f.placeholder} required={f.required} />
                  ) : f.type === 'textarea' ? (
                    <textarea rows={4} value={String(values[f.key] || '')} required={f.required} placeholder={f.placeholder}
                      onChange={e => setVal(f.key, e.target.value)} className={inputCls + ' resize-y'} />
                  ) : f.type === 'select' ? (
                    <select value={String(values[f.key] || '')} required={f.required} onChange={e => setVal(f.key, e.target.value)} className={inputCls}>
                      <option value="">Select…</option>
                      {(f.options || []).map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : f.type === 'checkbox' ? (
                    <label className="flex items-center gap-2 text-sm text-dark-text cursor-pointer">
                      <input type="checkbox" checked={values[f.key] === true} required={f.required}
                        onChange={e => setVal(f.key, e.target.checked)} className="accent-qsis w-4 h-4" />
                      <span>{f.placeholder || 'Yes'}</span>
                    </label>
                  ) : (
                    <input type={f.type === 'number' ? 'number' : f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : f.type === 'date' ? 'date' : 'text'}
                      value={String(values[f.key] || '')} required={f.required} placeholder={f.placeholder}
                      onChange={e => setVal(f.key, e.target.value)} className={inputCls} />
                  )}
                </div>
              ))}
              {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{error}</p>}
              <button type="submit" disabled={submitting}
                className="w-full px-6 py-3 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
                {submitting ? <><i className="fas fa-spinner fa-spin mr-1"></i>Submitting…</> : <><i className="fas fa-paper-plane mr-1"></i>Submit Certificate Request</>}
              </button>
              <p className="text-[0.62rem] text-dark-text3 text-center">Submissions are reviewed by the organizer before a certificate is issued.</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
