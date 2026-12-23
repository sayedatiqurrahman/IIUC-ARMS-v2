'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import Link from 'next/link';
import { downloadCertPDF, generateBulkCertPDF, CertPDFData } from '@/lib/club-cert-pdf';
import { CertSignatory, CertTheme, DEFAULT_THEME } from '@/lib/cert-theme';
import { useAppStore } from '@/lib/store';
import type { TemplateCertificateHandle } from '@/components/certificates/TemplateCertificate';
import TemplateCertificate from '@/components/certificates/TemplateCertificate';
import { parseSpreadsheetFile, mapCertificateRows, downloadCsvTemplate } from '@/lib/spreadsheet';
import CertFormBuilder from '@/components/certificates/CertFormBuilder';
import VisualCertEditor from '@/components/certificates/VisualCertEditor';
import { buildVisualTemplate } from '@/lib/cert-template';
import { normalizeUniversityId } from '@/lib/utils';

interface CertRow {
  memberName: string;
  universityId: string;
  department: string;
  session: string;
  post: string;
  eventName: string;
  servicePeriod: string;
  eventId?: string;
}

const defaultSignatories: CertSignatory[] = [
  { name: '', designation: '', title: 'President' },
  { name: '', designation: '', title: 'Chairman' },
];


function LazyTemplatePreview({ template, cert }: { template: any; cert: any }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const memoCert = useMemo(() => cert, [template?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ob = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { setVisible(true); ob.disconnect(); }
    }, { rootMargin: '400px' });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ height: 150 }} className="bg-white">
      {visible ? (
        <div style={{ transform: 'scale(0.3)', transformOrigin: 'top left', width: 1123 }}>
          <TemplateCertificate template={template} cert={memoCert} />
        </div>
      ) : (
        <div className="h-full w-full animate-pulse bg-neutral-200" />
      )}
    </div>
  );
}

export default function StudioOrgDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const profile = useAppStore(s => s.profile);
  const [slug, setSlug] = useState('');
  const [org, setOrg] = useState<any>(null);
  const [certs, setCerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'events' | 'issue' | 'issued' | 'requests' | 'team' | 'settings'>('events');
  const [search, setSearch] = useState('');

  const [rows, setRows] = useState<CertRow[]>([{ memberName: '', universityId: '', department: '', session: '', post: '', eventName: '', servicePeriod: '' }]);
  const [signatories, setSignatories] = useState<CertSignatory[]>(defaultSignatories);
  const [selectedTheme, setSelectedTheme] = useState<CertTheme>(DEFAULT_THEME);
  const [issuing, setIssuing] = useState(false);
  const [issued, setIssued] = useState<any[]>([]);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  const [editingCert, setEditingCert] = useState<any>(null);
  const [certDraft, setCertDraft] = useState({ memberName: '', universityId: '', department: '', session: '', post: '', eventName: '', servicePeriod: '' });
  const [editCertSaving, setEditCertSaving] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [requests, setRequests] = useState<any[]>([]);
  const [formEnabled, setFormEnabled] = useState(false);
  const [importingFile, setImportingFile] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [members, setMembers] = useState<any[]>([]);
  const [myRole, setMyRole] = useState<string | null>(null);
  const [canAdminister, setCanAdminister] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'admin' | 'moderator'>('moderator');
  const [builderEventId, setBuilderEventId] = useState('');
  const [requestEventFilter, setRequestEventFilter] = useState('');
  const [orgSettingsOpen, setOrgSettingsOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [evSetTitle, setEvSetTitle] = useState('');
  const [evSetDate, setEvSetDate] = useState('');
  const [evSetDesc, setEvSetDesc] = useState('');
  const [eventDesignCtx, setEventDesignCtx] = useState<{ evId: string; title: string; eventDate: string; description: string } | null>(null);
  const [eventDraftTheme, setEventDraftTheme] = useState<any>(null);
  const [savingEventDesign, setSavingEventDesign] = useState(false);
  const [eventSearch, setEventSearch] = useState('');
  const [isArmsAdmin, setIsArmsAdmin] = useState(false);
  const [setupDesc, setSetupDesc] = useState('');
  const [setupType, setSetupType] = useState('batch');
  const [setupDismissed, setSetupDismissed] = useState(false);
  const setupLogoRef = useRef<HTMLInputElement | null>(null);
  const [settingsName, setSettingsName] = useState('');
  const [settingsDesc, setSettingsDesc] = useState('');
  const [settingsType, setSettingsType] = useState('batch');
  const [settingsSlug, setSettingsSlug] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const bulkFileRef = useRef<HTMLInputElement | null>(null);
  const sigFileRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isOwner = org?.createdBy === profile.email;

  useEffect(() => {
    params.then(async p => {
      setSlug(p.slug);
      try {
        const [orgRes, themeRes, templatesRes, eventsRes, requestsRes, membersRes] = await Promise.all([
          fetch(`/api/studio/certificates/orgs/${p.slug}`),
          fetch(`/api/studio/certificates/orgs/${p.slug}/theme`).catch(() => null),
          fetch('/api/certificates/templates').catch(() => null),
          fetch(`/api/studio/certificates/orgs/${p.slug}/events`).catch(() => null),
          fetch(`/api/studio/certificates/orgs/${p.slug}/requests`).catch(() => null),
          fetch(`/api/studio/certificates/orgs/${p.slug}/members`).catch(() => null),
        ]);
        const orgData = await orgRes.json();
        setOrg(orgData.org);
        setCerts(orgData.org?.certificates || []);
        setSelectedTemplateId(orgData.org?.templateId || null);
        setFormEnabled(!!orgData.org?.formEnabled);
        setSetupDesc(orgData.org?.description || '');
        setSetupType(orgData.org?.type || 'batch');
        setSettingsName(orgData.org?.name || '');
        setSettingsDesc(orgData.org?.description || '');
        setSettingsType(orgData.org?.type || 'batch');
        setSettingsSlug(orgData.org?.slug || '');
        try {
          const tp = new URLSearchParams(window.location.search).get('tab');
          if (tp === 'settings' || tp === 'team') setOrgSettingsOpen(true);
          else if (tp && ['events', 'issue', 'issued', 'requests'].includes(tp)) setTab(tp as any);
        } catch {}
        if (templatesRes?.ok) { const td = await templatesRes.json(); if (Array.isArray(td.templates)) setTemplates(td.templates); }
        if (eventsRes?.ok) { const ed = await eventsRes.json(); if (Array.isArray(ed.events)) setEvents(ed.events); }
        if (requestsRes?.ok) { const rd = await requestsRes.json(); if (Array.isArray(rd.requests)) setRequests(rd.requests); }
        if (membersRes?.ok) { const md = await membersRes.json(); if (Array.isArray(md.members)) setMembers(md.members); setMyRole(md.myRole || null); setCanAdminister(!!md.canAdminister); setIsArmsAdmin(!!md.isArmsAdmin); }
        if (themeRes && themeRes.ok) {
          const savedTheme = await themeRes.json();
          if (savedTheme.theme) {
            setSelectedTheme(prev => ({
              ...prev,
              ...savedTheme.theme,
              colors: { ...prev.colors, ...(savedTheme.theme.colors || {}) },
              design: {
                ...(prev.design || {}),
                ...(savedTheme.theme.design || {}),
                fonts: {
                  ...(prev.design?.fonts || {}),
                  ...(savedTheme.theme.design?.fonts || {}),
                },
              },
            }));
          }
        }
      } catch {}
      setLoading(false);
    });
  }, []);

  function updateRow(i: number, field: keyof CertRow, value: string) {
    setRows(prev => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
  }

  function addRow() {
    setRows(prev => [...prev, { memberName: '', universityId: '', department: '', session: '', post: '', eventName: '', servicePeriod: '' }]);
  }

  function removeRow(i: number) {
    if (rows.length <= 1) return;
    setRows(prev => prev.filter((_, idx) => idx !== i));
  }

  function updateSignatory(i: number, field: keyof CertSignatory, value: string) {
    setSignatories(prev => prev.map((s, idx) => idx === i ? { ...s, [field]: value } : s));
  }

  function addSignatory() {
    setSignatories(prev => [...prev, { name: '', designation: '', title: '' }]);
  }

  function removeSignatory(i: number) {
    if (signatories.length <= 1) return;
    setSignatories(prev => prev.filter((_, idx) => idx !== i));
  }

  async function saveOrgSettings(patch: { templateId?: string | null; formEnabled?: boolean }) {
    try {
      await fetch(`/api/studio/certificates/orgs/${slug}/theme`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
    } catch {}
  }

  function selectTemplate(t: any | null) {
    const id = t?.id || null;
    setSelectedTemplateId(id);
    saveOrgSettings({ templateId: id });
  }

  async function handleCreateEvent() {
    if (!newEventTitle.trim()) return;
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newEventTitle.trim(), eventDate: newEventDate || undefined }),
      });
      const data = await res.json();
      if (data.success) {
        setEvents(prev => [data.event, ...prev]);
        setNewEventTitle(''); setNewEventDate('');
      } else alert(data.error || 'Failed to create event');
    } catch { alert('Network error'); }
  }

  function selectEvent(evId: string) {
    setSelectedEventId(evId);
    setRequestEventFilter(evId);
    const ev = events.find(e => e.id === evId);
    setRows(prev => prev.map(r => ({ ...r, eventId: evId || undefined, eventName: ev ? ev.title : r.eventName })));
  }

  function enterEvent(evId: string) {
    selectEvent(evId);
    setTab('issue');
  }

  async function toggleEventForm(ev: any) {
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/events`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ev.id, formEnabled: !ev.formEnabled }),
      });
      const data = await res.json();
      if (data.success) setEvents(prev => prev.map(x => x.id === ev.id ? data.event : x));
    } catch {}
  }

  async function toggleOrgForm() {
    const next = !formEnabled;
    setFormEnabled(next);
    await saveOrgSettings({ formEnabled: next });
  }

  async function reviewRequest(reqRow: any, action: 'approve' | 'reject') {
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/requests`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: reqRow.id, action }),
      });
      const data = await res.json();
      if (data.success) {
        setRequests(prev => prev.map(r => r.id === reqRow.id ? data.request : r));
        if (data.certificate) setCerts(prev => [data.certificate, ...prev]);
      } else alert(data.error || 'Failed to review request');
    } catch { alert('Network error'); }
  }

  function downloadCertsCsv(list: any[]) {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = 'certificateId,memberName,universityId,department,session,post,eventName,servicePeriod,issuedAt';
    const lines = list.map(c => [c.certificateId, c.memberName, c.universityId, c.department, c.session, c.post, c.eventName, c.servicePeriod, c.issuedAt].map(esc).join(','));
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `certificates-${slug}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleSigUpload(i: number, file?: File | null) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      setSignatories(prev => prev.map((sg, idx) => idx === i ? { ...sg, signatureUrl: dataUrl } : sg));
    };
    reader.readAsDataURL(file);
  }

  async function handleBulkFile(file?: File | null) {
    if (!file) return;
    setImportingFile(true);
    setImportMsg('');
    try {
      let parsed: any[] = [];
      if (/\.json$/i.test(file.name)) {
        const text = await file.text();
        const json = JSON.parse(text);
        const arr = Array.isArray(json) ? json : json.certificates || json.rows || [];
        parsed = arr.map((r: any) => ({
          memberName: r.memberName || r.name || r.fullName || '',
          universityId: r.universityId || r.id || '',
          department: r.department || r.dept || '',
          session: r.session || '',
          post: r.post || r.role || '',
          servicePeriod: r.servicePeriod || '',
          eventName: r.eventName || '',
          email: r.email || '',
        }));
      } else {
        const matrix = await parseSpreadsheetFile(file);
        parsed = mapCertificateRows(matrix);
      }
      if (parsed.length === 0) {
        setImportMsg('No rows found. Use the template columns: memberName, universityId, department, session, post, servicePeriod, eventName, email.');
        return;
      }
      const evTitle = selectedEventId ? (events.find(e => e.id === selectedEventId)?.title || '') : '';
      const imported: CertRow[] = parsed.map((r: any) => ({
        memberName: r.memberName,
        universityId: normalizeUniversityId(r.universityId),
        department: r.department || '',
        session: r.session || '',
        post: r.post || '',
        eventName: r.eventName || evTitle,
        servicePeriod: r.servicePeriod || '',
        eventId: selectedEventId || undefined,
      }));
      setRows(prev => {
        const nonEmpty = prev.filter(r => r.memberName.trim() || r.universityId.trim());
        return nonEmpty.length === 0 ? imported : [...nonEmpty, ...imported];
      });
      setImportMsg(`Imported ${imported.length} row(s) from ${file.name}. Review below, then issue.`);
    } catch (e: any) {
      setImportMsg(`Could not read file: ${e?.message || 'unknown error'}`);
    } finally {
      setImportingFile(false);
      if (bulkFileRef.current) bulkFileRef.current.value = '';
    }
  }

  const templatePreviewCert = () => ({
    certificateId: 'IIUC-STUDIO-PREVIEW',
    memberName: 'Recipient Name',
    universityId: 'C243155',
    department: 'Computer Science & Engineering',
    session: '2022-2023',
    post: 'Participant',
    eventName: selectedEventId ? (events.find(e => e.id === selectedEventId)?.title || '') : 'Event Name',
    servicePeriod: '2024-2025',
    organization: org?.name || slug,
    organizationLogo: org?.logoUrl || '/qsis-logo.jpg',
    universityLogo: '/iiuc-logo.png',
    issuedBy: org?.name || slug,
    issuedAt: new Date().toISOString(),
    signatories: signatories.filter(sg => sg.name.trim()),
  });

  async function loadMembers() {
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/members`);
      if (res.ok) { const d = await res.json(); setMembers(d.members || []); setMyRole(d.myRole || null); setCanAdminister(!!d.canAdminister); }
    } catch {}
  }

  async function addMember() {
    const email = newMemberEmail.trim().toLowerCase();
    if (!email) return;
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/members`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role: newMemberRole }),
      });
      const d = await res.json();
      if (d.success) { setNewMemberEmail(''); await loadMembers(); }
      else alert(d.error || 'Failed to add member');
    } catch { alert('Network error'); }
  }

  async function changeMemberRole(email: string, role: 'admin' | 'moderator') {
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/members`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role }),
      });
      const d = await res.json();
      if (d.success) setMembers(prev => prev.map(m => m.email === email ? { ...m, role: d.member.role } : m));
      else alert(d.error || 'Failed to update role');
    } catch { alert('Network error'); }
  }

  async function removeMember(email: string) {
    if (!confirm(`Remove ${email} from this organization's team?`)) return;
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/members?email=${encodeURIComponent(email)}`, { method: 'DELETE' });
      const d = await res.json();
      if (d.success) setMembers(prev => prev.filter(m => m.email !== email));
      else alert(d.error || 'Failed to remove member');
    } catch { alert('Network error'); }
  }

  const [logoUploading, setLogoUploading] = useState(false);
  const orgLogoRef = useRef<HTMLInputElement | null>(null);
  const htmlCertRef = useRef<TemplateCertificateHandle | null>(null);
  const htmlDownloadingRef = useRef(false);
  const [htmlQueue, setHtmlQueue] = useState<any[]>([]);

  async function handleOrgLogo(file?: File | null) {
    if (!file) return;
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append('logo', file);
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/logo`, { method: 'POST', body: fd });
      const d = await res.json();
      if (d.success && d.logoUrl) setOrg((o: any) => ({ ...(o || {}), logoUrl: d.logoUrl }));
      else alert(d.error || 'Logo upload failed');
    } catch { alert('Logo upload failed'); }
    setLogoUploading(false);
    if (orgLogoRef.current) orgLogoRef.current.value = '';
  }

  function htmlCertFromCert(cert: any) {
    let sigs: any[] = [];
    try { sigs = typeof cert.signatories === 'string' ? JSON.parse(cert.signatories) : (cert.signatories || []); } catch {}
    if (!sigs || sigs.length === 0) sigs = signatories.filter(sg => sg.name.trim());
    return {
      certificateId: cert.certificateId,
      memberName: cert.memberName,
      universityId: cert.universityId,
      department: cert.department,
      session: cert.session || '',
      post: cert.post || '',
      eventName: cert.eventName || '',
      servicePeriod: cert.servicePeriod || '',
      organization: org?.name || slug,
      organizationLogo: org?.logoUrl || '/qsis-logo.jpg',
      universityLogo: '/iiuc-logo.png',
      issuedBy: org?.name || slug,
      issuedAt: cert.issuedAt || new Date().toISOString(),
      signatories: sigs,
    };
  }

  const downloadTemplateFor = (cert: any) => templates.find(t => t.id === (cert?.templateId || selectedTemplateId)) || null;

  const htmlDownloadingRefState = htmlQueue[0] || null;
  const htmlTemplateForQueue = htmlDownloadingRefState ? downloadTemplateFor(htmlDownloadingRefState) : null;

  function downloadCertSmart(cert: any) {
    if (downloadTemplateFor(cert)) setHtmlQueue(q => [...q, cert]);
    else downloadCertPDF(toCertPDFData(cert));
  }

  // Sequentially render queued HTML-template certificates to PDF.
  useEffect(() => {
    const cert = htmlQueue[0];
    if (!cert) return;
    if (!htmlTemplateForQueue || !htmlCertRef.current) {
      if (!htmlDownloadingRef.current) {
        htmlDownloadingRef.current = true;
        downloadCertPDF(toCertPDFData(cert)).catch(() => {}).finally(() => {
          htmlDownloadingRef.current = false;
          setHtmlQueue(q => q.slice(1));
        });
      }
      return;
    }
    if (htmlDownloadingRef.current) return;
    htmlDownloadingRef.current = true;
    htmlCertRef.current.downloadPdf(`certificate-${cert.certificateId}.pdf`)
      .catch(() => {})
      .finally(() => {
        htmlDownloadingRef.current = false;
        setHtmlQueue(q => q.slice(1));
      });
  }, [htmlQueue, htmlTemplateForQueue]);

  async function handleDeleteEvent(ev: any) {
    if (!confirm('Delete the event "' + ev.title + '"? Certificates already issued keep the printed event name; forms built under this event will be removed.')) return;
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/events?id=${encodeURIComponent(ev.id)}`, { method: 'DELETE' });
      const d = await res.json();
      if (d.success) {
        setEvents(prev => prev.filter(e => e.id !== ev.id));
        if (selectedEventId === ev.id) selectEvent('');
      } else alert(d.error || 'Failed to delete event');
    } catch { alert('Network error'); }
  }

  async function handleDeleteCert(cert: any) {
    if (!confirm('Delete certificate ' + cert.certificateId + ' (' + cert.memberName + ')? This cannot be undone.')) return;
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/certificates?certificateId=${encodeURIComponent(cert.certificateId)}`, { method: 'DELETE' });
      const d = await res.json();
      if (d.success) setCerts(prev => prev.filter(c => c.certificateId !== cert.certificateId));
      else alert(d.error || 'Failed to delete certificate');
    } catch { alert('Network error'); }
  }

  async function handleDeleteOrg() {
    const typed = window.prompt('Delete organization "' + (org?.name || '') + '" permanently? All its certificates, events, forms and submissions will be removed. Type the organization name to confirm:');
    if (typed === null) return;
    if (typed.trim() !== org?.name) { alert('Name did not match — organization not deleted.'); return; }
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}`, { method: 'DELETE' });
      const d = await res.json();
      if (d.success) window.location.href = '/studio/certificates';
      else alert(d.error || 'Failed to delete organization');
    } catch { alert('Network error'); }
  }

  async function saveOrgSetup() {
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: setupDesc.trim() || null, type: setupType }),
      });
      const d = await res.json();
      if (d.success) {
        setOrg((o: any) => ({ ...(o || {}), description: setupDesc.trim() || null, type: setupType }));
        setSetupDismissed(true);
      } else alert(d.error || 'Failed to save setup');
    } catch { alert('Network error'); }
  }

  async function saveOrgSettingsFull() {
    if (!settingsName.trim()) { alert('Organization name is required'); return; }
    setSavingSettings(true);
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: settingsName.trim(), type: settingsType, description: settingsDesc.trim() || null, slug: settingsSlug.trim().toLowerCase() || undefined }),
      });
      const d = await res.json();
      if (d.success) {
        setOrg((o: any) => ({ ...(o || {}), name: settingsName.trim(), type: settingsType, description: settingsDesc.trim() || null, slug: d.slug || settingsSlug.trim().toLowerCase() }));
        if (d.slug && d.slug !== slug) {
          window.location.href = `/studio/certificates/org/${d.slug}?tab=settings`;
          return;
        }
        alert('Organization settings saved.');
      } else alert(d.error || 'Failed to save settings (owner/admin only)');
    } catch { alert('Network error'); }
    setSavingSettings(false);
  }

  function openEventDesign(ev: any) {
    let theme: any = { ...selectedTheme };
    try {
      if (ev.theme) {
        const parsed = JSON.parse(ev.theme);
        theme = { ...theme, ...parsed, colors: { ...theme.colors, ...(parsed.colors || {}) }, design: parsed.design || theme.design };
      }
    } catch {}
    setEventDraftTheme(theme);
    setEventDesignCtx({ evId: ev.id, title: ev.title || '', eventDate: ev.eventDate || '', description: ev.description || '' });
  }

  async function saveEventDesign(publish: boolean) {
    if (!eventDesignCtx || !eventDraftTheme) return;
    setSavingEventDesign(true);
    try {
      const themeJson = JSON.stringify(eventDraftTheme);
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/events`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: eventDesignCtx.evId, title: eventDesignCtx.title.trim(), eventDate: eventDesignCtx.eventDate || null, description: eventDesignCtx.description.trim() || null, theme: themeJson }),
      });
      const d = await res.json();
      if (!d.success) { alert(d.error || 'Failed to save event design'); setSavingEventDesign(false); return; }
      setEvents(prev => prev.map(e => e.id === eventDesignCtx.evId ? d.event : e));
      if (publish) {
        const tpl = buildVisualTemplate(eventDraftTheme);
        const existingTplId = (eventDraftTheme as any)._publishedTemplateId as string | undefined;
        let pd: any;
        if (existingTplId) {
          const pres = await fetch(`/api/certificates/templates/${existingTplId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: `${org?.name || slug} — ${eventDesignCtx.title}`, html: tpl.html, css: tpl.css, isPublished: true }),
          });
          pd = await pres.json();
        } else {
          const pres = await fetch('/api/certificates/templates', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: `${org?.name || slug} — ${eventDesignCtx.title}`, scope: 'studio', html: tpl.html, css: tpl.css, isPublished: true }),
          });
          pd = await pres.json();
          if (pd.success && pd.template?.id) {
            const withId = { ...eventDraftTheme, _publishedTemplateId: pd.template.id };
            setEventDraftTheme(withId);
            await fetch(`/api/studio/certificates/orgs/${slug}/events`, {
              method: 'PATCH', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: eventDesignCtx.evId, theme: JSON.stringify(withId) }),
            }).catch(() => {});
          }
        }
        if (!pd.success) alert(pd.error || 'Saved to event, but publishing failed');
        else alert('Event design saved and published — already-issued certificates of this event now use the updated design.');
      } else {
        alert('Event certificate design saved — it now applies only to this event.');
      }
      setEventDesignCtx(null);
    } catch { alert('Network error'); }
    setSavingEventDesign(false);
  }

  function eventThemeFor(cert: any): any {
    const evId = cert?.eventId || selectedEventId;
    const ev = evId ? events.find((e: any) => e.id === evId) : null;
    if (!ev?.theme) return selectedTheme;
    try {
      const parsed = JSON.parse(ev.theme);
      return { ...selectedTheme, ...parsed, colors: { ...selectedTheme.colors, ...(parsed.colors || {}) }, design: parsed.design || selectedTheme.design };
    } catch { return selectedTheme; }
  }

  async function handleIssue() {
    const valid = rows.filter(r => r.memberName.trim() && r.universityId.trim() && r.department.trim());
    if (valid.length === 0) return;
    setIssuing(true);
    try {
      const cleanedSigs = signatories.filter(s => s.name.trim());
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/certificates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          certificates: valid.map(r => ({
            ...r,
            signatories: cleanedSigs.length > 0 ? cleanedSigs : undefined,
            templateId: selectedTemplateId || undefined,
            eventId: r.eventId || selectedEventId || undefined,
          })),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setIssued(data.certificates || []);
        const urls: Record<string, string> = {};
        for (const cert of data.certificates) {
          urls[cert.certificateId] = await QRCode.toDataURL(
            `${typeof window !== 'undefined' ? window.location.origin : 'https://arms.iiuc.net'}/certificate/preview/${cert.certificateId}`,
            { width: 200, margin: 2 }
          );
        }
        setQrUrls(urls);
        setCerts(prev => [...(data.certificates || []), ...prev]);
        setRows([{ memberName: '', universityId: '', department: '', session: '', post: '', eventName: '', servicePeriod: '' }]);
      } else {
        alert(data.error || 'Failed to issue');
      }
    } catch { alert('Network error'); }
    setIssuing(false);
  }

  async function handleBulkDownload() {
    if (issued.length === 0) return;
    if (issued.some(c => downloadTemplateFor(c))) { setHtmlQueue(q => [...q, ...issued]); return; }
    setGeneratingPdf(true);
    try {
      await generateBulkCertPDF(issued.map(toCertPDFData));
    } catch { alert('PDF generation failed'); }
    setGeneratingPdf(false);
  }

  async function handleBulkDownloadList(list: any[]) {
    if (list.length === 0) return;
    if (list.some(c => downloadTemplateFor(c))) { setHtmlQueue(q => [...q, ...list]); return; }
    setGeneratingPdf(true);
    try {
      await generateBulkCertPDF(list.map(toCertPDFData));
    } catch { alert('PDF generation failed'); }
    setGeneratingPdf(false);
  }

  async function handleOpenEditCert(cert: any) {
    if (!cert) return;
    setEditingCert(cert);
    setCertDraft({
      memberName: cert.memberName || '',
      universityId: cert.universityId || '',
      department: cert.department || '',
      session: cert.session || '',
      post: cert.post || '',
      eventName: cert.eventName || '',
      servicePeriod: cert.servicePeriod || '',
    });
  }

  async function handleSaveEditCert() {
    if (!editingCert || !slug) return;
    setEditCertSaving(true);
    try {
      const res = await fetch(`/api/studio/certificates/orgs/${slug}/certificates`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ certificateId: editingCert.certificateId, data: certDraft }),
      });
      const data = await res.json();
      if (data.success) {
        setCerts(prev => prev.map((c: any) => c.certificateId === editingCert.certificateId ? data.certificate : c));
        setEditingCert(null);
      } else {
        alert(data.error || 'Failed to update certificate');
      }
    } catch { alert('Network error'); }
    setEditCertSaving(false);
  }

  function toCertPDFData(cert: any): CertPDFData {
    return {
      certificateId: cert.certificateId,
      memberName: cert.memberName,
      universityId: cert.universityId,
      department: cert.department,
      session: cert.session || '',
      post: cert.post || '',
      eventName: cert.eventName || '',
      servicePeriod: cert.servicePeriod || '',
      clubName: org?.name || slug,
      clubLogoUrl: org?.logoUrl || '/qsis-logo.jpg',
      iiucLogoUrl: '/iiuc-logo.png',
      issuedBy: org?.name || slug,
      issuedAt: cert.issuedAt || new Date().toISOString(),
      signatories: signatories.filter(s => s.name.trim()),
      theme: eventThemeFor(cert),
      templateId: cert.templateId || selectedTemplateId || undefined,
    };
  }

  const canManageOrg = myRole !== null || isArmsAdmin;

  const eventsSection = (
    <>
            {/* Events — create/select first, then issue under the event */}
            <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-5">
              <h3 className="text-sm font-bold text-dark-text mb-1"><i className="fas fa-calendar-check text-qsis mr-2"></i>Event</h3>
              <p className="text-[0.7rem] text-dark-text2 mb-3">Create an event first, then issue certificates under it. The event name is printed on every certificate in this batch.</p>
              {canManageOrg ? (
              <div className="flex flex-wrap gap-2">
                <input type="text" value={newEventTitle} onChange={e => setNewEventTitle(e.target.value)}
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                  placeholder="Event title, e.g. Programming Contest 2026" />
                <input type="date" value={newEventDate} onChange={e => setNewEventDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis" />
                <button onClick={handleCreateEvent} className="px-4 py-2 bg-qsis text-white rounded-lg text-sm font-semibold hover:opacity-90 transition cursor-pointer border-none">
                  <i className="fas fa-plus mr-1"></i>Create Event
                </button>
              </div>
              ) : (
                <p className="text-[0.72rem] text-dark-text3"><i className="fas fa-lock mr-1"></i>You don&apos;t have management access to this organization. Only its events are visible.</p>
              )}
              {events.length > 0 && (
                <div className="mt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-dark-text3 text-sm"></i>
                      <input type="text" value={eventSearch} onChange={e => setEventSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                        placeholder="Search events by name…" />
                    </div>
                    <button onClick={() => selectEvent('')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer border ${!selectedEventId ? 'bg-qsis text-white border-qsis' : 'bg-dark-bg text-dark-text2 border-dark-border hover:border-qsis/50'}`}>
                      No event (general)
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                    {events.filter(ev => !eventSearch.trim() || ev.title.toLowerCase().includes(eventSearch.trim().toLowerCase())).map(ev => {
                      const evCerts = certs.filter((c: any) => c.eventId === ev.id).length;
                      const evPending = requests.filter((r: any) => r.eventId === ev.id && r.status === 'pending').length;
                      const active = selectedEventId === ev.id;
                      return (
                        <div key={ev.id} onClick={() => enterEvent(ev.id)}
                          className={`relative rounded-xl border p-4 transition cursor-pointer ${active ? 'border-qsis bg-qsis/5 ring-1 ring-qsis/40' : 'border-dark-border bg-dark-bg hover:border-qsis/50'}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold text-dark-text truncate"><i className="fas fa-calendar-day text-qsis mr-1.5"></i>{ev.title}</p>
                              <p className="text-[0.68rem] text-dark-text3 mt-0.5">
                                {ev.eventDate ? ev.eventDate + ' · ' : ''}{evCerts} certificate(s){evPending > 0 ? ` · ${evPending} pending request(s)` : ''}
                              </p>
                            </div>
                            {active && <span className="text-[0.62rem] font-bold px-2 py-1 rounded-full bg-qsis text-white shrink-0">SELECTED</span>}
                            <button onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === ev.id ? null : ev.id); }}
                              title="Manage event"
                              className="w-8 h-8 rounded-lg bg-dark-bg3 flex items-center justify-center text-dark-text2 hover:text-qsis hover:bg-qsis/15 transition cursor-pointer border-none shrink-0">
                              <i className="fas fa-ellipsis-vertical text-sm"></i>
                            </button>
                          </div>
                          <p className="text-[0.68rem] text-dark-text3 mt-2"><i className="fas fa-arrow-right mr-1"></i>Click to open event workspace</p>
                          {openMenuId === ev.id && (
                            <>
                              <div className="fixed inset-0 z-20" onClick={(e) => { e.stopPropagation(); setOpenMenuId(null); }} />
                              <div className="absolute right-3 top-12 z-30 w-56 rounded-xl border border-dark-border bg-dark-bg2 shadow-2xl p-1.5 space-y-0.5" onClick={e => e.stopPropagation()}>
                                <button onClick={() => { setOpenMenuId(null); enterEvent(ev.id); }} className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-dark-text hover:bg-qsis/15 transition cursor-pointer border-none bg-transparent">
                                  <i className="fas fa-folder-open mr-2 text-qsis"></i>Open event workspace
                                </button>
                                <button onClick={() => { setOpenMenuId(null); openEventDesign(ev); }} className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-dark-text hover:bg-violet-500/15 transition cursor-pointer border-none bg-transparent">
                                  <i className="fas fa-palette mr-2 text-violet-400"></i>Certificate design
                                </button>
                                <button onClick={() => { setOpenMenuId(null); setBuilderEventId(ev.id); setTab('requests'); }} className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-dark-text hover:bg-qsis/15 transition cursor-pointer border-none bg-transparent">
                                  <i className="fas fa-wpforms mr-2 text-qsis"></i>Build form
                                </button>
                                <button onClick={() => { setOpenMenuId(null); setRequestEventFilter(ev.id); setTab('requests'); }} className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-dark-text hover:bg-qsis/15 transition cursor-pointer border-none bg-transparent">
                                  <i className="fas fa-inbox mr-2 text-qsis"></i>Form requests{evPending > 0 ? ` (${evPending} pending)` : ''}
                                </button>
                                {(canAdminister || isArmsAdmin) && (
                                  <button onClick={() => { setOpenMenuId(null); handleDeleteEvent(ev); }} className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-red-400 hover:bg-red-500/15 transition cursor-pointer border-none bg-transparent">
                                    <i className="fas fa-trash mr-2"></i>Delete event
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {events.filter(ev => !eventSearch.trim() || ev.title.toLowerCase().includes(eventSearch.trim().toLowerCase())).length === 0 && (
                    <p className="text-xs text-dark-text2 py-3 text-center">No events match “{eventSearch}”.</p>
                  )}
                </div>
              )}
            </div>

    </>
  );

  useEffect(() => {
    const ev = events.find(e => e.id === selectedEventId);
    if (ev) { setEvSetTitle(ev.title || ''); setEvSetDate(ev.eventDate || ''); setEvSetDesc(ev.description || ''); }
  }, [selectedEventId, events]);

  useEffect(() => {
    if (!selectedEventId && ['issue', 'issued', 'requests', 'settings'].includes(tab)) setTab('events');
  }, [selectedEventId, tab]);

  const filteredCerts = certs.filter(c => {
    if (selectedEventId && c.eventId !== selectedEventId) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.memberName?.toLowerCase().includes(q) || c.certificateId?.toLowerCase().includes(q) || c.universityId?.toLowerCase().includes(q);
  });

  if (loading) return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <i className="fas fa-spinner fa-spin text-qsis text-2xl"></i>
    </div>
  );

  if (!org) return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <i className="fas fa-exclamation-triangle text-yellow-400 text-4xl mb-4"></i>
      <h2 className="text-lg font-bold text-dark-text mb-2">Organization not found</h2>
      <Link href="/studio/certificates" className="text-qsis text-sm hover:underline no-underline"><i className="fas fa-arrow-left mr-1"></i>Back to Certificate Studio</Link>
    </div>
  );

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <Link href="/studio/certificates" className="text-qsis text-xs hover:underline no-underline"><i className="fas fa-arrow-left mr-1"></i>Back to Certificate Studio</Link>
          <div className="flex items-center gap-4 mt-3">
            {org.logoUrl ? (
              <img src={org.logoUrl} alt="" className="w-16 h-16 rounded-2xl object-cover border border-dark-border bg-white" />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-qsis/15 flex items-center justify-center">
                <i className="fas fa-certificate text-qsis text-2xl"></i>
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold text-dark-text flex items-center gap-2">{org.name}
                <button onClick={() => setOrgSettingsOpen(true)} title="Organization settings (name, slug, logo, team, delete)"
                  className="w-8 h-8 rounded-lg bg-dark-bg2 border border-dark-border flex items-center justify-center text-dark-text2 hover:text-qsis hover:border-qsis/50 transition cursor-pointer">
                  <i className="fas fa-gear text-sm"></i>
                </button>
              </h1>
              <p className="text-sm text-dark-text2 capitalize">{org.type} &middot; {certs.length} certificates issued</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        {!orgSettingsOpen && (
        <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hide">
          <button onClick={() => setTab('events')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition whitespace-nowrap ${tab === 'events' ? 'bg-qsis text-white' : 'bg-dark-bg2 text-dark-text2 border border-dark-border hover:border-qsis/50'}`}>
            <i className="fas fa-calendar-days mr-1.5"></i>Events ({events.length})
          </button>
          {selectedEventId && (
            <>
              <button onClick={() => setTab('issue')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition whitespace-nowrap ${tab === 'issue' ? 'bg-qsis text-white' : 'bg-dark-bg2 text-dark-text2 border border-dark-border hover:border-qsis/50'}`}>
                <i className="fas fa-plus mr-1.5"></i>Issue Certificates
              </button>
              <button onClick={() => setTab('issued')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition whitespace-nowrap ${tab === 'issued' ? 'bg-qsis text-white' : 'bg-dark-bg2 text-dark-text2 border border-dark-border hover:border-qsis/50'}`}>
                <i className="fas fa-list mr-1.5"></i>Issued ({certs.filter((c: any) => c.eventId === selectedEventId).length})
              </button>
              <button onClick={() => setTab('requests')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition whitespace-nowrap ${tab === 'requests' ? 'bg-qsis text-white' : 'bg-dark-bg2 text-dark-text2 border border-dark-border hover:border-qsis/50'}`}>
                <i className="fas fa-inbox mr-1.5"></i>Form Requests ({requests.filter((r: any) => r.status === 'pending' && r.eventId === selectedEventId).length} pending)
              </button>
              <button onClick={() => setTab('settings')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition whitespace-nowrap ${tab === 'settings' ? 'bg-qsis text-white' : 'bg-dark-bg2 text-dark-text2 border border-dark-border hover:border-qsis/50'}`}>
                <i className="fas fa-gear mr-1.5"></i>Event Settings
              </button>
            </>
          )}
        </div>
        )}

        {/* ═══ EVENTS TAB (default landing) ═══ */}
        {!orgSettingsOpen && tab === 'events' && (
          <div className="space-y-4">
            {eventsSection}
          </div>
        )}

        {/* ═══ ISSUE TAB ═══ */}
        {!orgSettingsOpen && tab === 'issue' && selectedEventId && (
          <div className="space-y-4">
            {/* Subscription Badge */}
            <div className="rounded-xl border border-dashed border-qsis/30 bg-qsis/5 p-3 flex items-center gap-3">
              <i className="fas fa-gem text-qsis"></i>
              <span className="text-xs text-dark-text2"><span className="font-bold text-qsis">Free Plan</span> &mdash; Unlimited certificate issuance. Premium features coming soon.</span>
            </div>

            {/* Organization setup (shown until logo + description are set) */}
            {!setupDismissed && (!org.logoUrl || !org.description) && (myRole !== null || isArmsAdmin) && (
              <div className="rounded-2xl border border-qsis/40 bg-qsis/5 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-dark-text"><i className="fas fa-gears text-qsis mr-2"></i>Finish setting up {org.name}</h3>
                    <p className="text-[0.7rem] text-dark-text2 mt-1">Add your organization logo and info once — certificates then show <strong>your</strong> logo and name directly instead of defaults.</p>
                  </div>
                  <button onClick={() => setSetupDismissed(true)} className="text-dark-text3 hover:text-dark-text bg-transparent border-none cursor-pointer shrink-0"><i className="fas fa-times"></i></button>
                </div>
                <div className="flex items-center gap-3 mt-4 flex-wrap">
                  <div className="w-14 h-14 rounded-xl border border-dark-border bg-white flex items-center justify-center overflow-hidden shrink-0">
                    {org.logoUrl ? <img src={org.logoUrl} alt="" className="max-w-full max-h-full object-contain p-1" /> : <i className="fas fa-image text-dark-text3"></i>}
                  </div>
                  <input ref={setupLogoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                    onChange={e => handleOrgLogo(e.target.files?.[0])} />
                  <button onClick={() => setupLogoRef.current?.click()} disabled={logoUploading}
                    className="px-3.5 py-2 bg-qsis text-white rounded-lg text-xs font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
                    {logoUploading ? <><i className="fas fa-spinner fa-spin mr-1"></i>Uploading…</> : <><i className="fas fa-upload mr-1"></i>{org.logoUrl ? 'Replace logo' : 'Upload logo'}</>}
                  </button>
                  {!org.logoUrl && <span className="text-[0.68rem] text-yellow-400"><i className="fas fa-triangle-exclamation mr-1"></i>No logo yet — QSIS club logo is used by default.</span>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3 mt-3">
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">About this organization</label>
                    <input type="text" value={setupDesc} onChange={e => setSetupDesc(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                      placeholder="e.g. UDDIPON-56 — batch of CSE, IIUC" />
                  </div>
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Type</label>
                    <select value={setupType} onChange={e => setSetupType(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis">
                      <option value="batch">Batch</option>
                      <option value="society">Society</option>
                      <option value="department">Department</option>
                      <option value="event">Event</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end mt-3">
                  <button onClick={saveOrgSetup}
                    className="px-4 py-2 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition cursor-pointer border-none">
                    <i className="fas fa-save mr-1"></i>Save Setup
                  </button>
                </div>
              </div>
            )}

            {/* Selected event banner */}
            {selectedEventId ? (
              <div className="rounded-2xl border border-qsis/40 bg-qsis/5 p-4 flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm text-dark-text">
                  <i className="fas fa-calendar-check text-qsis mr-2"></i>
                  Issuing for: <span className="font-bold">{events.find(e => e.id === selectedEventId)?.title || 'Event'}</span>
                  <span className="text-dark-text2 text-xs ml-2">The event name is printed on every certificate below.</span>
                </p>
                <div className="flex gap-2">
                  <button onClick={() => { setBuilderEventId(selectedEventId); setTab('requests'); }}
                    className="px-3 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-xs font-semibold hover:text-qsis transition cursor-pointer border-none">
                    <i className="fas fa-rectangle-list mr-1"></i>Event form
                  </button>
                  <button onClick={() => setTab('events')}
                    className="px-3 py-1.5 rounded-lg border border-dark-border text-dark-text2 text-xs font-semibold hover:text-qsis transition cursor-pointer bg-dark-bg2">
                    Change event
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-dark-border bg-dark-bg2 p-4 flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm text-dark-text2"><i className="fas fa-calendar-check text-qsis mr-2"></i>No event selected — certificates will be general (no event name). Pick an event card first for event certificates &amp; forms.</p>
                <button onClick={() => setTab('events')}
                  className="px-3.5 py-2 bg-qsis text-white rounded-lg text-xs font-bold hover:opacity-90 transition cursor-pointer border-none">
                  Browse Events
                </button>
              </div>
            )}

            {/* HTML template designs (from Certificate Designs) */}
            <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-dark-text"><i className="fas fa-file-code text-qsis mr-2"></i>HTML Certificate Designs</h3>
                <Link href="/studio/certificates/templates" className="text-qsis text-xs font-semibold hover:underline no-underline">
                  <i className="fas fa-external-link-alt mr-1"></i>Manage / create designs
                </Link>
              </div>
              <p className="text-[0.7rem] text-dark-text2 mb-3">All designs you own, global defaults, and publicly published ones. Selecting one saves it for this organization and stamps it on new certificates. <Link href="/studio/certificates/templates" className="text-qsis hover:underline no-underline">Import or create a custom design</Link> in the design studio.</p>
              <div className="flex items-center gap-3 rounded-xl border border-dark-border bg-dark-bg p-3 mb-3 flex-wrap">
                <div className="w-12 h-12 rounded-xl border border-dark-border bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {org.logoUrl ? <img src={org.logoUrl} alt="" className="max-w-full max-h-full object-contain p-1" /> : <i className="fas fa-image text-dark-text3"></i>}
                </div>
                <div className="flex-1 min-w-[200px]">
                  <p className="text-xs font-bold text-dark-text">Organization logo</p>
                  <p className="text-[0.68rem] text-dark-text2">{org.logoUrl ? 'Your logo is printed on certificates using this design.' : 'No logo yet — the QSIS club logo is shown by default. Upload your own organization logo to show it on certificates instead.'}</p>
                </div>
                <input ref={orgLogoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                  onChange={e => handleOrgLogo(e.target.files?.[0])} />
                <button onClick={() => orgLogoRef.current?.click()} disabled={logoUploading}
                  className="px-3.5 py-2 bg-qsis text-white rounded-lg text-xs font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none shrink-0">
                  {logoUploading ? <><i className="fas fa-spinner fa-spin mr-1"></i>Uploading…</> : <><i className="fas fa-upload mr-1"></i>{org.logoUrl ? 'Replace logo' : 'Upload logo'}</>}
                </button>
              </div>
              {templates.length === 0 ? (
                <p className="text-xs text-dark-text2 py-4 text-center">No HTML designs yet. <Link href="/studio/certificates/templates" className="text-qsis hover:underline no-underline">Create or import one</Link> — published designs from other clubs/orgs will appear here too.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {templates.map(t => (
                    <div key={t.id} className={`rounded-xl border overflow-hidden transition ${selectedTemplateId === t.id ? 'border-qsis ring-2 ring-qsis/30' : 'border-dark-border'}`}>
                      <div className="bg-white overflow-hidden pointer-events-none select-none" style={{ height: 150 }}>
                        <LazyTemplatePreview template={t} cert={templatePreviewCert()} />
                      </div>
                      <div className="p-3 flex items-center justify-between gap-2 bg-dark-bg">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-dark-text truncate">{t.name}</p>
                          <p className="text-[0.62rem] text-dark-text3 uppercase">{t.scope}{t.isPublished ? ' · public' : ''}{t.isDefault ? ' · default' : ''}</p>
                        </div>
                        {selectedTemplateId === t.id ? (
                          <button onClick={() => selectTemplate(null)} className="shrink-0 px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 text-xs font-semibold hover:bg-red-500/25 transition cursor-pointer border-none">
                            <i className="fas fa-times mr-1"></i>Remove
                          </button>
                        ) : (
                          <button onClick={() => selectTemplate(t)} className="shrink-0 px-3 py-1.5 rounded-lg bg-qsis text-white text-xs font-semibold hover:opacity-90 transition cursor-pointer border-none">
                            <i className="fas fa-check mr-1"></i>Use design
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>


            {/* Signatories */}
            <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-dark-text"><i className="fas fa-signature text-qsis mr-2"></i>Signatories</h3>
                <button onClick={addSignatory} className="text-qsis text-xs font-semibold hover:underline"><i className="fas fa-plus mr-1"></i>Add</button>
              </div>
              <div className="space-y-3">
                {signatories.map((sig, i) => (
                  <div key={i} className="bg-dark-bg border border-dark-border rounded-xl p-3 flex items-start gap-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
                      <div>
                        <label className="text-[0.65rem] text-dark-text2 mb-1 block">Name</label>
                        <input type="text" value={sig.name} onChange={e => updateSignatory(i, 'name', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis"
                          placeholder="Dr. Mohammed Rahman" />
                      </div>
                      <div>
                        <label className="text-[0.65rem] text-dark-text2 mb-1 block">Title</label>
                        <input type="text" value={sig.title} onChange={e => updateSignatory(i, 'title', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis"
                          placeholder="President" />
                      </div>
                      <div>
                        <label className="text-[0.65rem] text-dark-text2 mb-1 block">Designation</label>
                        <input type="text" value={sig.designation} onChange={e => updateSignatory(i, 'designation', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis"
                          placeholder="Dept. of CSE, IIUC" />
                      </div>
                      <div className="mt-2">
                        <label className="text-[0.65rem] text-dark-text2 mb-1 block">Signature text</label>
                        <input type="text" value={sig.signatureText || ''} onChange={e => updateSignatory(i, 'signatureText', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis"
                          placeholder="Text to render as the script signature (blank = first word of name)" />
                      </div>
                      <div className="mt-2 sm:col-span-3">
                        <label className="text-[0.65rem] text-dark-text2 mb-1 block">Online signature (<abbr title="Portable Network Graphics">PNG</abbr> upload)</label>
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-xs font-semibold hover:text-qsis transition cursor-pointer">
                            <i className="fas fa-upload mr-1"></i>{sig.signatureUrl ? 'Replace signature' : 'Upload signature PNG'}
                            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                              ref={el => { sigFileRefs.current[i] = el; }}
                              onChange={e => { handleSigUpload(i, e.target.files?.[0]); e.currentTarget.value = ''; }} />
                          </label>
                          {sig.signatureUrl && (
                            <>
                              <span className="h-9 px-2 rounded-lg bg-white border border-dark-border inline-flex items-center">
                                <img src={sig.signatureUrl} alt="signature" className="h-7 object-contain" />
                              </span>
                              <button onClick={() => { updateSignatory(i, 'signatureUrl', undefined as any); }}
                                className="text-red-400 hover:text-red-300 text-xs bg-transparent border-none cursor-pointer">
                                <i className="fas fa-trash mr-1"></i>Remove
                              </button>
                            </>
                          )}
                        </div>
                        <p className="text-[0.6rem] text-dark-text3 mt-1">Upload a transparent-PNG of the signatory&apos;s handwritten signature. It is printed on issued certificates instead of the typed script.</p>
                      </div>
                    </div>
                    {signatories.length > 1 && (
                      <button onClick={() => removeSignatory(i)} className="text-red-400 hover:text-red-300 text-xs mt-5"><i className="fas fa-trash"></i></button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Recipients */}
            <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <h3 className="text-sm font-bold text-dark-text"><i className="fas fa-users text-qsis mr-2"></i>Certificate Recipients</h3>
                <button onClick={addRow} className="text-qsis text-xs font-semibold hover:underline bg-transparent border-none cursor-pointer"><i className="fas fa-plus mr-1"></i>Add More</button>
              </div>
              <div className="rounded-xl border border-dashed border-dark-border bg-dark-bg p-3 mb-4">
                <p className="text-xs font-semibold text-dark-text mb-1"><i className="fas fa-file-import text-qsis mr-1"></i>Bulk add recipients</p>
                <p className="text-[0.68rem] text-dark-text2 mb-2">Upload a <strong>.csv</strong>, <strong>.xlsx</strong> (Excel) or <strong>.json</strong> file. Columns: <code>memberName, universityId, department, session, post, servicePeriod, eventName, email</code>. Only name, ID and department are required.</p>
                <div className="flex flex-wrap gap-2 items-center">
                  <input ref={bulkFileRef} type="file" accept=".csv,.tsv,.txt,.xlsx,.xlsm,.json" className="hidden"
                    onChange={e => { handleBulkFile(e.target.files?.[0]); }} />
                  <button onClick={() => bulkFileRef.current?.click()} disabled={importingFile}
                    className="px-3 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-xs font-semibold hover:text-qsis transition disabled:opacity-50 cursor-pointer border-none">
                    {importingFile ? <><i className="fas fa-spinner fa-spin mr-1"></i>Importing…</> : <><i className="fas fa-upload mr-1"></i>Upload CSV / Excel / JSON</>}
                  </button>
                  <button onClick={downloadCsvTemplate}
                    className="px-3 py-1.5 rounded-lg border border-dark-border text-dark-text2 text-xs font-semibold hover:text-qsis hover:border-qsis/40 transition cursor-pointer bg-dark-bg2">
                    <i className="fas fa-download mr-1"></i>Download CSV template
                  </button>
                </div>
                {importMsg && <p className="text-[0.7rem] text-qsis mt-2">{importMsg}</p>}
              </div>
              <div className="space-y-4">
                {rows.map((row, i) => (
                  <div key={i} className="bg-dark-bg border border-dark-border rounded-xl p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs text-dark-text2 font-semibold">#{i + 1}</span>
                      {rows.length > 1 && (
                        <button onClick={() => removeRow(i)} className="text-red-400 hover:text-red-300 text-xs"><i className="fas fa-trash"></i></button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[0.68rem] text-dark-text2 mb-1 block">Full Name *</label>
                        <input type="text" value={row.memberName} onChange={e => updateRow(i, 'memberName', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis"
                          placeholder="Md. Abdul Karim" />
                      </div>
                      <div>
                        <label className="text-[0.68rem] text-dark-text2 mb-1 block">University ID *</label>
                        <input type="text" value={row.universityId} onChange={e => updateRow(i, 'universityId', e.target.value)} onBlur={e => updateRow(i, 'universityId', normalizeUniversityId(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis"
                          placeholder="Q233099" />
                      </div>
                      <div>
                        <label className="text-[0.68rem] text-dark-text2 mb-1 block">Department *</label>
                        <input type="text" value={row.department} onChange={e => updateRow(i, 'department', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis"
                          placeholder="CSE" />
                      </div>
                      <div>
                        <label className="text-[0.68rem] text-dark-text2 mb-1 block">Post / Role</label>
                        <input type="text" value={row.post} onChange={e => updateRow(i, 'post', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis"
                          placeholder="General Secretary" />
                      </div>
                      <div>
                        <label className="text-[0.68rem] text-dark-text2 mb-1 block">Service Period</label>
                        <input type="text" value={row.servicePeriod} onChange={e => updateRow(i, 'servicePeriod', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis"
                          placeholder="2024-2025" />
                      </div>
                      <div>
                        <label className="text-[0.68rem] text-dark-text2 mb-1 block">Session</label>
                        <input type="text" value={row.session} onChange={e => updateRow(i, 'session', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis"
                          placeholder="2022-23" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[0.68rem] text-dark-text2 mb-1 block">Event Name (optional)</label>
                        <input type="text" value={row.eventName} onChange={e => updateRow(i, 'eventName', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-sm outline-none focus:border-qsis"
                          placeholder="Programming Contest 2025" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-end">
                <button onClick={handleIssue} disabled={issuing}
                  className="px-6 py-2.5 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50">
                  {issuing ? <><i className="fas fa-spinner fa-spin mr-1"></i>Issuing...</> : <><i className="fas fa-certificate mr-1"></i>Issue {rows.filter(r => r.memberName.trim() && r.universityId.trim() && r.department.trim()).length} Certificate(s)</>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ═══ FORM REQUESTS TAB ═══ */}
        {!orgSettingsOpen && tab === 'requests' && selectedEventId && (
          <div className="space-y-4">
            <CertFormBuilder kind="studio" orgSlug={slug} presetEventId={builderEventId || undefined} />
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-xs text-dark-text2 font-semibold">Filter by event:</label>
              <select value={requestEventFilter} onChange={e => setRequestEventFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis">
                <option value="">All events</option>
                {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                <option value="__legacy__">Quick form (no event)</option>
              </select>
              <span className="text-[0.7rem] text-dark-text3">{requests.filter((r: any) => !requestEventFilter || (requestEventFilter === '__legacy__' ? !r.eventId : r.eventId === requestEventFilter)).length} submission(s)</span>
            </div>

            {requests.filter((r: any) => !requestEventFilter || (requestEventFilter === '__legacy__' ? !r.eventId : r.eventId === requestEventFilter)).length === 0 ? (
              <div className="bg-dark-bg2 rounded-xl border border-dark-border p-12 text-center">
                <i className="fas fa-inbox text-dark-text3 text-4xl mb-3 block"></i>
                <p className="text-dark-text2 text-sm">No form submissions yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {requests.filter((r: any) => !requestEventFilter || (requestEventFilter === '__legacy__' ? !r.eventId : r.eventId === requestEventFilter)).map((r: any) => (
                  <div key={r.id} className="bg-dark-bg2 border border-dark-border rounded-xl p-4">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-dark-text">{r.memberName} <span className="text-dark-text2 font-normal">· {r.universityId}</span></p>
                        <p className="text-[0.7rem] text-dark-text2 mt-0.5">
                          {r.department}{r.session ? ` · ${r.session}` : ''}{r.post ? ` · ${r.post}` : ''}
                          {r.eventName ? ` · Event: ${r.eventName}` : ''}{r.email ? ` · ${r.email}` : ''}
                        </p>
                        <p className="text-[0.65rem] text-dark-text3 mt-1">
                          Submitted {new Date(r.createdAt).toLocaleString()}{r.score != null && (<> · <span className={`font-bold ${r.passed === false ? 'text-red-400' : 'text-emerald-400'}`}>Score: {r.score}%{r.passed === true ? ' (Passed)' : r.passed === false ? ' (Not passed)' : ''}</span></>)}
                          {r.status === 'issued' && r.certificateId ? <> · Issued as <span className="font-mono text-qsis">{r.certificateId}</span></> : null}
                        </p>
                        {r.values && (() => {
                          let vals: Record<string, unknown> = {};
                          try { vals = JSON.parse(r.values); } catch {}
                          const entries = Object.entries(vals).filter(([, v]) => v !== '' && v !== false);
                          return entries.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {entries.map(([k, v]) => (
                                <span key={k} className="text-[0.65rem] px-2 py-1 rounded-full bg-dark-bg border border-dark-border text-dark-text2">
                                  <span className="font-semibold text-dark-text">{k}:</span> {String(v)}
                                </span>
                              ))}
                            </div>
                          ) : null;
                        })()}
                      </div>
                      <span className={`text-[0.65rem] font-bold px-2 py-1 rounded-full shrink-0 ${r.status === 'pending' ? 'bg-yellow-500/15 text-yellow-400' : r.status === 'issued' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                        {r.status.toUpperCase()}
                      </span>
                    </div>
                    {r.status === 'pending' && (
                      <div className="flex gap-2 mt-3">
                        <button onClick={() => reviewRequest(r, 'approve')}
                          className="px-4 py-1.5 bg-qsis text-white rounded-lg text-xs font-bold hover:opacity-90 transition cursor-pointer border-none">
                          <i className="fas fa-check mr-1"></i>Accept &amp; Issue Certificate
                        </button>
                        <button onClick={() => reviewRequest(r, 'reject')}
                          className="px-4 py-1.5 rounded-lg border border-red-500/40 text-red-400 text-xs font-semibold hover:bg-red-500/10 transition cursor-pointer bg-transparent">
                          <i className="fas fa-times mr-1"></i>Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══ TEAM TAB ═══ */}
        {orgSettingsOpen && (
          <div className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-dark-text"><i className="fas fa-gear text-qsis mr-2"></i>Organization Settings</h2>
                <button onClick={() => setOrgSettingsOpen(false)} className="px-3.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text2 text-xs font-semibold hover:text-dark-text transition cursor-pointer">
                  <i className="fas fa-arrow-left mr-1"></i>Back
                </button>
              </div>
          <div className="space-y-4">
            <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-5">
              <h3 className="text-sm font-bold text-dark-text"><i className="fas fa-gear text-qsis mr-2"></i>Organization Settings</h3>
              <p className="text-[0.7rem] text-dark-text2 mt-1 max-w-xl">
                Manage the whole organization — name, type, description and logo. Only the <strong>owner/admins</strong> (and ARMS admins) can change settings or delete the organization; moderators can still issue certificates, build forms and review requests.
              </p>
              {(canAdminister || isArmsAdmin) ? (
                <div className="space-y-3 mt-4 max-w-xl">
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Organization name</label>
                    <input type="text" value={settingsName} onChange={e => setSettingsName(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                      placeholder="Organization name" />
                  </div>
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Organization slug (web address)</label>
                    <input type="text" value={settingsSlug} onChange={e => setSettingsSlug(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis font-mono"
                      placeholder="e.g. uddipon-56" />
                    <p className="text-[0.62rem] text-dark-text3 mt-1">
                      arms.iiuc.net/studio/certificates/org/<span className="text-qsis">{settingsSlug.trim().toLowerCase() || '…'}</span>
                      {' '}— lowercase letters, numbers &amp; hyphens. Changing it updates every form/request link reference. Old address will stop working.
                    </p>
                  </div>
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Type</label>
                    <select value={settingsType} onChange={e => setSettingsType(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis">
                      <option value="batch">Batch</option>
                      <option value="society">Society</option>
                      <option value="department">Department</option>
                      <option value="event">Event</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Description</label>
                    <textarea value={settingsDesc} onChange={e => setSettingsDesc(e.target.value)} rows={3}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis resize-y"
                      placeholder="About this organization" />
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="w-12 h-12 rounded-xl border border-dark-border bg-white flex items-center justify-center overflow-hidden shrink-0">
                      {org.logoUrl ? <img src={org.logoUrl} alt="" className="max-w-full max-h-full object-contain p-1" /> : <i className="fas fa-image text-dark-text3"></i>}
                    </span>
                    <span className="text-xs text-dark-text2 flex-1 min-w-[180px]">Organization logo — uploaded to GitHub and printed on certificates. Without one, the QSIS club logo is used.</span>
                    <input ref={orgLogoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                      onChange={e => handleOrgLogo(e.target.files?.[0])} />
                    <button onClick={() => orgLogoRef.current?.click()} disabled={logoUploading}
                      className="px-3.5 py-2 bg-dark-bg3 text-dark-text text-xs font-bold hover:text-qsis transition disabled:opacity-50 cursor-pointer border-none shrink-0">
                      {logoUploading ? <><i className="fas fa-spinner fa-spin mr-1"></i>Uploading…</> : <><i className="fas fa-upload mr-1"></i>{org.logoUrl ? 'Replace logo' : 'Upload logo'}</>}
                    </button>
                  </div>
                  <div className="flex justify-end">
                    <button onClick={saveOrgSettingsFull} disabled={savingSettings || !settingsName.trim()}
                      className="px-5 py-2.5 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
                      {savingSettings ? <><i className="fas fa-spinner fa-spin mr-1"></i>Saving…</> : <><i className="fas fa-save mr-1"></i>Save Settings</>}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-1.5 text-sm text-dark-text2 max-w-xl">
                  <p><span className="font-semibold text-dark-text">Name:</span> {org.name}</p>
                  <p><span className="font-semibold text-dark-text">Type:</span> <span className="capitalize">{org.type}</span></p>
                  {org.description && <p><span className="font-semibold text-dark-text">About:</span> {org.description}</p>}
                  <p className="text-[0.72rem] text-dark-text3 pt-1"><i className="fas fa-info-circle mr-1"></i>Your role: {myRole || 'member'} — settings &amp; deletion are owner/admin only. You can still manage events, certificates and forms.</p>
                </div>
              )}
            </div>

            <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-5">
              <h3 className="text-sm font-bold text-dark-text"><i className="fas fa-users-gear text-qsis mr-2"></i>Organization Team</h3>
              <p className="text-[0.7rem] text-dark-text2 mt-1 max-w-xl">
                Add admins/moderators by <strong>email</strong> — anyone added here can log in with that email and manage this organization&apos;s events, certificates and forms. <strong>Admins</strong> can also manage the team; <strong>moderators</strong> can issue certificates, build forms and review requests.
              </p>
              {myRole && (
                <p className="mt-2"><span className="text-[0.68rem] font-bold px-2 py-1 rounded-full bg-qsis/15 text-qsis">Your role: {myRole.toUpperCase()}</span></p>
              )}
              {canAdminister ? (
                <div className="flex flex-wrap gap-2 mt-4">
                  <input type="email" value={newMemberEmail} onChange={e => setNewMemberEmail(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addMember(); }}
                    className="flex-1 min-w-[220px] px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                    placeholder="colleague@email.com" />
                  <select value={newMemberRole} onChange={e => setNewMemberRole(e.target.value as 'admin' | 'moderator')}
                    className="px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis">
                    <option value="moderator">Moderator</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button onClick={addMember}
                    className="px-4 py-2.5 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition cursor-pointer border-none">
                    <i className="fas fa-user-plus mr-1"></i>Add Member
                  </button>
                </div>
              ) : (
                <p className="text-xs text-dark-text3 mt-3"><i className="fas fa-info-circle mr-1"></i>Only the owner or an admin can add/remove team members.</p>
              )}
            </div>

            <div className="space-y-2">
              {members.map((m: any) => (
                <div key={m.id || m.email} className="bg-dark-bg2 border border-dark-border rounded-xl p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-qsis/15 flex items-center justify-center shrink-0">
                      <i className={`fas ${m.role === 'owner' ? 'fa-crown text-yellow-400' : m.role === 'admin' ? 'fa-shield-halved text-qsis' : 'fa-user text-dark-text2'} text-sm`}></i>
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-dark-text truncate">{m.email}</p>
                      <p className="text-[0.65rem] text-dark-text3">
                        {m.role === 'owner' ? 'Organization owner' : `Added by ${m.invitedBy || 'owner'}`}
                        {m.createdAt ? ` · ${new Date(m.createdAt).toLocaleDateString()}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {m.role === 'owner' ? (
                      <span className="text-[0.68rem] font-bold px-2.5 py-1.5 rounded-full bg-yellow-500/15 text-yellow-400"><i className="fas fa-crown mr-1"></i>OWNER</span>
                    ) : canAdminister ? (
                      <>
                        <select value={m.role} onChange={e => changeMemberRole(m.email, e.target.value as 'admin' | 'moderator')}
                          className="px-2.5 py-1.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs font-semibold outline-none focus:border-qsis cursor-pointer">
                          <option value="moderator">Moderator</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button onClick={() => removeMember(m.email)}
                          className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 text-xs font-semibold hover:bg-red-500/25 transition cursor-pointer border-none">
                          <i className="fas fa-user-minus mr-1"></i>Remove
                        </button>
                      </>
                    ) : (
                      <span className={`text-[0.68rem] font-bold px-2.5 py-1.5 rounded-full ${m.role === 'admin' ? 'bg-qsis/15 text-qsis' : 'bg-dark-bg3 text-dark-text2'}`}>{String(m.role).toUpperCase()}</span>
                    )}
                  </div>
                </div>
              ))}
              {members.length === 0 && (
                <div className="bg-dark-bg2 rounded-xl border border-dark-border p-10 text-center">
                  <p className="text-dark-text2 text-sm">{canManageOrg ? 'Loading team…' : 'Team details are visible to organization members only.'}</p>
                </div>
              )}
            </div>

            {(canAdminister || isArmsAdmin) && (
              <div className="rounded-2xl border border-red-500/40 bg-red-500/5 p-5">
                <h3 className="text-sm font-bold text-red-400"><i className="fas fa-triangle-exclamation mr-2"></i>Danger Zone</h3>
                <p className="text-[0.72rem] text-dark-text2 mt-1 max-w-xl">
                  Delete this organization permanently — all its certificates, events, forms, submissions and team access are removed. This cannot be undone.
                </p>
                <button onClick={handleDeleteOrg}
                  className="mt-3 px-4 py-2.5 bg-red-500 text-white rounded-lg text-sm font-bold hover:bg-red-600 transition cursor-pointer border-none">
                  <i className="fas fa-trash mr-1.5"></i>Delete Organization
                </button>
              </div>
            )}
          </div>
          </div>
        )}

        {/* ═══ EVENT SETTINGS TAB ═══ */}
        {!orgSettingsOpen && tab === 'settings' && selectedEventId && (() => {
          const ev = events.find(e => e.id === selectedEventId);
          if (!ev) return null;
          return (
            <div className="space-y-4">
              <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-5">
                <h3 className="text-sm font-bold text-dark-text"><i className="fas fa-gear text-qsis mr-2"></i>Event Settings — {ev.title}</h3>
                <p className="text-[0.7rem] text-dark-text2 mt-1 max-w-xl">
                  These details belong to <strong>this event only</strong>. Renaming the event or updating its certificate design/description applies to all already-issued certificates of this event — other events are untouched.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 max-w-xl">
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Event title</label>
                    <input type="text" value={evSetTitle} onChange={e => setEvSetTitle(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis" />
                  </div>
                  <div>
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Event date</label>
                    <input type="date" value={evSetDate} onChange={e => setEvSetDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">Event description</label>
                    <textarea value={evSetDesc} onChange={e => setEvSetDesc(e.target.value)} rows={3}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis resize-y"
                      placeholder="What this event is about…" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3 max-w-xl">
                  <div className="rounded-lg bg-dark-bg border border-dark-border p-2.5 text-center">
                    <p className="text-base font-black text-dark-text">{certs.filter((c: any) => c.eventId === ev.id).length}</p>
                    <p className="text-[0.62rem] text-dark-text3">Certificates issued</p>
                  </div>
                  <div className="rounded-lg bg-dark-bg border border-dark-border p-2.5 text-center">
                    <p className="text-base font-black text-dark-text">{requests.filter((r: any) => r.eventId === ev.id && r.status === 'pending').length}</p>
                    <p className="text-[0.62rem] text-dark-text3">Pending requests</p>
                  </div>
                  <div className="rounded-lg bg-dark-bg border border-dark-border p-2.5 text-center">
                    <p className="text-[0.62rem] font-bold text-dark-text pt-1.5">{ev.theme ? 'Custom visual design' : 'Organization default'}</p>
                    <p className="text-[0.62rem] text-dark-text3">Certificate design</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <button onClick={async () => {
                    try {
                      const res = await fetch(`/api/studio/certificates/orgs/${slug}/events`, {
                        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: ev.id, title: evSetTitle.trim(), eventDate: evSetDate || null, description: evSetDesc.trim() || null }),
                      });
                      const d = await res.json();
                      if (d.success) {
                        setEvents(prev => prev.map(x => x.id === ev.id ? d.event : x));
                        setCerts(prev => prev.map((c: any) => c.eventId === ev.id ? { ...c, eventName: d.event.title } : c));
                        alert('Event updated — issued certificates of this event now show the new name.');
                      } else alert(d.error || 'Failed to save');
                    } catch { alert('Network error'); }
                  }} className="px-4 py-2.5 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition cursor-pointer border-none">
                    <i className="fas fa-save mr-1"></i>Save Event Info
                  </button>
                  <button onClick={() => openEventDesign(ev)}
                    className="px-4 py-2.5 bg-violet-600 text-white rounded-lg text-sm font-bold hover:opacity-90 transition cursor-pointer border-none">
                    <i className="fas fa-palette mr-1"></i>Certificate Design (Visual Editor)
                  </button>
                </div>
                <p className="text-[0.68rem] text-dark-text3 mt-3">
                  {(() => {
                    let intro = '—'; let appreciation = '';
                    try { const t = ev.theme ? JSON.parse(ev.theme) : null; intro = t?.design?.text?.intro || '—'; appreciation = t?.design?.text?.appreciation || ''; } catch {}
                    return <>Design texts for this event: intro <span className="text-dark-text2">“{intro}”</span>{appreciation ? <> · appreciation <span className="text-dark-text2">“{appreciation}”</span></> : null}</>;
                  })()}
                </p>
              </div>
              <div className="rounded-2xl border border-red-500/40 bg-red-500/5 p-5">
                <h3 className="text-sm font-bold text-red-400"><i className="fas fa-triangle-exclamation mr-2"></i>Delete Event</h3>
                <p className="text-[0.72rem] text-dark-text2 mt-1 max-w-xl">Delete this event and its forms. Already-issued certificates keep their printed event name.</p>
                <button onClick={async () => { await handleDeleteEvent(ev); setTab('events'); }}
                  className="mt-3 px-4 py-2.5 bg-red-500 text-white rounded-lg text-sm font-bold hover:bg-red-600 transition cursor-pointer border-none">
                  <i className="fas fa-trash mr-1.5"></i>Delete Event
                </button>
              </div>
            </div>
          );
        })()}

        {/* ═══ ISSUED TAB ═══ */}
        {!orgSettingsOpen && tab === 'issued' && selectedEventId && (
          <div className="space-y-4">
            {/* Search */}
            <div className="bg-dark-bg2 border border-dark-border rounded-xl p-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-dark-text3 text-sm"></i>
                  <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                    placeholder="Search by name, ID..." />
                </div>
                <button onClick={() => downloadCertsCsv(filteredCerts)}
                  className="px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text2 text-xs font-semibold hover:text-qsis hover:border-qsis/40 transition cursor-pointer shrink-0">
                  <i className="fas fa-file-csv mr-1"></i>CSV ({filteredCerts.length})
                </button>
                <button onClick={() => handleBulkDownloadList(filteredCerts)}
                  disabled={generatingPdf || filteredCerts.length === 0}
                  className="px-3 py-2.5 rounded-lg bg-red-500/15 text-red-400 border border-red-500/30 text-xs font-semibold hover:bg-red-500/25 transition disabled:opacity-50 cursor-pointer shrink-0">
                  {generatingPdf ? <><i className="fas fa-spinner fa-spin mr-1"></i>…</> : <><i className="fas fa-file-pdf mr-1"></i>Bulk PDF ({filteredCerts.length})</>}
                </button>
              </div>
            </div>

            {filteredCerts.length === 0 ? (
              <div className="bg-dark-bg2 rounded-xl border border-dark-border p-12 text-center">
                <i className="fas fa-certificate text-dark-text3 text-4xl mb-3 block"></i>
                <p className="text-dark-text2 text-sm">{search ? 'No certificates match your search' : 'No certificates issued yet'}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCerts.map((cert: any) => (
                  <div key={cert.id} className="bg-dark-bg2 border border-dark-border rounded-xl p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1.5">
                          <div className="w-8 h-8 rounded-lg bg-yellow-500/15 flex items-center justify-center">
                            <i className="fas fa-certificate text-yellow-400 text-sm"></i>
                          </div>
                          <div>
                            <p className="text-xs font-mono font-bold text-dark-text">{cert.certificateId}</p>
                            <p className="text-xs text-dark-text2">{cert.memberName}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[0.7rem] ml-10">
                          <span className="text-dark-text2">UID: <span className="text-dark-text">{cert.universityId}</span></span>
                          <span className="text-dark-text2">Dept: <span className="text-dark-text">{cert.department}</span></span>
                          {cert.post && <span className="text-dark-text2">Post: <span className="text-qsis">{cert.post}</span></span>}
                          {cert.eventName && <span className="text-dark-text2">Event: <span className="text-dark-text">{cert.eventName}</span></span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a href={`/certificate/preview/${cert.certificateId}`} target="_blank" rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center bg-qsis/15 text-qsis border border-qsis/30 rounded-lg hover:bg-qsis/25 transition no-underline">
                          <i className="fas fa-external-link-alt text-xs"></i>
                        </a>
                        <button onClick={() => downloadCertSmart(cert)}
                          className="w-8 h-8 flex items-center justify-center bg-red-500/15 text-red-400 border border-red-500/30 rounded-lg hover:bg-red-500/25 transition">
                          <i className="fas fa-file-pdf text-xs"></i>
                        </button>
                        <a href={`/certificate/preview/${cert.certificateId}`} target="_blank" rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center bg-dark-bg3 text-dark-text border border-dark-border rounded-lg hover:border-qsis transition no-underline">
                          <i className="fas fa-eye text-xs"></i>
                        </a>
                        {(myRole !== null || isArmsAdmin) && (
                          <button onClick={() => handleOpenEditCert(cert)}
                            className="w-8 h-8 flex items-center justify-center bg-blue-500/15 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/25 transition"
                            title="Edit certificate">
                            <i className="fas fa-edit text-xs"></i>
                          </button>
                        )}
                        {(myRole !== null || isArmsAdmin) && (
                          <button onClick={() => handleDeleteCert(cert)}
                            className="w-8 h-8 flex items-center justify-center bg-red-500/15 text-red-400 border border-red-500/30 rounded-lg hover:bg-red-500/25 transition"
                            title="Delete certificate">
                            <i className="fas fa-trash text-xs"></i>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══ POST-ISSUE SUCCESS ═══ */}
        {issued.length > 0 && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[80vh] overflow-y-auto">
              <div className="text-center mb-5">
                <i className="fas fa-check-circle text-green-400 text-3xl mb-2 block"></i>
                <h2 className="text-lg font-bold text-green-400">{issued.length} Certificate(s) Issued</h2>
                <p className="text-xs text-dark-text2 mt-1">Verifiable at arms.iiuc.net/verify</p>
              </div>
              <div className="flex items-center justify-center gap-3 mb-5">
                <button onClick={handleBulkDownload} disabled={generatingPdf}
                  className="px-4 py-2 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50">
                  {generatingPdf ? <><i className="fas fa-spinner fa-spin mr-1"></i>Generating...</> : <><i className="fas fa-file-pdf mr-1"></i>Download PDFs ({issued.length})</>}
                </button>
                <button onClick={() => { setIssued([]); setTab('issued'); }}
                  className="px-4 py-2 bg-dark-bg border border-dark-border rounded-lg text-sm font-semibold text-dark-text2 hover:border-qsis transition">
                  View Issued
                </button>
              </div>
              <div className="space-y-3">
                {issued.map(cert => (
                  <div key={cert.id} className="bg-dark-bg border border-dark-border rounded-xl p-4 flex items-center gap-4">
                    {qrUrls[cert.certificateId] && (
                      <img src={qrUrls[cert.certificateId]} alt="QR" className="w-20 h-20 rounded-lg border border-dark-border shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm font-bold text-dark-text">{cert.certificateId}</p>
                      <p className="text-xs text-dark-text2">{cert.memberName} &middot; {cert.universityId}</p>
                      <a href={`/certificate/preview/${cert.certificateId}`} target="_blank" rel="noopener noreferrer"
                        className="text-[0.65rem] text-qsis hover:underline no-underline mt-1 inline-block">
                        <i className="fas fa-external-link-alt mr-1"></i>Verify
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {/* Event certificate design — full-window Canva editor, per-event only */}
        {eventDesignCtx && eventDraftTheme && (
          <div className="fixed inset-0 z-[70] bg-dark-bg flex flex-col">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-dark-border flex-wrap shrink-0">
              <span className="text-sm font-bold text-dark-text"><i className="fas fa-palette text-violet-400 mr-2"></i>Event Certificate Design</span>
              <input type="text" value={eventDesignCtx.title} onChange={e => setEventDesignCtx(c => c ? { ...c, title: e.target.value } : c)} placeholder="Event title"
                className="px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis w-52" />
              <input type="date" value={eventDesignCtx.eventDate} onChange={e => setEventDesignCtx(c => c ? { ...c, eventDate: e.target.value } : c)}
                className="px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis" />
              <input type="text" value={eventDesignCtx.description} onChange={e => setEventDesignCtx(c => c ? { ...c, description: e.target.value } : c)} placeholder="Event description (optional)"
                className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis" />
              <span className="flex-1"></span>
              <button onClick={() => setEventDesignCtx(null)}
                className="px-3.5 py-2 rounded-lg border border-dark-border text-dark-text2 text-xs font-semibold hover:text-dark-text transition cursor-pointer bg-dark-bg2">
                <i className="fas fa-times mr-1"></i>Close
              </button>
              <button onClick={() => saveEventDesign(true)} disabled={savingEventDesign}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
                {savingEventDesign ? <><i className="fas fa-spinner fa-spin mr-1"></i>Saving…</> : <><i className="fas fa-globe mr-1"></i>Save + Publish Design</>}
              </button>
              <button onClick={() => saveEventDesign(false)} disabled={savingEventDesign}
                className="px-4 py-2 bg-qsis text-white rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer border-none">
                {savingEventDesign ? <><i className="fas fa-spinner fa-spin mr-1"></i>Saving…</> : <><i className="fas fa-save mr-1"></i>Save to This Event</>}
              </button>
            </div>
            <p className="px-4 pt-3 text-[0.72rem] text-dark-text2 shrink-0">
              This design &amp; its texts (intro / appreciation / closing) apply <strong>only to “{eventDesignCtx.title}”</strong> certificates — other events keep their own design. Click any text on the canvas and type; publish to also add it to the public design repository.
            </p>
            <div className="flex-1 overflow-y-auto p-4">
              <VisualCertEditor theme={eventDraftTheme} onChange={setEventDraftTheme} cert={{ ...templatePreviewCert(), eventName: eventDesignCtx.title }} />
            </div>
          </div>
        )}

        {/* Hidden HTML-template renderer for PDF downloads */}
        {htmlDownloadingRefState && htmlTemplateForQueue && (
          <div style={{ position: 'fixed', left: -9999, top: 0, zIndex: -1 }} aria-hidden="true">
            <TemplateCertificate
              key={htmlTemplateForQueue.id + ':' + htmlDownloadingRefState.certificateId}
              ref={htmlCertRef}
              template={htmlTemplateForQueue}
              cert={htmlCertFromCert(htmlDownloadingRefState)}
            />
          </div>
        )}

        {/* ═══ EDIT CERTIFICATE ═══ */}
        {editingCert && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setEditingCert(null)}>
            <div className="bg-dark-bg2 border border-dark-border rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[80vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}>
              <h3 className="text-base font-bold text-dark-text mb-1"><i className="fas fa-edit text-qsis mr-2"></i>Edit Certificate {editingCert.certificateId}</h3>
              <p className="text-xs text-dark-text2 mb-4">Update recipient details. The certificate ID and issue date stay unchanged.</p>
              <div className="space-y-3">
                {([['memberName', 'Member Name', true], ['universityId', 'University ID', true], ['department', 'Department', true], ['session', 'Session'], ['post', 'Post'], ['eventName', 'Event Name'], ['servicePeriod', 'Service Period']] as const).map(([key, label, required]) => (
                  <div key={key}>
                    <label className="text-xs text-dark-text2 font-semibold mb-1 block">{label}{required && <span className="text-red-400"> *</span>}</label>
                    <input type="text" value={certDraft[key]} onChange={e => setCertDraft(d => ({ ...d, [key]: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis transition" />
                  </div>
                ))}
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setEditingCert(null)} className="flex-1 px-3 py-2.5 rounded-lg border border-dark-border text-dark-text2 text-sm font-semibold hover:bg-dark-bg3 transition">Cancel</button>
                <button onClick={handleSaveEditCert} disabled={editCertSaving || !certDraft.memberName.trim() || !certDraft.universityId.trim() || !certDraft.department.trim()}
                  className="flex-1 px-3 py-2.5 rounded-lg bg-qsis hover:bg-qsis/80 text-dark-text text-sm font-semibold transition disabled:opacity-50">
                  {editCertSaving ? <i className="fas fa-spinner fa-spin"></i> : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
