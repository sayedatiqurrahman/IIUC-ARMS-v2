'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
const LoginModal = dynamic(() => import('@/components/LoginModal'), { ssr: false });
import type { CertFormField } from '@/lib/cert-form';
import { certFormTheme, fieldLabel } from '@/lib/cert-form';
import { FACULTIES } from '@/lib/departments';

interface Props {
  slug: string;
}

const DEPT_OPTIONS = FACULTIES.flatMap(f => f.departments.map(d => ({
  value: d.shortName,
  label: `${d.shortName} — ${d.name} (${f.shortName})`,
  search: `${d.shortName} ${d.name} ${f.shortName} ${f.name}`.toLowerCase(),
})));

const T = {
  en: {
    requiredNote: '* Required',
    submitDefault: 'Submit',
    reviewed: 'Submissions are reviewed by the organizer before a certificate is issued.',
    autoIssuedNote: 'Your certificate is generated and issued automatically below.',
    closedDisabled: 'This form is currently closed.',
    closedMax: 'This form is closed — the maximum number of responses has been reached.',
    closedTime: 'This form is closed — the response deadline has passed.',
    submittedTitle: 'Response recorded',
    submittedBody: 'Thank you! The organizer will review your submission — once accepted, your certificate will be issued.',
    issuedTitle: 'Certificate issued',
    issuedBody: 'Congratulations! Your certificate has been generated and issued. You can view and download it now.',
    viewCert: 'View / Download Certificate',
    score: 'Your score',
    passed: 'Passed',
    failed: 'Not passed',
    correct: 'correct',
    another: 'Submit another response',
    publishedBy: 'Published by',
    select: 'Choose',
    searchDept: 'Search department, e.g. CSE, Pharmacy…',
    notFound: 'Form not found',
    notFoundBody: 'This certificate form link is invalid or the form was removed by its organizer.',
  },
  bn: {
    requiredNote: '* আবশ্যক',
    submitDefault: 'জমা দিন',
    reviewed: 'জমা দেওয়ার পর আয়োজক পর্যালোচনা করবেন; অনুমোদিত হলেই সার্টিফিকেট ইস্যু করা হবে।',
    autoIssuedNote: 'আপনার সার্টিফিকেট স্বয়ংক্রিয়ভাবে তৈরি ও ইস্যু করা হয়েছে।',
    closedDisabled: 'এই ফর্মটি বর্তমানে বন্ধ আছে।',
    closedMax: 'এই ফর্মটি বন্ধ — সর্বোচ্চ সংখ্যক উত্তর পাওয়া গেছে।',
    closedTime: 'এই ফর্মটি বন্ধ — উত্তরের সময়সীমা শেষ হয়েছে।',
    submittedTitle: 'উত্তর সংরক্ষিত হয়েছে',
    submittedBody: 'ধন্যবাদ! আয়োজক আপনার জমা পর্যালোচনা করবেন — অনুমোদিত হলে আপনার সার্টিফিকেট ইস্যু করা হবে।',
    issuedTitle: 'সার্টিফিকেট ইস্যু হয়েছে',
    issuedBody: 'অভিনন্দন! আপনার সার্টিফিকেট তৈরি ও ইস্যু করা হয়েছে। এখনই দেখুন ও ডাউনলোড করুন।',
    viewCert: 'সার্টিফিকেট দেখুন / ডাউনলোড',
    score: 'আপনার স্কোর',
    passed: 'পাশ করেছেন',
    failed: 'পাশ করেননি',
    correct: 'সঠিক',
    another: 'আরেকটি উত্তর দিন',
    publishedBy: 'প্রকাশক',
    select: 'নির্বাচন করুন',
    searchDept: 'বিভাগ খুঁজুন, যেমন CSE, Pharmacy…',
    notFound: 'ফর্ম পাওয়া যায়নি',
    notFoundBody: 'এই ফর্মের লিংকটি সঠিক নয় অথবা ফর্মটি আয়োজক সরিয়ে ফেলেছেন।',
  },
} as const;

interface Palette {
  page: string; card: string; border: string; text: string; muted: string; inputBorder: string;
}
const LIGHT: Palette = { page: '#f0f2f5', card: '#ffffff', border: '#dadce0', text: '#202124', muted: '#5f6368', inputBorder: '#dadce0' };
const DARK: Palette = { page: '#101312', card: '#1c201e', border: '#333a37', text: '#e8eaed', muted: '#9aa0a6', inputBorder: '#3c4043' };

function DepartmentField({ value, onChange, placeholder, required, accent, dark }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  accent: string;
  dark: boolean;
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

  const P = dark ? DARK : LIGHT;
  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 2px', fontSize: 15, color: P.text, background: 'transparent',
    border: 'none', borderBottom: `1px solid ${P.inputBorder}`, outline: 'none',
  };
  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <input
        value={query}
        required={required}
        onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        style={inputStyle}
        placeholder={placeholder || 'Search department…'}
        autoComplete="off"
      />
      {open && matches.length > 0 && (
        <div style={{ position: 'absolute', zIndex: 20, marginTop: 4, width: '100%', maxHeight: 224, overflowY: 'auto', borderRadius: 8, border: `1px solid ${P.border}`, background: P.card, boxShadow: '0 4px 16px rgba(0,0,0,0.35)' }}>
          {matches.map(o => (
            <button key={o.value} type="button"
              onClick={() => { onChange(o.value); setQuery(o.value); setOpen(false); }}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', fontSize: 14, color: P.text, background: 'transparent', border: 'none', cursor: 'pointer' }}>
              <strong style={{ color: accent }}>{o.value}</strong>
              <span style={{ color: P.muted }}> — {o.label.split(' — ')[1]}</span>
            </button>
          ))}
        </div>
      )}
      {value && DEPT_OPTIONS.some(o => o.value === value) && (
        <p style={{ fontSize: 12, color: P.muted, marginTop: 4 }}>{DEPT_OPTIONS.find(o => o.value === value)?.label}</p>
      )}
    </div>
  );
}

interface PublicForm {
  title: string;
  description?: string | null;
  kind: string;
  formType?: string;
  theme?: string;
  themeColor?: string | null;
  themeMode?: string;
  language?: string;
  submitButtonText?: string | null;
  passPercent?: number | null;
  quizShowResult?: boolean;
  issuanceMode?: string;
  requireLogin?: boolean;
  viewer?: { email: string; name: string | null; image: string | null } | null;
  enabled: boolean;
  closedReason?: 'disabled' | 'max' | 'time' | null;
  eventName?: string | null;
  publisher?: { name: string; logoUrl: string | null };
  fields: CertFormField[];
}

function renderRichText(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*)/g).filter(Boolean);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('__') && part.endsWith('__')) return <u key={i}>{part.slice(2, -2)}</u>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return <span key={i}>{part}</span>;
  });
}

export default function DynamicCertForm({ slug }: Props) {
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState<PublicForm | null>(null);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [lang, setLang] = useState<'en' | 'bn'>('en');
  const [loginOpen, setLoginOpen] = useState(false);
  const [dupWarning, setDupWarning] = useState(false);

  useEffect(() => {
    if (!document.querySelector('link[data-hind-siliguri]')) {
      const link = document.createElement('link');
      link.setAttribute('data-hind-siliguri', 'true');
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Roboto:wght@400;500;700&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    fetch(`/api/certificates/forms/${slug}`)
      .then(async r => {
        if (!r.ok) { setNotFound(true); return null; }
        return r.json();
      })
      .then(d => {
        if (d) {
          setForm(d);
          if (d.language === 'bn') setLang('bn');
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  const baseTheme = certFormTheme(form?.theme);
  const theme = form?.themeColor ? { ...baseTheme, accent: form.themeColor, soft: form.themeColor + '22' } : baseTheme;
  const isDark = form?.themeMode === 'dark' || (!form?.themeMode && form?.theme === 'dark');
  const P = isDark ? DARK : LIGHT;
  const t = T[lang];
  const isQuiz = form?.formType === 'quiz';
  const isAuto = form?.issuanceMode === 'auto';
  const showLangToggle = form?.language === 'both' || !form?.language;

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
      if (res.status === 409 || data.error === 'duplicate') {
        setDupWarning(true);
      } else if (res.status === 401 || data.error === 'login_required') {
        setLoginOpen(true);
        setError(lang === 'bn' ? 'এই ফর্মটি পূরণ করতে লগইন আবশ্যক।' : 'Login required to fill this form.');
      } else if (res.ok && data.success) {
        setResult(data);
        setDone(true);
      } else {
        setError(data.error || 'Submission failed');
      }
    } catch {
      setError('Network error — please try again');
    }
    setSubmitting(false);
  }

  const cardStyle: React.CSSProperties = {
    background: P.card, border: `1px solid ${P.border}`, borderRadius: 8, padding: '22px 24px',
    boxShadow: isDark ? '0 1px 2px rgba(0,0,0,0.4)' : '0 1px 2px rgba(60,64,67,0.08)',
  };
  const labelStyle: React.CSSProperties = { display: 'block', fontSize: 16, color: P.text, marginBottom: 12, fontWeight: 500 };
  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 2px', fontSize: 15, color: P.text, background: 'transparent',
    border: 'none', borderBottom: `1px solid ${P.inputBorder}`, outline: 'none',
  };

  if (loading) return (
    <div style={{ minHeight: '100vh', background: P.page, padding: '28px 16px 64px' }} aria-busy="true">
      <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={cardStyle}>
          <div className="animate-pulse">
            <div style={{ height: 52, width: 52, borderRadius: 10, background: isDark ? '#2b322f' : '#e8eaed', marginBottom: 16 }} />
            <div style={{ height: 26, width: '55%', borderRadius: 6, background: isDark ? '#2b322f' : '#e8eaed', marginBottom: 10 }} />
            <div style={{ height: 14, width: '80%', borderRadius: 6, background: isDark ? '#2b322f' : '#e8eaed', marginBottom: 8 }} />
            <div style={{ height: 14, width: '45%', borderRadius: 6, background: isDark ? '#2b322f' : '#e8eaed' }} />
          </div>
        </div>
        {[0, 1, 2].map(i => (
          <div key={i} style={cardStyle}>
            <div className="animate-pulse">
              <div style={{ height: 16, width: '40%', borderRadius: 6, background: isDark ? '#2b322f' : '#e8eaed', marginBottom: 18 }} />
              <div style={{ height: 22, width: '75%', borderRadius: 6, background: isDark ? '#2b322f' : '#e8eaed' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  if (notFound || !form) return (
    <div style={{ minHeight: '80vh', background: P.page, padding: '48px 16px' }}>
      <div style={{ ...cardStyle, maxWidth: 640, margin: '0 auto', textAlign: 'center' }}>
        <i className="fas fa-exclamation-triangle" style={{ color: '#f9ab00', fontSize: 36, marginBottom: 12, display: 'block' }}></i>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: P.text, margin: '0 0 8px' }}>{t.notFound}</h2>
        <p style={{ fontSize: 14, color: P.muted }}>{t.notFoundBody}</p>
        <Link href="/studio" style={{ color: theme.accent, fontSize: 14, textDecoration: 'none', display: 'inline-block', marginTop: 12 }}>
          <i className="fas fa-arrow-left" style={{ marginRight: 6 }}></i>Studio
        </Link>
      </div>
    </div>
  );

  const closedMsg = !form.enabled
    ? form.closedReason === 'max' ? t.closedMax
      : form.closedReason === 'time' ? t.closedTime
        : t.closedDisabled
    : null;

  const showResult = isQuiz && result?.showResult && typeof result?.score === 'number';
  const autoIssuedId = result?.certificateId || null;

  return (
    <div style={{ minHeight: '100vh', background: P.page, padding: '28px 16px 64px', fontFamily: lang === 'bn' ? "'Hind Siliguri', Roboto, sans-serif" : "Roboto, 'Segoe UI', Arial, sans-serif" }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        {/* Header card (Google-Form style) */}
        <div style={{ ...cardStyle, padding: 0, overflow: 'hidden', marginBottom: 14 }}>
          <div style={{ height: 10, background: theme.accent }}></div>
          <div style={{ padding: '24px 26px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                {form.publisher?.logoUrl && (
                  <img src={form.publisher.logoUrl} alt="" style={{ width: 52, height: 52, objectFit: 'contain', borderRadius: 10, border: `1px solid ${P.border}`, background: '#fff', padding: 4 }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 12, color: P.muted }}>{t.publishedBy}</p>
                  <p style={{ margin: '1px 0 0', fontSize: 16, fontWeight: 700, color: P.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{form.publisher?.name || 'IIUC-ARMS'}</p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {form.viewer ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 12px 4px 4px', borderRadius: 999, border: `1px solid ${P.border}`, background: P.card, fontSize: 12, color: P.text, fontWeight: 600 }}>
                    {form.viewer.image
                      ? <img src={form.viewer.image} alt="" style={{ width: 26, height: 26, borderRadius: '50%', objectFit: 'cover' }} />
                      : <span style={{ width: 26, height: 26, borderRadius: '50%', background: theme.accent, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800 }}>{(form.viewer.name || form.viewer.email || '?').trim().charAt(0).toUpperCase()}</span>}
                    {form.viewer.name || form.viewer.email}
                  </span>
                ) : (
                  <button type="button" onClick={() => setLoginOpen(true)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '6px 14px', borderRadius: 999, border: 'none', background: theme.accent, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    <i className="fas fa-sign-in-alt"></i>{lang === 'bn' ? 'সাইন ইন' : 'Sign In'}
                  </button>
                )}
              {showLangToggle && (
                <div style={{ display: 'flex', border: `1px solid ${P.border}`, borderRadius: 999, overflow: 'hidden' }}>
                  <button type="button" onClick={() => setLang('en')}
                    style={{ padding: '5px 14px', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer', background: lang === 'en' ? theme.accent : P.card, color: lang === 'en' ? '#fff' : theme.accent }}>
                    English
                  </button>
                  <button type="button" onClick={() => setLang('bn')}
                    style={{ padding: '5px 14px', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer', background: lang === 'bn' ? theme.accent : P.card, color: lang === 'bn' ? '#fff' : theme.accent }}>
                    বাংলা
                  </button>
                </div>
              )}
              </div>
            </div>
            <h1 style={{ fontSize: 30, fontWeight: 400, color: P.text, margin: '18px 0 6px', lineHeight: 1.25 }}>{form.title}</h1>
            {form.description && <p style={{ fontSize: 14, color: P.muted, margin: '0 0 6px', whiteSpace: 'pre-wrap' }}>{renderRichText(form.description)}</p>}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              {form.eventName && (
                <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 12px', borderRadius: 999, color: theme.accent, background: theme.soft }}>
                  <i className="fas fa-calendar-check" style={{ marginRight: 5 }}></i>{form.eventName}
                </span>
              )}
              {isQuiz && (
                <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 12px', borderRadius: 999, color: '#6d28d9', background: '#ede9fe' }}>
                  <i className="fas fa-circle-question" style={{ marginRight: 5 }}></i>Quiz{form.passPercent != null ? ` · ${lang === 'bn' ? 'পাশ' : 'Pass'} ${form.passPercent}%` : ''}
                </span>
              )}
              {isAuto && (
                <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 12px', borderRadius: 999, color: '#0284c7', background: '#e0f2fe' }}>
                  <i className="fas fa-bolt" style={{ marginRight: 5 }}></i>{lang === 'bn' ? 'স্বয়ংক্রিয় ইস্যু' : 'Auto-issue'}
                </span>
              )}
            </div>
            <p style={{ fontSize: 12, color: '#d93025', margin: '12px 0 0' }}>{t.requiredNote}</p>
          </div>
        </div>

        {dupWarning ? (
          <div style={{ ...cardStyle, textAlign: 'center', padding: '36px 24px', borderColor: '#f9ab00' }}>
            <i className="fas fa-circle-check" style={{ color: '#188038', fontSize: 40, display: 'block', marginBottom: 12 }}></i>
            <p style={{ fontSize: 18, fontWeight: 600, color: P.text, margin: '0 0 8px' }}>{lang === 'bn' ? 'আপনি ইতিমধ্যে উত্তর দিয়েছেন' : 'You have already responded'}</p>
            <p style={{ fontSize: 14, color: P.muted, margin: 0 }}>{lang === 'bn' ? 'একই বিশ্ববিদ্যালয় আইডি / ইমেইল দিয়ে এই ফর্মে আগেই জমা দেওয়া হয়েছে। অনুগ্রহ করে আর জমা দেবেন না। আপনার উত্তর আয়োজকের কাছে আছে।' : 'This form was already submitted with the same university ID / email. Please do not submit again — your response is already recorded with the organizer.'}</p>
          </div>
        ) : closedMsg ? (
          <div style={{ ...cardStyle, textAlign: 'center', padding: '36px 24px' }}>
            <i className="fas fa-lock" style={{ color: '#f9ab00', fontSize: 30, display: 'block', marginBottom: 12 }}></i>
            <p style={{ fontSize: 17, fontWeight: 600, color: P.text, margin: '0 0 6px' }}>{t.closedDisabled}</p>
            <p style={{ fontSize: 14, color: P.muted, margin: 0 }}>{closedMsg}</p>
          </div>
        ) : form.requireLogin && !form.viewer ? (
          <div style={{ ...cardStyle, textAlign: 'center', padding: '36px 24px' }}>
            <i className="fas fa-lock" style={{ color: theme.accent, fontSize: 32, display: 'block', marginBottom: 12 }}></i>
            <p style={{ fontSize: 18, fontWeight: 600, color: P.text, margin: '0 0 8px' }}>{lang === 'bn' ? 'লগইন আবশ্যক' : 'Login required'}</p>
            <p style={{ fontSize: 14, color: P.muted, margin: '0 auto 18px', maxWidth: 420 }}>{lang === 'bn' ? 'এই ফর্মটি পূরণ করতে আমাদের সিস্টেমে সাইন ইন করতে হবে। সাইন ইন করার পর ফর্মটি পূরণ করুন।' : 'You must sign in to our system to fill this form. Sign in, then complete the form below.'}</p>
            <button type="button" onClick={() => setLoginOpen(true)}
              style={{ padding: '11px 26px', borderRadius: 6, border: 'none', background: theme.accent, color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
              <i className="fas fa-sign-in-alt" style={{ marginRight: 8 }}></i>{lang === 'bn' ? 'সাইন ইন করুন' : 'Sign In'}
            </button>
          </div>
        ) : done ? (
          <div style={{ ...cardStyle, textAlign: 'center', padding: '36px 24px' }}>
            {showResult && (
              <div style={{ marginBottom: autoIssuedId ? 22 : 0 }}>
                <p style={{ fontSize: 13, letterSpacing: 2, textTransform: 'uppercase', color: P.muted, margin: '0 0 6px' }}>{t.score}</p>
                <p style={{ fontSize: 56, fontWeight: 800, color: result.passed === false ? '#d93025' : theme.accent, margin: '0 0 4px', lineHeight: 1 }}>{result.score}%</p>
                <p style={{ fontSize: 14, color: P.muted, margin: '0 0 10px' }}>{result.correctCount} / {result.totalQuestions} {t.correct}</p>
                {result.passed !== null && result.passed !== undefined && (
                  <span style={{ display: 'inline-block', fontSize: 13, fontWeight: 700, padding: '5px 16px', borderRadius: 999, color: '#fff', background: result.passed ? '#188038' : '#d93025' }}>
                    {result.passed ? t.passed : t.failed}
                  </span>
                )}
              </div>
            )}
            {autoIssuedId ? (
              <>
                <i className="fas fa-certificate" style={{ color: theme.accent, fontSize: 44, display: 'block', marginBottom: 12 }}></i>
                <p style={{ fontSize: 19, fontWeight: 600, color: P.text, margin: '0 0 8px' }}>{t.issuedTitle}</p>
                <p style={{ fontSize: 14, color: P.muted, margin: '0 0 6px' }}>{t.issuedBody}</p>
                <p style={{ fontSize: 12, fontFamily: 'monospace', color: P.muted, margin: '0 0 18px' }}>{autoIssuedId}</p>
                <a href={`/certificate/preview/${autoIssuedId}`} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'inline-block', padding: '11px 24px', borderRadius: 6, background: theme.accent, color: '#fff', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>
                  <i className="fas fa-download" style={{ marginRight: 8 }}></i>{t.viewCert}
                </a>
              </>
            ) : (
              <>
                <i className="fas fa-circle-check" style={{ color: '#188038', fontSize: 44, display: 'block', marginBottom: 12 }}></i>
                <p style={{ fontSize: 19, fontWeight: 600, color: P.text, margin: '0 0 8px' }}>{t.submittedTitle}</p>
                <p style={{ fontSize: 14, color: P.muted, margin: 0 }}>{t.submittedBody}</p>
              </>
            )}
            <div style={{ marginTop: 20 }}>
              <button onClick={() => { setDone(false); setResult(null); setValues({}); }}
                style={{ padding: '10px 22px', borderRadius: 6, border: `1px solid ${P.border}`, background: 'transparent', color: theme.accent, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                {t.another}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {form.fields.map(f => (
              <div key={f.key} style={cardStyle}>
                <label style={labelStyle}>
                  {fieldLabel(f, lang)}
                  {f.required && <span style={{ color: '#d93025' }}> *</span>}
                </label>
                {f.type === 'department' ? (
                  <DepartmentField value={typeof values[f.key] === 'string' ? values[f.key] as string : ''} onChange={v => setVal(f.key, v)} placeholder={t.searchDept} required={f.required} accent={theme.accent} dark={isDark} />
                ) : f.type === 'textarea' ? (
                  <textarea rows={4} value={String(values[f.key] || '')} required={f.required} placeholder={f.placeholder}
                    onChange={e => setVal(f.key, e.target.value)}
                    style={{ ...inputStyle, resize: 'vertical', border: `1px solid ${P.inputBorder}`, borderRadius: 6, padding: '10px 12px' }} />
                ) : f.type === 'select' ? (
                  <select value={String(values[f.key] || '')} required={f.required} onChange={e => setVal(f.key, e.target.value)}
                    style={{ ...inputStyle, cursor: 'pointer', background: P.card }}>
                    <option value="">{t.select}</option>
                    {(f.options || []).map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : f.type === 'radio' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(f.options || []).map(o => (
                      <label key={o} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: P.text, cursor: 'pointer' }}>
                        <input type="radio" name={f.key} checked={values[f.key] === o} required={f.required}
                          onChange={() => setVal(f.key, o)} style={{ accentColor: theme.accent, width: 17, height: 17 }} />
                        {o}
                      </label>
                    ))}
                  </div>
                ) : f.type === 'checkbox' ? (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: P.text, cursor: 'pointer' }}>
                    <input type="checkbox" checked={values[f.key] === true} required={f.required}
                      onChange={e => setVal(f.key, e.target.checked)} style={{ accentColor: theme.accent, width: 17, height: 17 }} />
                    {f.placeholder || 'Yes'}
                  </label>
                ) : (
                  <input type={f.type === 'number' ? 'number' : f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : f.type === 'date' ? 'date' : 'text'}
                    value={String(values[f.key] || '')} required={f.required} placeholder={f.placeholder}
                    onChange={e => setVal(f.key, e.target.value)} style={inputStyle} />
                )}
              </div>
            ))}

            {error && (
              <p style={{ fontSize: 13, color: '#d93025', background: isDark ? '#3a2220' : '#fce8e6', border: `1px solid ${isDark ? '#6b3530' : '#f2b8b5'}`, borderRadius: 8, padding: '10px 14px', margin: 0 }}>{error}</p>
            )}

            <div>
              <button type="submit" disabled={submitting}
                style={{ padding: '11px 28px', borderRadius: 6, border: 'none', background: theme.accent, color: '#fff', fontSize: 14, fontWeight: 600, cursor: submitting ? 'wait' : 'pointer', opacity: submitting ? 0.6 : 1 }}>
                {submitting ? <><i className="fas fa-spinner fa-spin" style={{ marginRight: 8 }}></i>…</> : (form.submitButtonText || t.submitDefault)}
              </button>
              <p style={{ fontSize: 12, color: P.muted, marginTop: 10 }}>{isAuto ? t.autoIssuedNote : t.reviewed}</p>
            </div>
          </form>
        )}
      </div>
      {loginOpen && (
        <LoginModal
          isOpen={loginOpen}
          onClose={() => {
            setLoginOpen(false);
            if (typeof document !== 'undefined' && document.cookie.includes('next-auth.session-token')) {
              window.location.reload();
            }
          }}
        />
      )}
    </div>
  );
}
