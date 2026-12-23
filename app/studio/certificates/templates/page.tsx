'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CERT_TEMPLATE_ATTRIBUTES,
  CONTRIBUTOR_TEMPLATE_CSS,
  CONTRIBUTOR_TEMPLATE_HTML,
  EXAMPLE_TEMPLATE_CSS,
  EXAMPLE_TEMPLATE_HTML,
  buildExampleTemplateFile,
  buildTemplateFile,
  buildVisualTemplate,
  parseTemplateFile,
  parseVisualTheme,
  templateFileName,
} from '@/lib/cert-template';
import VisualCertEditor from '@/components/certificates/VisualCertEditor';
import { CertTheme, DEFAULT_THEME } from '@/lib/cert-theme';
import TemplateCertificate from '@/components/certificates/TemplateCertificate';
import GoogleFontSelect from '@/components/studio/GoogleFontSelect';
import { downscaleImage } from '@/lib/image-upload';
import { useAppStore } from '@/lib/store';

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface Template {
  id: string;
  name: string;
  scope: string;
  ownerId: string | null;
  html: string;
  css: string;
  isDefault: boolean;
  isPublished?: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function CertificateTemplatesPage() {
  const profile = useAppStore(s => s.profile);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Template | null>(null);
  const [creating, setCreating] = useState(false);
  const [createStep, setCreateStep] = useState<'choice' | 'edit'>('edit');
  const [visualFullscreen, setVisualFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [scope, setScope] = useState('global');
  const [html, setHtml] = useState(EXAMPLE_TEMPLATE_HTML);
  const [css, setCss] = useState(EXAMPLE_TEMPLATE_CSS);
  const [isDefault, setIsDefault] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [singleFile, setSingleFile] = useState(false);
  const [fileContent, setFileContent] = useState('');
  const [clubs, setClubs] = useState<any[]>([]);
  const [previewClubSlug, setPreviewClubSlug] = useState('');
  const [customLogo, setCustomLogo] = useState('');
  const [customIssuerName, setCustomIssuerName] = useState('');
  const [showUniLogo, setShowUniLogo] = useState(true);
  const [extraLogos, setExtraLogos] = useState<string[]>([]);
  const [visual, setVisual] = useState(false);
  const [visualTheme, setVisualTheme] = useState<CertTheme>(DEFAULT_THEME);
  const [nameFont, setNameFont] = useState('Dynalight');

  useEffect(() => {
    if (!profile.email) return;
    fetch('/api/certificates/templates')
      .then(r => r.json())
      .then(d => {
        if (d && !d.error) setTemplates(d.templates || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [profile.email]);

  useEffect(() => {
    if (!profile.email) return;
    fetch('/api/clubs?all=true')
      .then(r => r.json())
      .then(d => { if (d?.success) setClubs(Array.isArray(d.clubs) ? d.clubs : []); })
      .catch(() => {});
  }, [profile.email]);

  const selectedClub = useMemo(
    () => clubs.find((c: any) => c.slug === previewClubSlug) || null,
    [clubs, previewClubSlug],
  );

  const isOtherIssuer = previewClubSlug === '__other__';
  const previewOrgName = isOtherIssuer
    ? (customIssuerName.trim() || 'Custom Issuer')
    : (selectedClub?.name || 'QSIS Club');
  const previewOrgLogo = isOtherIssuer
    ? (customLogo || '/qsis-logo.jpg')
    : (selectedClub?.logoUrl || '/qsis-logo.jpg');

  const previewCert = useMemo(() => ({
    certificateId: 'IIUC-TMPL-XKMR-B572',
    memberName: 'Sayed Atiqur Rahman',
    universityId: 'C243155',
    department: selectedClub?.department || 'Computer Science & Engineering',
    session: '2022-2023',
    post: 'Founder & Lead',
    eventName: 'Open Source Contribution',
    servicePeriod: 'Jan 2024 – Nov 2026',
    organization: previewOrgName,
    organizationLogo: previewOrgLogo,
    organizationLogos: extraLogos,
    universityLogo: showUniLogo ? '/iiuc-logo.png' : '',
    nameFont: nameFont || 'Dynalight',
    issuedBy: previewOrgName,
    issuedAt: new Date().toISOString(),
    githubLogin: 'sayedatiqurrahman',
    githubUrl: 'https://github.com/sayedatiqurrahman',
    avatarUrl: '',
    contributionData: {
      totals: { code: 656, data: 231, issues: 12, designs: 3, prs: 4, total: 902 },
      firstContribution: '2024-01-15',
      lastContribution: '2026-11-01',
    },
    signatories: [{ name: 'Sayed Atiqur Rahman', title: 'Founder', designation: previewOrgName }],
  }), [selectedClub, previewOrgName, previewOrgLogo, extraLogos, showUniLogo, nameFont]);

  async function handlePreviewLogo(file?: File | null) {
    if (!file) return;
    try {
      const url = await downscaleImage(file, 512, 512);
      setCustomLogo(url);
    } catch {
      alert('Could not read that logo image.');
    }
  }

  async function handleExtraLogos(files: FileList | null) {
    if (!files || files.length === 0) return;
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) urls.push(await downscaleImage(f, 512, 512));
      setExtraLogos(prev => [...prev, ...urls].slice(0, 8));
    } catch {
      alert('Could not read one of those logo images.');
    }
  }

  function resetPreviewCustoms() {
    setPreviewClubSlug('');
    setCustomLogo('');
    setCustomIssuerName('');
    setShowUniLogo(true);
    setExtraLogos([]);
    setVisual(false);
    setVisualTheme(DEFAULT_THEME);
    setNameFont('Dynalight');
  }

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'visual') {
        openCreate();
        setCreateStep('edit');
        setVisual(true);
        setVisualFullscreen(true);
        window.history.replaceState(null, '', window.location.pathname);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.email]);

  const parsedFile = useMemo(() => {
    if (!singleFile || !fileContent.trim()) return null;
    return parseTemplateFile(fileContent);
  }, [singleFile, fileContent]);

  const visualTpl = useMemo(() => buildVisualTemplate(visualTheme), [visualTheme]);

  // Font chosen in the visual editor auto-connects to the {{nameFont}} token.
  useEffect(() => {
    const f = (visualTheme.design as any)?.fonts?.nameScriptFont;
    if (visual && f) setNameFont(f);
  }, [visualTheme, visual]);
  const effectiveHtml = visual ? visualTpl.html : parsedFile ? parsedFile.html : html;
  const effectiveCss = visual ? visualTpl.css : parsedFile ? parsedFile.css : css;

  function openCreate() {
    setEditing(null);
    setName('');
    setScope('global');
    setHtml(EXAMPLE_TEMPLATE_HTML);
    setCss(EXAMPLE_TEMPLATE_CSS);
    setSingleFile(true);
    setFileContent(buildExampleTemplateFile());
    setIsDefault(false);
    setIsPublished(false);
    resetPreviewCustoms();
    setCreateStep('choice');
    setVisualFullscreen(false);
    setCreating(true);
  }

  function openContributorTheme() {
    const themeName = 'IIUC-ARMS Contributor (Built-in)';
    setEditing(null);
    setName(themeName);
    setScope('contributor');
    setHtml(CONTRIBUTOR_TEMPLATE_HTML);
    setCss(CONTRIBUTOR_TEMPLATE_CSS);
    setSingleFile(true);
    setFileContent(buildTemplateFile({ name: themeName, html: CONTRIBUTOR_TEMPLATE_HTML, css: CONTRIBUTOR_TEMPLATE_CSS }));
    setIsDefault(false);
    setIsPublished(false);
    resetPreviewCustoms();
    setCreating(true);
  }

  function openEdit(t: Template) {
    setCreating(false);
    setEditing(t);
    setName(t.name);
    setScope(t.scope);
    setHtml(t.html);
    setCss(t.css);
    setSingleFile(false);
    setFileContent('');
    setIsDefault(!!t.isDefault);
    setIsPublished(!!t.isPublished);
    resetPreviewCustoms();
    setCreateStep('edit');
    // Designs created in the visual editor carry their theme settings inside
    // the HTML, so they reopen in the visual designer exactly as left —
    // including publicly published ones.
    const vt = parseVisualTheme(t.html);
    if (vt) setVisualTheme({ ...DEFAULT_THEME, ...(vt as any) });
  }

  function openVisualEdit(t: Template) {
    openEdit(t);
    setVisual(true);
  }

  function startBlankVisualTheme() {
    setVisualTheme(prev => ({
      ...prev,
      design: {
        ...(prev.design || {}),
        text: {
          mainTitle: '',
          subtitle: '',
          intro: '',
          closing: '',
          appreciation: '',
          institutionName: 'INTERNATIONAL ISLAMIC UNIVERSITY CHITTAGONG',
          tagline: '',
        },
      },
    }));
    setVisual(true);
  }

  function setMode(next: boolean) {
    if (next === singleFile) return;
    if (next) {
      setFileContent(buildTemplateFile({ name, html, css }));
    } else {
      const parsed = parseTemplateFile(fileContent);
      if (parsed.html.trim()) {
        setHtml(parsed.html);
        setCss(parsed.css);
      }
    }
    setSingleFile(next);
  }

  function insertAttribute(key: string) {
    const token = `{{${key}}}`;
    if (singleFile) {
      setFileContent(prev => {
        const idx = prev.lastIndexOf('</body>');
        return idx >= 0 ? `${prev.slice(0, idx)}${token}\n${prev.slice(idx)}` : `${prev}\n${token}`;
      });
    } else {
      setHtml(h => `${h}${token}`);
    }
  }

  function downloadExample() {
    downloadText('example.html', buildExampleTemplateFile());
  }

  function downloadCurrent(t: Template) {
    downloadText(
      templateFileName(t.name),
      buildTemplateFile({ name: t.name, html: t.html, css: t.css }),
    );
  }

  function downloadEditor() {
    downloadText(
      templateFileName(name),
      singleFile ? fileContent : buildTemplateFile({ name, html, css }),
    );
  }

  async function handleImportFile(file?: File | null) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseTemplateFile(text);
      if (!parsed.html.trim()) {
        alert('No certificate markup found in this file.');
        return;
      }
      setHtml(parsed.html);
      setCss(parsed.css);
      setFileContent(text);
      setSingleFile(true);
      if (!name.trim() && parsed.name) setName(parsed.name);
    } catch {
      alert('Could not read that HTML file.');
    }
  }

  async function handleSave() {
    const parsed = !visual && singleFile ? parseTemplateFile(fileContent) : null;
    const saveHtml = visual ? visualTpl.html : parsed ? parsed.html : html;
    const saveCss = visual ? visualTpl.css : parsed ? parsed.css : css;
    if (!saveHtml.trim()) {
      alert('The theme has no certificate markup.');
      return;
    }
    const finalName = name.trim() || parsed?.name?.trim() || 'Untitled Certificate';
    const payload: any = { name: finalName, scope, html: saveHtml, css: saveCss, isDefault, isPublished };
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/certificates/templates/${editing.id}` : '/api/certificates/templates', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEditing(null);
        setCreating(false);
        setTemplates(prev => editing ? prev.map(t => (t.id === editing.id ? data.template : t)) : [data.template, ...prev]);
      } else {
        alert(data.error || 'Failed to save template');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDefault(t: Template) {
    const res = await fetch(`/api/certificates/templates/${t.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isDefault: true }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setTemplates(prev => prev.map(x => ({ ...x, isDefault: x.id === t.id })));
    }
  }

  async function handlePublishToggle(t: Template) {
    const next = !t.isPublished;
    const res = await fetch(`/api/certificates/templates/${t.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublished: next }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setTemplates(prev => prev.map(x => (x.id === t.id ? data.template : x)));
    } else {
      alert(data.error || 'Failed to update publishing');
    }
  }

  async function handleDelete(t: Template) {
    const res = await fetch(`/api/certificates/templates/${t.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data.success) {
      setTemplates(prev => prev.filter(x => x.id !== t.id));
    }
  }

  if (!profile.email) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <i className="fas fa-certificate text-qsis text-4xl mb-4"></i>
        <h2 className="text-lg font-bold text-dark-text mb-2">Sign in to manage certificate designs</h2>
        <p className="text-sm text-dark-text2">Upload your own HTML/CSS certificate designs and share them with the IIUC-ARMS community.</p>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh]">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-dark-text flex items-center gap-2">
              <i className="fas fa-palette text-qsis"></i> Certificate Designs
            </h1>
            <p className="text-[0.78rem] text-dark-text2 mt-1 max-w-xl">
              One HTML file holds everything: the certificate markup, its internal CSS, and commented {'{{'}placeholders{'}}'}.
              Download the example to start, or import an existing single-file theme.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={downloadExample} className="rounded-xl border border-dark-border bg-dark-bg2 px-3 py-2 text-[0.75rem] font-semibold text-dark-text2 transition hover:text-qsis hover:border-qsis/40 cursor-pointer">
              <i className="fas fa-download mr-1"></i>Download example.html
            </button>

            <button onClick={openCreate} className="rounded-xl bg-qsis px-4 py-2 text-[0.78rem] font-semibold text-white transition hover:brightness-110 cursor-pointer">
              <i className="fas fa-plus mr-1"></i>New Custom Theme
            </button>
          </div>
        </div>
        <div className="mt-3">
          <Link href="/studio/certificates" className="text-[0.72rem] text-qsis hover:underline no-underline">
            <i className="fas fa-arrow-left mr-1"></i>Back to Certificate Studio
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[0, 1].map(i => (
            <div key={i} className="rounded-2xl border border-dark-border bg-dark-bg2 p-5 animate-pulse">
              <div className="w-12 h-12 rounded-2xl bg-dark-bg3 mb-3"></div>
              <div className="h-4 w-2/3 bg-dark-bg3 rounded mb-2"></div>
              <div className="h-3 w-full bg-dark-bg3 rounded"></div>
            </div>
          ))}
        </div>
      ) : templates.length === 0 ? (
        <div className="text-center py-16 rounded-2xl border border-dashed border-dark-border">
          <i className="fas fa-palette text-dark-text3 text-4xl mb-3 block"></i>
          <h3 className="text-sm font-bold text-dark-text mb-1">No designs yet</h3>
          <p className="text-[0.72rem] text-dark-text2 mb-4">Create your first HTML/CSS certificate design.</p>
          <button onClick={openCreate} className="px-4 py-2 bg-qsis text-white rounded-lg text-sm font-semibold hover:brightness-110 transition">
            <i className="fas fa-plus mr-1"></i>New Custom Theme
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {templates.map(t => (
            <div key={t.id} className="rounded-2xl border border-dark-border bg-dark-bg2 p-5">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex-1 min-w-0">
                  <h3 className="text-[0.9rem] font-bold text-dark-text truncate flex items-center gap-2">
                    <i className="fas fa-certificate text-qsis text-[0.85rem]"></i>{t.name}
                  </h3>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className="text-[0.6rem] px-2 py-0.5 rounded-full bg-dark-bg3 text-dark-text2 font-semibold uppercase">{t.scope}</span>
                    {t.isDefault && <span className="text-[0.6rem] px-2 py-0.5 rounded-full bg-qsis/15 text-qsis font-bold">DEFAULT</span>}
                    {t.isPublished ? <span className="text-[0.6rem] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold"><i className="fas fa-globe mr-1"></i>PUBLIC</span> : <span className="text-[0.6rem] px-2 py-0.5 rounded-full bg-dark-bg3 text-dark-text3 font-semibold">PRIVATE</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => handlePublishToggle(t)} title={t.isPublished ? 'Unpublish (make private)' : 'Publish publicly so other clubs/orgs can use it'} className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${t.isPublished ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30' : 'bg-dark-bg3 text-dark-text2 hover:text-emerald-400 hover:bg-emerald-500/10'}`}>
                    <i className={`fas ${t.isPublished ? 'fa-globe' : 'fa-lock-open'} text-[0.6rem]`}></i>
                  </button>
                  <button onClick={() => handleDefault(t)} title="Set as default" className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis hover:bg-qsis/10 transition-all">
                    <i className="fas fa-star text-[0.6rem]"></i>
                  </button>
                  <button onClick={() => downloadCurrent(t)} title="Download single-file HTML" className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis hover:bg-qsis/10 transition-all">
                    <i className="fas fa-download text-[0.6rem]"></i>
                  </button>
                  <button onClick={() => openVisualEdit(t)} title="Edit in Canva-style visual designer (published HTML designs included)" className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis hover:bg-qsis/10 transition-all">
                    <i className="fas fa-pencil-ruler text-[0.6rem]"></i>
                  </button>
                  <button onClick={() => openEdit(t)} title="Edit current" className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis hover:bg-qsis/10 transition-all">
                    <i className="fas fa-pen text-[0.6rem]"></i>
                  </button>
                  <button onClick={() => handleDelete(t)} title="Delete" className="w-7 h-7 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-red-400 hover:bg-red-500/10 transition-all">
                    <i className="fas fa-trash text-[0.6rem]"></i>
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-dark-border overflow-hidden bg-white">
                <TemplateCertificate template={t} cert={previewCert} />
              </div>
            </div>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => { setCreating(false); setEditing(null); }}>
          <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-6 w-full max-w-6xl shadow-2xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <h3 className="text-lg font-bold text-dark-text">{editing ? 'Edit Current Theme' : 'New Custom Theme'}</h3>
              <button onClick={() => { setCreating(false); setEditing(null); }} className="w-8 h-8 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text3 hover:text-dark-text cursor-pointer border-none transition-colors">
                <i className="fas fa-times text-[0.8rem]"></i>
              </button>
            </div>
            {creating && createStep === 'choice' ? (
              <div className="py-4">
                <p className="text-center text-sm text-dark-text2 mb-5">How do you want to create this certificate design?</p>
                <div className="grid sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
                  <button type="button" onClick={() => { setCreateStep('edit'); setVisual(false); }}
                    className="rounded-2xl border border-dark-border bg-dark-bg p-6 text-left hover:border-qsis/60 hover:bg-dark-bg3 transition cursor-pointer group">
                    <span className="w-12 h-12 rounded-2xl bg-sky-500/15 flex items-center justify-center mb-3"><i className="fas fa-code text-sky-400 text-xl"></i></span>
                    <span className="block text-base font-bold text-dark-text group-hover:text-qsis transition">HTML / CSS Editor</span>
                    <span className="block text-xs text-dark-text2 mt-1">Code panel — write the certificate markup &amp; CSS yourself, import a single-file theme, download the example.</span>
                  </button>
                  <button type="button" onClick={() => { setCreateStep('edit'); startBlankVisualTheme(); setVisual(true); setVisualFullscreen(true); }}
                    className="rounded-2xl border-2 border-qsis bg-qsis/10 p-6 text-left hover:bg-qsis/20 transition cursor-pointer group relative">
                    <span className="absolute top-3 right-3 text-[0.6rem] font-bold px-2 py-0.5 rounded-full bg-qsis text-white">RECOMMENDED</span>
                    <span className="w-12 h-12 rounded-2xl bg-qsis/20 flex items-center justify-center mb-3"><i className="fas fa-pencil-ruler text-qsis text-xl"></i></span>
                    <span className="block text-base font-bold text-dark-text">Visual Editor (Canva-style)</span>
                    <span className="block text-xs text-dark-text2 mt-1">Full-window panel — click any text on the certificate and type. Blank canvas pre-wired with recipient name, event, dates, certificate ID, QR &amp; signatories. No code needed.</span>
                  </button>
                </div>
                <p className="text-center mt-5">
                  <button type="button" onClick={() => { setCreating(false); setEditing(null); }} className="text-xs text-dark-text3 hover:text-dark-text bg-transparent border-none cursor-pointer">Cancel</button>
                </p>
              </div>
            ) : (
            <>
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <button onClick={downloadExample} className="rounded-lg border border-dark-border bg-dark-bg px-3 py-1.5 text-[0.7rem] font-semibold text-dark-text2 hover:text-qsis hover:border-qsis/40 transition cursor-pointer">
                <i className="fas fa-file-code mr-1"></i>Download example.html
              </button>
              <label className="rounded-lg border border-dark-border bg-dark-bg px-3 py-1.5 text-[0.7rem] font-semibold text-dark-text2 hover:text-qsis hover:border-qsis/40 transition cursor-pointer">
                <i className="fas fa-file-import mr-1"></i>Import HTML file
                <input
                  type="file"
                  accept=".html,.htm,text/html"
                  className="hidden"
                  onChange={e => {
                    handleImportFile(e.target.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
              {(editing || creating) && (
                <button onClick={downloadEditor} className="rounded-lg border border-dark-border bg-dark-bg px-3 py-1.5 text-[0.7rem] font-semibold text-dark-text2 hover:text-qsis hover:border-qsis/40 transition cursor-pointer">
                  <i className="fas fa-download mr-1"></i>Download current .html
                </button>
              )}
              <span className="text-[0.65rem] text-dark-text3">
                Single file = markup + internal CSS + attribute guide.
              </span>
            </div>
            <div className={visual ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 lg:grid-cols-2 gap-4"}>
              <div className="space-y-3">
                <div>
                  <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Design Name *</label>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis" />
                </div>
                <div>
                  <GoogleFontSelect
                    label="Recipient name font (used by {{nameFont}} token or your CSS)"
                    value={nameFont}
                    onChange={family => setNameFont(family || 'Dynalight')}
                    placeholder="Search all Google Fonts..."
                    defaultLabel="Dynalight (default)"
                  />
                  <p className="text-[0.6rem] text-dark-text3 mt-1">
                    Use <code className="text-qsis">{'{{nameFont}}'}</code> in your CSS, e.g. <code className="text-qsis">font-family: &apos;{`{{nameFont}}`}&apos;, cursive;</code>. Any font named in <code className="text-qsis">font-family</code> is loaded automatically too.
                  </p>
                </div>
                <div>
                  <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Scope</label>
                  <select value={scope} onChange={e => setScope(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis">
                    <option value="global">Global</option>
                    <option value="club">Club</option>
                    <option value="studio">Studio</option>
                    <option value="contributor">Contributor</option>
                  </select>
                </div>
                <div className="rounded-lg border border-dark-border bg-dark-bg p-3">
                  <label className="text-[0.68rem] text-dark-text2 font-semibold">Preview as organization</label>
                  <div className="flex items-center gap-2 mt-2">
                    <select
                      value={previewClubSlug}
                      onChange={e => setPreviewClubSlug(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-[0.72rem] outline-none focus:border-qsis"
                    >
                      <option value="">QSIS Club (default organization)</option>
                      {clubs.map((c: any) => (
                        <option key={c.slug} value={c.slug}>{c.name}</option>
                      ))}
                      <option value="__other__">Other (custom issuer)…</option>
                    </select>
                    <div className="w-10 h-10 rounded-lg border border-dark-border bg-white flex items-center justify-center overflow-hidden shrink-0" title={previewOrgName}>
                      <img src={previewCert.organizationLogo} alt="" className="max-w-full max-h-full object-contain p-0.5" />
                    </div>
                  </div>
                  {isOtherIssuer ? (
                    <div className="mt-3 space-y-2">
                      <div>
                        <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Custom issuer name</label>
                        <input type="text" value={customIssuerName} onChange={e => setCustomIssuerName(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-[0.75rem] outline-none focus:border-qsis"
                          placeholder="e.g. CSE Batch 2024 · Ramadan Grand Iftar" />
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="shrink-0 px-2.5 py-2 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer">
                          <i className="fas fa-upload mr-1"></i>{customLogo ? 'Replace logo' : 'Upload logo'}
                          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                            onChange={e => { handlePreviewLogo(e.target.files?.[0]); e.currentTarget.value = ''; }} />
                        </label>
                        {customLogo && (
                          <button type="button" onClick={() => setCustomLogo('')}
                            className="text-[0.62rem] text-qsis hover:underline cursor-pointer bg-transparent border-none">
                            Clear custom logo
                          </button>
                        )}
                        <span className="text-[0.62rem] text-dark-text3">Non-club issuers (batch, event committee…) — name + logo you give are used directly.</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[0.6rem] text-dark-text3 mt-1.5">
                      Showing <span className="font-semibold text-dark-text2">{previewOrgName}</span> with its own logo — pick another club/org above, or <button type="button" onClick={() => setPreviewClubSlug('__other__')} className="text-qsis hover:underline cursor-pointer bg-transparent border-none p-0 text-[0.6rem]">Other</button> for a custom issuer.
                    </p>
                  )}
                  <label className="flex items-center gap-2 text-[0.72rem] text-dark-text2 mt-3 cursor-pointer">
                    <input type="checkbox" checked={showUniLogo} onChange={e => setShowUniLogo(e.target.checked)} className="accent-qsis" />
                    <span>Include university (IIUC) logo — {'{{universityLogo}}'} (on by default)</span>
                  </label>
                  <div className="mt-3">
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Multi-club logos (shown serially in a bordered strip via {'{{organizationLogosHtml}}'})</label>
                    <label className="inline-flex px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer">
                      <i className="fas fa-images mr-1"></i>Add logos
                      <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden"
                        onChange={e => { handleExtraLogos(e.target.files); e.currentTarget.value = ''; }} />
                    </label>
                    {extraLogos.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {extraLogos.map((u, idx) => (
                          <span key={idx} className="relative w-9 h-9 rounded-lg border border-dark-border bg-white overflow-hidden inline-flex">
                            <img src={u} alt="" className="max-w-full max-h-full object-contain p-0.5 m-auto" />
                            <button type="button" onClick={() => setExtraLogos(prev => prev.filter((_, j) => j !== idx))}
                              className="absolute -top-0 -right-0 w-4 h-4 bg-red-500 text-white text-[0.5rem] flex items-center justify-center rounded-bl cursor-pointer border-none">
                              <i className="fas fa-times"></i>
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-dark-border bg-dark-bg p-1">
                  <button
                    type="button"
                    onClick={() => { setVisual(false); setMode(false); }}
                    className={`flex-1 rounded-md px-2 py-1.5 text-[0.68rem] font-semibold transition cursor-pointer border-none ${!visual && !singleFile ? 'bg-qsis text-white' : 'bg-transparent text-dark-text2 hover:text-dark-text'}`}
                  >
                    <i className="fas fa-code mr-1"></i>HTML + CSS
                  </button>
                  <button
                    type="button"
                    onClick={() => { setVisual(false); setMode(true); }}
                    className={`flex-1 rounded-md px-2 py-1.5 text-[0.68rem] font-semibold transition cursor-pointer border-none ${!visual && singleFile ? 'bg-qsis text-white' : 'bg-transparent text-dark-text2 hover:text-dark-text'}`}
                  >
                    <i className="fas fa-file-code mr-1"></i>Single .html file
                  </button>
                  <button
                    type="button"
                    onClick={() => { setVisual(true); setVisualFullscreen(true); }}
                    className={`flex-1 rounded-md px-2 py-1.5 text-[0.68rem] font-semibold transition cursor-pointer border-none ${visual ? 'bg-qsis text-white' : 'bg-transparent text-dark-text2 hover:text-dark-text'}`}
                  >
                    <i className="fas fa-pencil-ruler mr-1"></i>Visual Designer
                  </button>
                </div>
                {visual ? (
                  <button type="button" onClick={() => setVisualFullscreen(true)}
                    className="w-full rounded-xl border-2 border-dashed border-qsis/50 bg-qsis/5 p-5 text-center hover:bg-qsis/10 transition cursor-pointer group">
                    <i className="fas fa-pencil-ruler text-qsis text-2xl mb-2 block"></i>
                    <span className="block text-sm font-bold text-dark-text">Open Full-Screen Visual Editor</span>
                    <span className="block text-[0.7rem] text-dark-text2 mt-1">Canva-style panel — click any text on the certificate and type. Blank canvas with name, event, dates, ID, QR &amp; signatories pre-wired.</span>
                  </button>
                ) : singleFile ? (
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">
                      Complete HTML file (includes internal {'<style>'} CSS)
                    </label>
                    <textarea value={fileContent} onChange={e => setFileContent(e.target.value)} rows={18} spellCheck={false}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs font-mono outline-none focus:border-qsis resize-y" />
                    <p className="text-[0.62rem] text-dark-text3 mt-1">
                      Save parses this one file into markup + CSS automatically. Comments are kept for reference.
                    </p>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">HTML</label>
                      <textarea value={html} onChange={e => setHtml(e.target.value)} rows={10} spellCheck={false}
                        className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs font-mono outline-none focus:border-qsis resize-y" />
                    </div>
                    <div>
                      <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">CSS</label>
                      <textarea value={css} onChange={e => setCss(e.target.value)} rows={8} spellCheck={false}
                        className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs font-mono outline-none focus:border-qsis resize-y" />
                    </div>
                  </>
                )}
                <details className="rounded-lg border border-dark-border bg-dark-bg p-2">
                  <summary className="text-[0.72rem] font-semibold text-dark-text2 cursor-pointer">
                    Available inputs / placeholders ({CERT_TEMPLATE_ATTRIBUTES.length}) - click to insert
                  </summary>
                  <div className="mt-2 max-h-48 overflow-y-auto divide-y divide-dark-border/40">
                    {CERT_TEMPLATE_ATTRIBUTES.map(a => (
                      <div key={a.key} className="py-1.5 flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() => insertAttribute(a.key)}
                          title={`Insert {{${a.key}}}`}
                          className="shrink-0 px-1.5 py-0.5 rounded bg-dark-bg3 text-[0.6rem] font-mono text-qsis hover:bg-qsis/10 cursor-pointer border-none"
                        >{`{{${a.key}}}`}</button>
                        <div className="min-w-0">
                          <div className="text-[0.62rem] font-semibold text-dark-text2">{a.label}</div>
                          <div className="text-[0.6rem] text-dark-text3 leading-snug">{a.description}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
                <label className="flex items-center gap-2 text-[0.75rem] text-dark-text2">
                  <input type="checkbox" checked={isDefault} onChange={e => setIsDefault(e.target.checked)} className="accent-qsis" />
                  Set as default for this scope
                </label>
                <label className="flex items-center gap-2 text-[0.75rem] text-dark-text2">
                  <input type="checkbox" checked={isPublished} onChange={e => setIsPublished(e.target.checked)} className="accent-emerald-500" />
                  <span><i className="fas fa-globe text-emerald-400 mr-1"></i>Publish publicly — any club/org can browse &amp; use this design</span>
                </label>
              </div>
              <div className={visual ? "hidden" : "rounded-2xl border border-dark-border bg-white p-3 overflow-hidden"}>
                <TemplateCertificate template={{ html: effectiveHtml, css: effectiveCss }} cert={previewCert} />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => { setCreating(false); setEditing(null); }} className="flex-1 px-3 py-2.5 rounded-lg border border-dark-border text-dark-text2 text-sm font-semibold hover:bg-dark-bg3 transition">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="flex-1 px-3 py-2.5 rounded-lg bg-qsis text-white text-sm font-semibold hover:brightness-110 transition disabled:opacity-50">
                <i className="fas fa-save mr-1"></i>Save Design
              </button>
            </div>
            </>
            )}
          </div>
        </div>
      )}

      {visualFullscreen && (creating || editing) && (
        <div className="fixed inset-0 z-[80] bg-dark-bg flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-dark-border flex-wrap shrink-0">
            <span className="text-sm font-bold text-dark-text"><i className="fas fa-pencil-ruler text-qsis mr-2"></i>Visual Editor</span>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Design name *"
              className="px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis w-56" />
            <select value={scope} onChange={e => setScope(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis">
              <option value="global">Global</option>
              <option value="club">Club</option>
              <option value="studio">Studio</option>
              <option value="contributor">Contributor</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-dark-text2 cursor-pointer">
              <input type="checkbox" checked={isPublished} onChange={e => setIsPublished(e.target.checked)} className="accent-emerald-500" />
              <span><i className="fas fa-globe text-emerald-400 mr-1"></i>Publish publicly</span>
            </label>
            <span className="flex-1"></span>
            <button onClick={() => setVisualFullscreen(false)}
              className="px-3.5 py-2 rounded-lg border border-dark-border text-dark-text2 text-xs font-semibold hover:text-dark-text transition cursor-pointer bg-dark-bg2">
              <i className="fas fa-compress mr-1"></i>Back to editor
            </button>
            <button onClick={handleSave} disabled={saving}
              className="px-4 py-2 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
              {saving ? <><i className="fas fa-spinner fa-spin mr-1"></i>Saving…</> : <><i className="fas fa-save mr-1"></i>Save Design</>}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <VisualCertEditor theme={visualTheme} onChange={setVisualTheme} cert={previewCert} onBlank={startBlankVisualTheme} />
          </div>
        </div>
      )}
    </div>
  );
}
