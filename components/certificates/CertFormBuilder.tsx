'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CertFormField, CERT_FORM_FIELD_TYPES, CERT_FORM_MAP_TARGETS, CERT_FORM_THEMES,
  defaultFormFields, defaultStandaloneFields, semesterField, parseFormFields,
} from '@/lib/cert-form';

// Google-Form-style certificate form / quiz builder.
// Hierarchy: Organization/Club → Event → Form (unique public link) → Submissions.
// Standalone forms (kind='standalone') skip the org/event and live directly
// under the signed-in user's Studio.

interface Props {
  kind: 'studio' | 'club' | 'standalone';
  pageMode?: boolean; // standalone tool page: list first, click a form to edit/manage it
  orgSlug?: string;
  clubSlug?: string;
  presetEventId?: string;
}

const inputCls = 'w-full px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis transition';
const labelCls = 'text-[0.65rem] text-dark-text2 mb-1 block font-semibold';

function keyFromLabel(label: string, idx: number): string {
  const k = label.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24);
  return k || `field${idx + 1}`;
}

export default function CertFormBuilder({ kind, orgSlug, clubSlug, presetEventId, pageMode }: Props) {
  const isStandalone = kind === 'standalone';
  const [events, setEvents] = useState<{ id: string; title: string }[]>([]);
  const [forms, setForms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventId, setEventId] = useState('');
  const [fields, setFields] = useState<CertFormField[]>(defaultFormFields());
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  // Settings
  const [formType, setFormType] = useState<'form' | 'quiz'>('form');
  const [theme, setTheme] = useState('classic');
  const [language, setLanguage] = useState<'en' | 'bn' | 'both'>('both');
  const [submitButtonText, setSubmitButtonText] = useState('');
  const [maxSubmissions, setMaxSubmissions] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [passPercent, setPassPercent] = useState('');
  const [quizShowResult, setQuizShowResult] = useState(true);
  const [issuanceMode, setIssuanceMode] = useState<'approval' | 'auto'>('approval');
  const [requireLogin, setRequireLogin] = useState(false);
  const [themeColor, setThemeColor] = useState('');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const descRef = useRef<HTMLTextAreaElement | null>(null);
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [screen, setScreen] = useState<'list' | 'edit'>('list');
  const [manageSlug, setManageSlug] = useState<string | null>(null);
  const [membersMap, setMembersMap] = useState<Record<string, any>>({});
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'admin' | 'moderator'>('moderator');
  const [subsMap, setSubsMap] = useState<Record<string, any[]>>({});
  const [subsLoading, setSubsLoading] = useState(false);
  // Drag & drop reorder
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const listUrl = kind === 'studio'
    ? `/api/certificates/forms?kind=studio&orgSlug=${orgSlug}`
    : kind === 'club'
      ? `/api/certificates/forms?kind=club&clubSlug=${clubSlug}`
      : `/api/certificates/forms?kind=standalone`;
  const eventsUrl = kind === 'studio'
    ? `/api/studio/certificates/orgs/${orgSlug}/events`
    : `/api/clubs/${clubSlug}/events`;

  const load = useCallback(async () => {
    try {
      const reqs: Promise<any>[] = [fetch(listUrl)];
      if (!isStandalone) reqs.push(fetch(eventsUrl));
      const [fRes, eRes] = await Promise.all(reqs);
      if (fRes.ok) { const d = await fRes.json(); setForms(Array.isArray(d.forms) ? d.forms : []); }
      if (eRes && eRes.ok) { const d = await eRes.json(); setEvents(Array.isArray(d.events) ? d.events.map((e: any) => ({ id: e.id, title: e.title })) : []); }
    } catch {}
    setLoading(false);
  }, [listUrl, eventsUrl, isStandalone]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (presetEventId) setEventId(presetEventId); }, [presetEventId]);

  function resetSettings() {
    setFormType('form'); setTheme('classic'); setLanguage('both');
    setSubmitButtonText(''); setMaxSubmissions(''); setClosesAt('');
    setPassPercent(''); setQuizShowResult(true); setIssuanceMode('approval'); setRequireLogin(false); setThemeColor(''); setThemeMode('light');
  }

  function openCreate() {
    setEditingSlug(null);
    setTitle('');
    setDescription('');
    setEventId(presetEventId || '');
    setFields(isStandalone ? defaultStandaloneFields() : defaultFormFields());
    resetSettings();
    setMsg('');
    setShowEditor(true);
    if (pageMode) setScreen('edit');
  }

  function openEdit(f: any) {
    setEditingSlug(f.publicSlug);
    setTitle(f.title || '');
    setDescription(f.description || '');
    setEventId(f.eventId || '');
    setFields(parseFormFields(f.fields));
    setFormType(f.formType === 'quiz' ? 'quiz' : 'form');
    setTheme(f.theme || 'classic');
    setLanguage(['en', 'bn', 'both'].includes(f.language) ? f.language : 'both');
    setSubmitButtonText(f.submitButtonText || '');
    setMaxSubmissions(f.maxSubmissions != null ? String(f.maxSubmissions) : '');
    setClosesAt(f.closesAt ? new Date(f.closesAt).toISOString().slice(0, 16) : '');
    setPassPercent(f.passPercent != null ? String(f.passPercent) : '');
    setQuizShowResult(f.quizShowResult !== false);
    setIssuanceMode(f.issuanceMode === 'auto' ? 'auto' : 'approval');
    setRequireLogin(!!f.requireLogin);
    setThemeColor(f.themeColor || '');
    setThemeMode(f.themeMode === 'dark' || (!f.themeMode && f.theme === 'dark') ? 'dark' : 'light');
    setMsg('');
    setShowEditor(true);
    if (pageMode) setScreen('edit');
  }

  function updateField(i: number, patch: Partial<CertFormField>) {
    setFields(prev => prev.map((f, idx) => {
      if (idx !== i) return f;
      const next = { ...f, ...patch };
      if (patch.label !== undefined && !editingSlug) next.key = keyFromLabel(next.label, i);
      return next;
    }));
  }

  function moveField(from: number, to: number) {
    if (from === to || to < 0 || to >= fields.length) return;
    setFields(prev => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function addField(field: CertFormField) {
    setFields(prev => [...prev, field]);
  }

  function addTypedField(type: CertFormField['type']) {
    const label = type === 'department' ? 'Department' : type === 'email' ? 'Email' : type === 'date' ? 'Date' : type === 'radio' ? 'New question' : 'New question';
    addField({
      key: keyFromLabel(label, fields.length),
      label, type, required: false,
      ...(type === 'department' ? { mapTo: 'department' } : {}),
      ...(type === 'email' ? { mapTo: 'email' } : {}),
      ...((type === 'select' || type === 'radio') ? { options: ['Option 1', 'Option 2'] } : {}),
    });
  }

  function wrapDesc(marker: string) {
    const ta = descRef.current;
    if (!ta) return;
    const start = ta.selectionStart ?? description.length;
    const end = ta.selectionEnd ?? description.length;
    const sel = description.slice(start, end) || 'text';
    const next = description.slice(0, start) + marker + sel + marker + description.slice(end);
    setDescription(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + marker.length, end + marker.length);
    });
  }

  async function handleSave() {
    if (!isStandalone && !eventId) { setMsg('Select an event first — every certificate form lives under an event.'); return; }
    if (title.trim().length < 3) { setMsg('Give the form a title (min 3 characters).'); return; }
    setSaving(true);
    setMsg('');
    try {
      const payload: any = {
        kind,
        orgSlug: kind === 'studio' ? orgSlug : undefined,
        clubSlug: kind === 'club' ? clubSlug : undefined,
        title: title.trim(),
        description: description.trim() || undefined,
        eventId: isStandalone ? undefined : eventId,
        fields,
        formType,
        theme,
        language,
        submitButtonText: submitButtonText.trim() || undefined,
        maxSubmissions: maxSubmissions.trim() ? Number(maxSubmissions) : null,
        closesAt: closesAt || null,
        passPercent: formType === 'quiz' && passPercent.trim() ? Number(passPercent) : null,
        quizShowResult,
        issuanceMode,
        requireLogin,
        themeColor: themeColor || null,
        themeMode,
      };
      const res = editingSlug
        ? await fetch(`/api/certificates/forms/${editingSlug}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        : await fetch('/api/certificates/forms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowEditor(false);
        await load();
      } else {
        setMsg(data.error || 'Failed to save form');
      }
    } catch {
      setMsg('Network error');
    }
    setSaving(false);
  }

  useEffect(() => {
    if (pageMode && screen === 'edit' && editingSlug && !membersMap[editingSlug]) {
      fetch(`/api/certificates/forms/${editingSlug}/members`)
        .then(r => r.ok ? r.json() : null)
        .then(d => { if (d) setMembersMap(prev => ({ ...prev, [editingSlug]: d })); })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageMode, screen, editingSlug]);

  async function toggleManage(f: any) {
    if (manageSlug === f.publicSlug) { setManageSlug(null); return; }
    setManageSlug(f.publicSlug);
    if (!membersMap[f.publicSlug]) {
      try {
        const res = await fetch(`/api/certificates/forms/${f.publicSlug}/members`);
        if (res.ok) {
          const d = await res.json();
          setMembersMap(prev => ({ ...prev, [f.publicSlug]: d }));
        }
      } catch {}
    }
  }

  async function addFormMember(slug: string) {
    const email = newMemberEmail.trim().toLowerCase();
    if (!email) return;
    try {
      const res = await fetch(`/api/certificates/forms/${slug}/members`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role: newMemberRole }),
      });
      const d = await res.json();
      if (d.success) {
        setNewMemberEmail('');
        setMembersMap(prev => ({ ...prev, [slug]: { ...prev[slug], members: [...(prev[slug]?.members || []).filter((m: any) => m.email !== email), d.member].sort((a: any, b: any) => (a.role === 'owner' ? -1 : 0)) } }));
      } else alert(d.error || 'Failed to add member');
    } catch { alert('Network error'); }
  }

  async function changeFormMemberRole(slug: string, email: string, role: 'admin' | 'moderator') {
    try {
      const res = await fetch(`/api/certificates/forms/${slug}/members`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role }),
      });
      const d = await res.json();
      if (d.success) setMembersMap(prev => ({ ...prev, [slug]: { ...prev[slug], members: (prev[slug]?.members || []).map((m: any) => m.email === email ? { ...m, role: d.member.role } : m) } }));
      else alert(d.error || 'Failed to update role');
    } catch { alert('Network error'); }
  }

  async function removeFormMember(slug: string, email: string) {
    try {
      const res = await fetch(`/api/certificates/forms/${slug}/members?email=${encodeURIComponent(email)}`, { method: 'DELETE' });
      const d = await res.json();
      if (d.success) setMembersMap(prev => ({ ...prev, [slug]: { ...prev[slug], members: (prev[slug]?.members || []).filter((m: any) => m.email !== email) } }));
      else alert(d.error || 'Failed to remove member');
    } catch { alert('Network error'); }
  }

  async function toggleResponses(f: any) {
    if (expandedSlug === f.publicSlug) { setExpandedSlug(null); return; }
    setExpandedSlug(f.publicSlug);
    if (!subsMap[f.publicSlug]) {
      setSubsLoading(true);
      try {
        const res = await fetch(`/api/certificates/forms/${f.publicSlug}?submissions=1`);
        if (res.ok) {
          const d = await res.json();
          setSubsMap(prev => ({ ...prev, [f.publicSlug]: Array.isArray(d.submissions) ? d.submissions : [] }));
        }
      } catch {}
      setSubsLoading(false);
    }
  }

  async function toggleEnabled(f: any) {
    try {
      const res = await fetch(`/api/certificates/forms/${f.publicSlug}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isEnabled: !f.isEnabled }),
      });
      const data = await res.json();
      if (data.success) setForms(prev => prev.map(x => x.publicSlug === f.publicSlug ? { ...x, isEnabled: data.form.isEnabled } : x));
    } catch {}
  }

  async function handleDelete(f: any) {
    if (!confirm(`Delete the form "${f.title}"? Its public link will stop working. Past submissions are kept.`)) return;
    try {
      await fetch(`/api/certificates/forms/${f.publicSlug}`, { method: 'DELETE' });
      setForms(prev => prev.filter(x => x.publicSlug !== f.publicSlug));
    } catch {}
  }

  const publicPath = (slug: string) => `/forms/c/${slug}`;
  const absolute = (path: string) => `${typeof window !== 'undefined' ? window.location.origin : 'https://arms.iiuc.net'}${path}`;
  const isQuiz = formType === 'quiz';

  return (
    <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-dark-text">
            <i className="fas fa-rectangle-list text-qsis mr-2"></i>
            {isStandalone ? 'Standalone Forms & Quizzes' : 'Certificate Forms'} <span className="text-dark-text3 font-semibold">{isStandalone ? '(direct Google-Form style)' : '(under events)'}</span>
          </h3>
          <p className="text-[0.7rem] text-dark-text2 mt-1 max-w-lg">
            {isStandalone
              ? 'Create a form or quiz directly — no organization/event needed. Each gets its own unique link; quiz answers are auto-graded on submit.'
              : 'Google-Form style: first create an event, then build its certificate form (or quiz) with your own fields — drag to reorder, add dropdown options directly, Bangla + English labels, themes, and auto-close by count and/or date. Each form has a unique public link.'}
          </p>
        </div>
        <button onClick={openCreate}
          className="px-4 py-2 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition cursor-pointer border-none shrink-0">
          <i className="fas fa-plus mr-1"></i>New Form
        </button>
      </div>

      {pageMode && screen === 'edit' ? null : loading ? (
        <div className="space-y-2 mt-4" aria-busy="true">
          {[0, 1].map(i => (
            <div key={i} className="rounded-xl border border-dark-border bg-dark-bg p-4 animate-pulse">
              <div className="h-4 w-1/3 rounded bg-dark-bg3 mb-2" />
              <div className="h-3 w-2/3 rounded bg-dark-bg3" />
            </div>
          ))}
        </div>
      ) : !isStandalone && events.length === 0 ? (
        <div className="mt-4 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-4 text-sm text-dark-text2">
          <i className="fas fa-calendar-check text-yellow-400 mr-1"></i>
          No events yet — forms live under an event. Create an event first, then come back to build its form.
        </div>
      ) : forms.length === 0 && !showEditor ? (
        <p className="text-xs text-dark-text2 mt-4">No forms yet. Click <strong>New Form</strong>{isStandalone ? '' : ', pick the event,'} and add whatever fields you need.</p>
      ) : (
        <div className="space-y-2 mt-4">
          {forms.map(f => (
            <div key={f.id} className="bg-dark-bg border border-dark-border rounded-xl p-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-dark-text flex items-center gap-2 flex-wrap">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: f.themeColor || (CERT_FORM_THEMES.find(t => t.value === f.theme) || CERT_FORM_THEMES[0]).accent }}></span>
                    {f.title}
                    {f.eventName && <span className="text-[0.62rem] font-bold px-2 py-0.5 rounded-full bg-qsis/15 text-qsis"><i className="fas fa-calendar-check mr-1"></i>{f.eventName}</span>}
                    {f.formType === 'quiz' && <span className="text-[0.62rem] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400"><i className="fas fa-circle-question mr-1"></i>QUIZ{f.passPercent != null ? ` · pass ${f.passPercent}%` : ''}</span>}
                    {(() => {
                      const reached = f.maxSubmissions != null && (f.submissions ?? 0) >= f.maxSubmissions;
                      const deadlinePassed = !!f.closesAt && new Date(f.closesAt).getTime() < Date.now();
                      const effectivelyOpen = f.isEnabled && !reached && !deadlinePassed;
                      return (
                        <span className={`text-[0.62rem] font-bold px-2 py-0.5 rounded-full ${effectivelyOpen ? 'bg-emerald-500/15 text-emerald-400' : reached || deadlinePassed ? 'bg-amber-500/15 text-amber-400' : 'bg-red-500/15 text-red-400'}`}>
                          {effectivelyOpen ? 'OPEN' : reached ? 'CLOSED · limit reached' : deadlinePassed ? 'CLOSED · deadline passed' : 'CLOSED'}
                        </span>
                      );
                    })()}
                    {f.requireLogin && <span className="text-[0.62rem] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400"><i className="fas fa-lock mr-1"></i>LOGIN REQUIRED</span>}
                    {f.issuanceMode === 'auto' && <span className="text-[0.62rem] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400"><i className="fas fa-bolt mr-1"></i>AUTO-ISSUE</span>}
                    {(f.maxSubmissions != null || f.closesAt) && (
                      <span className="text-[0.62rem] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                        <i className="fas fa-clock mr-1"></i>Auto-close{f.maxSubmissions != null ? ` after ${f.maxSubmissions}` : ''}{f.closesAt ? ` · ${new Date(f.closesAt).toLocaleDateString()}` : ''}
                      </span>
                    )}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <code className="text-[0.66rem] bg-dark-bg2 border border-dark-border rounded-lg px-2 py-1 text-qsis select-all">{absolute(publicPath(f.publicSlug))}</code>
                    <button onClick={() => { try { navigator.clipboard.writeText(absolute(publicPath(f.publicSlug))); } catch {} }}
                      className="text-[0.68rem] text-dark-text2 hover:text-qsis bg-transparent border-none cursor-pointer"><i className="fas fa-copy mr-1"></i>Copy link</button>
                    <a href={publicPath(f.publicSlug)} target="_blank" rel="noopener noreferrer" className="text-[0.68rem] text-qsis hover:underline no-underline"><i className="fas fa-external-link-alt mr-1"></i>Open</a>
                    <span className="text-[0.68rem] text-dark-text3">{f.submissions ?? 0} submission(s) · {parseFormFields(f.fields).length} fields · {f.language === 'bn' ? 'বাংলা' : f.language === 'en' ? 'English' : 'EN/বাংলা'}</span>
                    {(f.submissions ?? 0) > 0 && (
                      <button onClick={() => toggleResponses(f)} className="text-[0.68rem] text-qsis hover:underline bg-transparent border-none cursor-pointer font-semibold">
                        <i className={`fas ${expandedSlug === f.publicSlug ? 'fa-chevron-up' : 'fa-chevron-down'} mr-1`}></i>Responses ({f.submissions})
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button onClick={() => toggleManage(f)} title="Manage this form (team, responses & settings)"
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer border-none ${manageSlug === f.publicSlug ? 'bg-qsis text-white' : 'bg-dark-bg3 text-dark-text2 hover:text-qsis'}`}>
                    <i className="fas fa-users-gear text-xs"></i>
                  </button>
                  <button onClick={() => toggleResponses(f)} title="View responses"
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer border-none ${expandedSlug === f.publicSlug ? 'bg-qsis text-white' : 'bg-dark-bg3 text-dark-text2 hover:text-qsis'}`}>
                    <i className="fas fa-list-check text-xs"></i>
                  </button>
                  <button onClick={() => toggleEnabled(f)} title={f.isEnabled ? 'Close this form' : 'Open this form'}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer border-none ${f.isEnabled ? 'bg-red-500/15 text-red-400 hover:bg-red-500/25' : 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'}`}>
                    <i className={`fas ${f.isEnabled ? 'fa-eye-slash' : 'fa-eye'} text-xs`}></i>
                  </button>
                  <button onClick={() => openEdit(f)} title="Edit fields"
                    className="w-8 h-8 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis transition cursor-pointer border-none">
                    <i className="fas fa-edit text-xs"></i>
                  </button>
                  <button onClick={() => handleDelete(f)} title="Delete form"
                    className="w-8 h-8 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-red-400 transition cursor-pointer border-none">
                    <i className="fas fa-trash text-xs"></i>
                  </button>
                </div>
              </div>
              {expandedSlug === f.publicSlug && (
                <div className="mt-3 pt-3 border-t border-dark-border space-y-2 max-h-72 overflow-y-auto">
                  {subsLoading && !subsMap[f.publicSlug] ? (
                    <p className="text-xs text-dark-text2"><i className="fas fa-spinner fa-spin mr-1"></i>Loading responses…</p>
                  ) : (subsMap[f.publicSlug] || []).length === 0 ? (
                    <p className="text-xs text-dark-text2">No responses yet.</p>
                  ) : (subsMap[f.publicSlug] || []).map((r: any) => {
                    let vals: Record<string, unknown> = {};
                    try { vals = r.values ? JSON.parse(r.values) : {}; } catch {}
                    const entries = Object.entries(vals).filter(([, v]) => v !== '' && v !== false);
                    return (
                      <div key={r.id} className="bg-dark-bg2 border border-dark-border rounded-lg px-3 py-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-xs font-bold text-dark-text">{r.memberName || (entries[0] ? String(entries[0][1]) : 'Response')}</p>
                          <span className="text-[0.65rem] text-dark-text3">{new Date(r.createdAt).toLocaleString()}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {r.score != null && (
                            <span className={`text-[0.65rem] font-bold px-2 py-0.5 rounded-full ${r.passed === false ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
                              Score: {r.score}%{r.passed === true ? ' · Passed' : r.passed === false ? ' · Not passed' : ''}
                            </span>
                          )}
                          {entries.map(([k, v]) => (
                            <span key={k} className="text-[0.65rem] px-2 py-0.5 rounded-full bg-dark-bg border border-dark-border text-dark-text2">
                              <span className="font-semibold text-dark-text">{k}:</span> {String(v)}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {manageSlug === f.publicSlug && (
                <div className="mt-3 pt-3 border-t border-dark-border space-y-3">
                  <p className="text-xs font-bold text-dark-text"><i className="fas fa-users-gear text-qsis mr-1"></i>Form Management — {f.title}</p>
                  {membersMap[f.publicSlug] ? (
                    <>
                      <p className="text-[0.7rem] text-dark-text2">
                        Your role: <span className="font-bold text-qsis">{String(membersMap[f.publicSlug].myRole || 'member').toUpperCase()}</span>
                        {' '}· The maker (owner) and form admins/moderators added by email can log in and manage this form. Admins can also manage the team and delete the form; moderators can edit fields, settings and view responses.
                      </p>
                      <div className="space-y-1.5">
                        {(membersMap[f.publicSlug].members || []).map((m: any) => (
                          <div key={m.id || m.email} className="flex items-center justify-between gap-2 bg-dark-bg2 border border-dark-border rounded-lg px-3 py-2 flex-wrap">
                            <span className="text-xs text-dark-text flex items-center gap-2 min-w-0">
                              <i className={`fas ${m.role === 'owner' ? 'fa-crown text-yellow-400' : m.role === 'admin' ? 'fa-shield-halved text-violet-400' : 'fa-user text-dark-text3'}`}></i>
                              <span className="truncate">{m.email}</span>
                            </span>
                            {m.role === 'owner' ? (
                              <span className="text-[0.62rem] font-bold px-2 py-1 rounded-full bg-yellow-500/15 text-yellow-400">MAKER</span>
                            ) : membersMap[f.publicSlug].canAdminister ? (
                              <span className="flex items-center gap-1.5">
                                <select value={m.role} onChange={e => changeFormMemberRole(f.publicSlug, m.email, e.target.value as 'admin' | 'moderator')}
                                  className="px-2 py-1 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-[0.68rem] font-semibold outline-none cursor-pointer">
                                  <option value="moderator">Moderator</option>
                                  <option value="admin">Admin</option>
                                </select>
                                <button onClick={() => removeFormMember(f.publicSlug, m.email)} className="text-red-400 hover:text-red-300 bg-transparent border-none cursor-pointer text-xs"><i className="fas fa-user-minus"></i></button>
                              </span>
                            ) : (
                              <span className="text-[0.62rem] font-bold px-2 py-1 rounded-full bg-dark-bg3 text-dark-text2">{String(m.role).toUpperCase()}</span>
                            )}
                          </div>
                        ))}
                      </div>
                      {membersMap[f.publicSlug].canAdminister && (
                        <div className="flex flex-wrap gap-2">
                          <input type="email" value={newMemberEmail} onChange={e => setNewMemberEmail(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') addFormMember(f.publicSlug); }}
                            className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis"
                            placeholder="colleague@email.com" />
                          <select value={newMemberRole} onChange={e => setNewMemberRole(e.target.value as 'admin' | 'moderator')}
                            className="px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs font-semibold outline-none cursor-pointer">
                            <option value="moderator">Moderator</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button onClick={() => addFormMember(f.publicSlug)}
                            className="px-3.5 py-2 bg-qsis text-white rounded-lg text-xs font-bold hover:opacity-90 transition cursor-pointer border-none">
                            <i className="fas fa-user-plus mr-1"></i>Add
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-dark-text2"><i className="fas fa-spinner fa-spin mr-1"></i>Loading team…</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showEditor && (!pageMode || screen === 'edit') && (
        <div className="mt-4 rounded-xl border border-qsis/40 bg-dark-bg p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-dark-text">
              {pageMode && (
                <button type="button" onClick={() => { setScreen('list'); setShowEditor(false); }}
                  className="mr-2 px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.7rem] font-semibold hover:text-qsis transition cursor-pointer border-none">
                  <i className="fas fa-arrow-left mr-1"></i>All forms
                </button>
              )}
              {editingSlug ? 'Edit Form' : 'New Certificate Form'}
            </h4>
            <button onClick={() => setShowEditor(false)} className="text-dark-text3 hover:text-dark-text bg-transparent border-none cursor-pointer"><i className="fas fa-times"></i></button>
          </div>

          {pageMode && editingSlug && membersMap[editingSlug] && (
            <div className="rounded-xl border border-dark-border bg-dark-bg2 p-3 space-y-2">
              <p className="text-xs font-bold text-dark-text"><i className="fas fa-users-gear text-qsis mr-1"></i>Form Management — maker, admins &amp; moderators</p>
              <p className="text-[0.7rem] text-dark-text2">
                Your role: <span className="font-bold text-qsis">{String(membersMap[editingSlug].myRole || 'member').toUpperCase()}</span>
                {' '}· People added by email can log in and manage <strong>this form only</strong>. Admins also manage the team &amp; delete; moderators edit fields/settings and view responses.
              </p>
              <div className="space-y-1.5">
                {(membersMap[editingSlug].members || []).map((m: any) => (
                  <div key={m.id || m.email} className="flex items-center justify-between gap-2 bg-dark-bg border border-dark-border rounded-lg px-3 py-2 flex-wrap">
                    <span className="text-xs text-dark-text flex items-center gap-2 min-w-0">
                      <i className={`fas ${m.role === 'owner' ? 'fa-crown text-yellow-400' : m.role === 'admin' ? 'fa-shield-halved text-violet-400' : 'fa-user text-dark-text3'}`}></i>
                      <span className="truncate">{m.email}</span>
                    </span>
                    {m.role === 'owner' ? (
                      <span className="text-[0.62rem] font-bold px-2 py-1 rounded-full bg-yellow-500/15 text-yellow-400">MAKER</span>
                    ) : membersMap[editingSlug].canAdminister ? (
                      <span className="flex items-center gap-1.5">
                        <select value={m.role} onChange={e => changeFormMemberRole(editingSlug, m.email, e.target.value as 'admin' | 'moderator')}
                          className="px-2 py-1 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-[0.68rem] font-semibold outline-none cursor-pointer">
                          <option value="moderator">Moderator</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button onClick={() => removeFormMember(editingSlug, m.email)} className="text-red-400 hover:text-red-300 bg-transparent border-none cursor-pointer text-xs"><i className="fas fa-user-minus"></i></button>
                      </span>
                    ) : (
                      <span className="text-[0.62rem] font-bold px-2 py-1 rounded-full bg-dark-bg3 text-dark-text2">{String(m.role).toUpperCase()}</span>
                    )}
                  </div>
                ))}
              </div>
              {membersMap[editingSlug].canAdminister && (
                <div className="flex flex-wrap gap-2">
                  <input type="email" value={newMemberEmail} onChange={e => setNewMemberEmail(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addFormMember(editingSlug); }}
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs outline-none focus:border-qsis"
                    placeholder="colleague@email.com" />
                  <select value={newMemberRole} onChange={e => setNewMemberRole(e.target.value as 'admin' | 'moderator')}
                    className="px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs font-semibold outline-none cursor-pointer">
                    <option value="moderator">Moderator</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button onClick={() => addFormMember(editingSlug)}
                    className="px-3.5 py-2 bg-qsis text-white rounded-lg text-xs font-bold hover:opacity-90 transition cursor-pointer border-none">
                    <i className="fas fa-user-plus mr-1"></i>Add
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Form type + theme + language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Theme color &amp; mode</label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {CERT_FORM_THEMES.map(t => (
                  <button key={t.value} type="button" title={t.label} onClick={() => { setTheme(t.value); setThemeColor(t.accent); if (t.value === 'dark') setThemeMode('dark'); }}
                    className={`w-8 h-8 rounded-full cursor-pointer transition hover:scale-110 ${theme === t.value && !themeColor ? 'ring-2 ring-qsis ring-offset-2 ring-offset-dark-bg' : 'border border-dark-border'}`}
                    style={{ background: t.accent }} />
                ))}
                <input type="color" value={themeColor || '#059669'} onChange={e => setThemeColor(e.target.value)}
                  title="Custom color" className="w-9 h-8 rounded cursor-pointer border border-dark-border bg-transparent" />
                <input type="text" value={themeColor} onChange={e => setThemeColor(e.target.value.trim())}
                  placeholder="#059669" className="w-24 px-2 py-1.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-[0.7rem] font-mono outline-none focus:border-qsis" />
                {themeColor && <span className="text-[0.62rem] font-bold px-2 py-0.5 rounded-full bg-qsis/15 text-qsis">CUSTOM</span>}
              </div>
              <div className="flex gap-1.5 mt-2">
                <button type="button" onClick={() => setThemeMode('light')}
                  className={`flex-1 px-2 py-1.5 rounded-lg text-[0.7rem] font-bold transition cursor-pointer border-none ${themeMode === 'light' ? 'bg-qsis text-white' : 'bg-dark-bg3 text-dark-text2 hover:text-qsis'}`}>
                  <i className="fas fa-sun mr-1"></i>Light mode
                </button>
                <button type="button" onClick={() => setThemeMode('dark')}
                  className={`flex-1 px-2 py-1.5 rounded-lg text-[0.7rem] font-bold transition cursor-pointer border-none ${themeMode === 'dark' ? 'bg-qsis text-white' : 'bg-dark-bg3 text-dark-text2 hover:text-qsis'}`}>
                  <i className="fas fa-moon mr-1"></i>Dark mode
                </button>
              </div>
            </div>
            <div>
              <label className={labelCls}>Language</label>
              <select value={language} onChange={e => setLanguage(e.target.value as any)} className={inputCls}>
                <option value="both">Both — EN / বাংলা toggle</option>
                <option value="en">English only</option>
                <option value="bn">বাংলা only</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Submit button text</label>
              <input value={submitButtonText} onChange={e => setSubmitButtonText(e.target.value)} className={inputCls}
                placeholder="Submit Certificate Request" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Form title *</label>
              <input value={title} onChange={e => setTitle(e.target.value)} className={inputCls} placeholder="e.g. Ramadan Grand Iftar — Certificate Request" />
            </div>
            {!isStandalone && (
              <div>
                <label className={labelCls}>Event * <span className="text-dark-text3">(forms live under an event)</span></label>
                <select value={eventId} onChange={e => setEventId(e.target.value)} className={inputCls}>
                  <option value="">Select event…</option>
                  {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                </select>
              </div>
            )}
            <div className={isStandalone ? 'sm:col-span-2' : ''}>
              <label className={labelCls}>Description (shown at top of the public form)</label>
              <div className="flex items-center gap-1 mb-1.5">
                <button type="button" title="Bold" onClick={() => wrapDesc('**')} className="w-8 h-7 rounded-md bg-dark-bg3 text-dark-text2 hover:text-qsis font-black text-xs transition cursor-pointer border-none">B</button>
                <button type="button" title="Italic" onClick={() => wrapDesc('*')} className="w-8 h-7 rounded-md bg-dark-bg3 text-dark-text2 hover:text-qsis italic text-xs transition cursor-pointer border-none">I</button>
                <button type="button" title="Underline" onClick={() => wrapDesc('__')} className="w-8 h-7 rounded-md bg-dark-bg3 text-dark-text2 hover:text-qsis underline text-xs transition cursor-pointer border-none">U</button>
                <span className="text-[0.62rem] text-dark-text3 ml-1">Select text, then B / I / U — or type **bold**, *italic*, __underline__</span>
              </div>
              <textarea ref={descRef} rows={3} value={description} onChange={e => setDescription(e.target.value)} className={inputCls + ' resize-y'}
                placeholder="Fill your details to receive your certificate…" />
            </div>
          </div>

          {/* Auto-close + quiz settings */}
          <div className="rounded-xl border border-dark-border bg-dark-bg2 p-3">
            <div className="flex items-center gap-3 flex-wrap mb-3">
              <span className="text-[0.7rem] font-bold text-dark-text2"><i className="fas fa-gear mr-1"></i>FORM SETTINGS</span>
              <select value={formType} onChange={e => setFormType(e.target.value as 'form' | 'quiz')}
                className="px-2.5 py-1.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs font-semibold outline-none cursor-pointer">
                <option value="form">Certificate / normal form</option>
                <option value="quiz">Quiz (auto-graded questions)</option>
              </select>
              <span className="text-[0.65rem] text-dark-text3">Auto-close below — either, both, or neither:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Close after N responses</label>
                <input type="number" min={1} value={maxSubmissions} onChange={e => setMaxSubmissions(e.target.value)} className={inputCls} placeholder="Unlimited" />
              </div>
              <div>
                <label className={labelCls}>Close on date &amp; time</label>
                <input type="datetime-local" value={closesAt} onChange={e => setClosesAt(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-[0.72rem] text-dark-text2 cursor-pointer mb-2">
                  <input type="checkbox" checked={requireLogin} onChange={e => setRequireLogin(e.target.checked)} className="accent-qsis" />
                  Require login to fill this form (sign-in profile shown on the form)
                </label>
                <label className={labelCls}>On submit</label>
                <select value={issuanceMode} onChange={e => setIssuanceMode(e.target.value as 'approval' | 'auto')} className={inputCls}>
                  <option value="approval">Approval required — admin accepts first</option>
                  <option value="auto">Auto-issue certificate instantly</option>
                </select>
                <p className="text-[0.62rem] text-dark-text3 mt-1">Auto-issue works for certificate forms (and passing quizzes). Standalone forms just record the response.</p>
              </div>
              {isQuiz && (
                <>
                  <div>
                    <label className={labelCls}>Pass mark (%)</label>
                    <input type="number" min={0} max={100} value={passPercent} onChange={e => setPassPercent(e.target.value)} className={inputCls} placeholder="e.g. 40" />
                  </div>
                  <label className="flex items-center gap-1.5 text-[0.72rem] text-dark-text2 cursor-pointer self-end pb-1">
                    <input type="checkbox" checked={quizShowResult} onChange={e => setQuizShowResult(e.target.checked)} className="accent-qsis" /> Show score after submit
                  </label>
                </>
              )}
            </div>
          </div>

          {/* Fields — drag to reorder */}
          <div>
            <label className={labelCls}>Questions / Fields <span className="text-dark-text3">(drag ⋮⋮ to reorder)</span></label>
            <div className="space-y-2">
              {fields.map((f, i) => {
                const isChoice = f.type === 'select' || f.type === 'radio';
                return (
                  <div key={i}
                    onDragOver={e => { e.preventDefault(); setDragOverIdx(i); }}
                    onDrop={e => { e.preventDefault(); if (dragIdx !== null) moveField(dragIdx, i); setDragIdx(null); setDragOverIdx(null); }}
                    className={`rounded-xl border bg-dark-bg2 p-3 transition ${dragOverIdx === i && dragIdx !== null && dragIdx !== i ? 'border-qsis' : 'border-dark-border'} ${dragIdx === i ? 'opacity-50' : ''}`}>
                    <div className="flex items-start gap-2">
                      <span draggable title="Drag to reorder"
                        onDragStart={() => setDragIdx(i)} onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); }}
                        className="mt-2 text-dark-text3 hover:text-qsis cursor-grab active:cursor-grabbing shrink-0 text-sm leading-none select-none">
                        <i className="fas fa-grip-vertical"></i>
                      </span>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-2">
                          <input value={f.label} onChange={e => updateField(i, { label: e.target.value })}
                            className="w-full px-2.5 py-2 rounded-none border-0 border-b-2 border-dark-border bg-transparent text-dark-text text-sm font-semibold outline-none focus:border-qsis transition"
                            placeholder="Question" />
                          <select value={f.type} onChange={e => updateField(i, { type: e.target.value as CertFormField['type'], options: (e.target.value === 'select' || e.target.value === 'radio') && !f.options ? ['Option 1', 'Option 2'] : f.options })}
                            className={inputCls}>
                            {CERT_FORM_FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                          </select>
                        </div>
                        <input value={f.bnLabel || ''} onChange={e => updateField(i, { bnLabel: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs outline-none focus:border-qsis"
                          placeholder="বাংলা লেবেল (Bangla label, optional)" />
                        {isChoice && (
                          <div className="space-y-1.5 pl-1">
                            {(f.options || []).map((opt, oi) => (
                              <div key={oi} className="flex items-center gap-2">
                                {isQuiz ? (
                                  <button type="button" title="Mark as correct answer"
                                    onClick={() => updateField(i, { correctAnswer: opt })}
                                    className={`w-5 h-5 rounded-full border flex items-center justify-center text-[0.55rem] shrink-0 transition cursor-pointer ${f.correctAnswer === opt ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-dark-border text-transparent hover:border-emerald-400'}`}>
                                    <i className="fas fa-check"></i>
                                  </button>
                                ) : (
                                  <span className={`w-4 h-4 rounded-full border border-dark-border shrink-0 ${f.type === 'radio' ? '' : ''}`}></span>
                                )}
                                <input value={opt} onChange={e => {
                                  const opts = [...(f.options || [])];
                                  const wasCorrect = f.correctAnswer === opts[oi];
                                  opts[oi] = e.target.value;
                                  updateField(i, { options: opts, ...(wasCorrect ? { correctAnswer: e.target.value } : {}) });
                                }}
                                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-transparent bg-transparent text-dark-text text-xs outline-none focus:border-qsis focus:bg-dark-bg transition"
                                  placeholder={`Option ${oi + 1}`} />
                                <button type="button" onClick={() => updateField(i, { options: (f.options || []).filter((_, j) => j !== oi), ...(f.correctAnswer === opt ? { correctAnswer: undefined } : {}) })}
                                  className="text-dark-text3 hover:text-red-400 bg-transparent border-none cursor-pointer shrink-0"><i className="fas fa-times text-xs"></i></button>
                              </div>
                            ))}
                            <button type="button" onClick={() => updateField(i, { options: [...(f.options || []), `Option ${(f.options || []).length + 1}`] })}
                              className="text-[0.7rem] text-qsis hover:underline bg-transparent border-none cursor-pointer font-semibold">
                              <i className="fas fa-plus mr-1"></i>Add option
                            </button>
                            {isQuiz && <p className="text-[0.62rem] text-dark-text3">Click the circle to mark the correct answer.</p>}
                          </div>
                        )}
                        {isQuiz && !isChoice && (
                          <input value={f.correctAnswer || ''} onChange={e => updateField(i, { correctAnswer: e.target.value })}
                            className={inputCls} placeholder="Correct answer (exact text)" />
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="flex items-center gap-1.5 text-[0.7rem] text-dark-text2 cursor-pointer">
                            <input type="checkbox" checked={!!f.required} onChange={e => updateField(i, { required: e.target.checked })} className="accent-qsis" /> Required
                          </label>
                          <input value={f.placeholder || ''} onChange={e => updateField(i, { placeholder: e.target.value })} className={inputCls + ' !w-44'} placeholder="Placeholder (optional)" />
                          <select value={f.mapTo || ''} onChange={e => updateField(i, { mapTo: e.target.value || undefined })} className={inputCls + ' !w-48'} title="Which certificate field this fills on issue">
                            {CERT_FORM_MAP_TARGETS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                          </select>
                          {isQuiz && (
                            <span className="flex items-center gap-1.5 text-[0.7rem] text-dark-text2">
                              <input type="number" min={0} max={100} value={f.points ?? 1} onChange={e => updateField(i, { points: Number(e.target.value) })}
                                className="w-14 px-2 py-1.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis" />
                              point(s)
                            </span>
                          )}
                          <span className="flex gap-1 ml-auto">
                            <button type="button" onClick={() => moveField(i, i - 1)} disabled={i === 0} className="w-7 h-7 rounded-md bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis transition cursor-pointer border-none disabled:opacity-40"><i className="fas fa-arrow-up text-[0.6rem]"></i></button>
                            <button type="button" onClick={() => moveField(i, i + 1)} disabled={i === fields.length - 1} className="w-7 h-7 rounded-md bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis transition cursor-pointer border-none disabled:opacity-40"><i className="fas fa-arrow-down text-[0.6rem]"></i></button>
                            <button type="button" onClick={() => setFields(prev => prev.filter((_, j) => j !== i))} disabled={fields.length <= 1}
                              className="w-7 h-7 rounded-md bg-dark-bg3 flex items-center justify-center text-red-400 hover:text-red-300 transition cursor-pointer border-none disabled:opacity-40"><i className="fas fa-trash text-[0.6rem]"></i></button>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className="text-[0.68rem] text-dark-text3 mr-1 mt-1.5">Quick add:</span>
              <button onClick={() => addField(semesterField())} className="px-2.5 py-1.5 rounded-lg bg-qsis/15 text-qsis text-[0.68rem] font-semibold hover:bg-qsis/25 transition cursor-pointer border-none"><i className="fas fa-layer-group mr-1"></i>Semester (1st–8th)</button>
              <button onClick={() => addTypedField('text')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-font mr-1"></i>Short text</button>
              <button onClick={() => addTypedField('email')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-envelope mr-1"></i>Email</button>
              <button onClick={() => addTypedField('tel')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-phone mr-1"></i>Phone</button>
              <button onClick={() => addTypedField('number')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-hashtag mr-1"></i>Number</button>
              <button onClick={() => addTypedField('date')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-calendar mr-1"></i>Date</button>
              <button onClick={() => addTypedField('textarea')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-paragraph mr-1"></i>Paragraph</button>
              <button onClick={() => addTypedField('select')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-list-ul mr-1"></i>Dropdown</button>
              <button onClick={() => addTypedField('radio')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-circle-dot mr-1"></i>Radio</button>
              <button onClick={() => addTypedField('department')} className="px-2.5 py-1.5 rounded-lg bg-qsis/15 text-qsis text-[0.68rem] font-semibold hover:bg-qsis/25 transition cursor-pointer border-none"><i className="fas fa-building-columns mr-1"></i>Department</button>
              <button onClick={() => addTypedField('checkbox')} className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none"><i className="fas fa-check-square mr-1"></i>Checkbox</button>
            </div>
            <p className="text-[0.62rem] text-dark-text3 mt-2">“Certificate field” decides which printed certificate column a field fills when you accept a submission. **Department** = searchable system department list. In quiz mode, mark the correct answer on each question.</p>
          </div>

          {msg && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{msg}</p>}
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowEditor(false)} className="px-4 py-2 rounded-lg border border-dark-border text-dark-text2 text-sm font-semibold hover:bg-dark-bg3 transition cursor-pointer bg-dark-bg2">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="px-5 py-2 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
              {saving ? <><i className="fas fa-spinner fa-spin mr-1"></i>Saving…</> : <><i className="fas fa-save mr-1"></i>{editingSlug ? 'Save Changes' : 'Create Form'}</>}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
