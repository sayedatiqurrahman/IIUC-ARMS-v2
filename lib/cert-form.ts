// Admin-built certificate forms (Google-Form style).
// Each form owns its field schema; submissions store raw values as JSON and
// additionally map known fields onto the certificate columns
// (memberName/universityId/department/...) so the existing approve→issue
// flow keeps working unchanged.

export type CertFormFieldType =
  | 'text' | 'email' | 'number' | 'tel' | 'date' | 'textarea'
  | 'select' | 'radio' | 'department' | 'checkbox';

export interface CertFormField {
  key: string;
  label: string;
  bnLabel?: string;        // Bangla label (shown when form language includes Bangla)
  type: CertFormFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];      // for select/radio
  mapTo?: string;          // certificate column: memberName | universityId | department | session | post | servicePeriod | email | eventName
  correctAnswer?: string;  // quiz: the correct option/value
  points?: number;         // quiz: marks for this question (default 1)
}

// Public form visual themes (Google-Form style accent colors).
export const CERT_FORM_THEMES: { value: string; label: string; accent: string; soft: string }[] = [
  { value: 'classic', label: 'Classic Green', accent: '#059669', soft: '#e7f6ef' },
  { value: 'ocean', label: 'Ocean Blue', accent: '#0284c7', soft: '#e0f2fe' },
  { value: 'royal', label: 'Royal Purple', accent: '#7c3aed', soft: '#ede9fe' },
  { value: 'sunset', label: 'Sunset Amber', accent: '#ea580c', soft: '#ffedd5' },
  { value: 'dark', label: 'Midnight', accent: '#111827', soft: '#e5e7eb' },
];

export function certFormTheme(key: string | null | undefined) {
  return CERT_FORM_THEMES.find(t => t.value === key) || CERT_FORM_THEMES[0];
}

export type CertFormLanguage = 'en' | 'bn' | 'both';

export function fieldLabel(field: CertFormField, lang: 'en' | 'bn'): string {
  if (lang === 'bn' && field.bnLabel?.trim()) return field.bnLabel;
  return field.label;
}

export const CERT_FORM_FIELD_TYPES: { value: CertFormFieldType; label: string }[] = [
  { value: 'text', label: 'Short text' },
  { value: 'email', label: 'Email' },
  { value: 'number', label: 'Number' },
  { value: 'tel', label: 'Phone / WhatsApp' },
  { value: 'date', label: 'Date' },
  { value: 'textarea', label: 'Paragraph (long text)' },
  { value: 'select', label: 'Dropdown (multiple choice)' },
  { value: 'radio', label: 'Radio buttons (single choice)' },
  { value: 'department', label: 'Department (searchable system list)' },
  { value: 'checkbox', label: 'Checkbox (yes/no)' },
];

export const CERT_FORM_MAP_TARGETS: { value: string; label: string }[] = [
  { value: '', label: '— Extra info only —' },
  { value: 'memberName', label: 'Recipient name' },
  { value: 'universityId', label: 'University ID' },
  { value: 'department', label: 'Department' },
  { value: 'session', label: 'Session' },
  { value: 'post', label: 'Post / Role' },
  { value: 'servicePeriod', label: 'Service Period' },
  { value: 'email', label: 'Email' },
  { value: 'eventName', label: 'Event Name' },
];

const FIELD_TYPES: CertFormFieldType[] = ['text', 'email', 'number', 'tel', 'date', 'textarea', 'select', 'radio', 'department', 'checkbox'];
const MAP_TARGETS = new Set(['', 'memberName', 'universityId', 'department', 'session', 'post', 'servicePeriod', 'email', 'eventName']);

export function slugifyFormTitle(title: string): string {
  return title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'certificate-form';
}

export function randomFormSuffix(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// Shorten one slug segment (org / event / title) while staying readable:
// word-boundary truncation, or word initials when the first word alone is
// too long (e.g. "International Islamic University Chittagong" -> "iiuc").
export function shortSlugPart(text: string, max: number): string {
  const slug = slugifyFormTitle(text).replace(/^-+|-+$/g, '');
  if (!slug) return '';
  if (slug.length <= max) return slug;
  const words = slug.split('-').filter(Boolean);
  if (words.length >= 3 && words[0].length > max) {
    const initials = words.map(w => w[0]).join('');
    if (initials.length >= 2) return initials.slice(0, max);
  }
  let out = '';
  for (const w of words) {
    const next = out ? `${out}-${w}` : w;
    if (next.length > max) break;
    out = next;
  }
  return out || slug.slice(0, max);
}

// Public form slug: <org>-<event>-<form>-<rand5> — readable, unique, and short
// (max ~44 chars), like a Google Forms link. Standalone forms omit the
// org/event segments.
export function buildFormPublicSlug(opts: {
  orgName?: string | null;
  eventName?: string | null;
  title: string;
  suffix: string;
}): string {
  const parts = [
    shortSlugPart(opts.orgName || '', 10),
    shortSlugPart(opts.eventName || '', 12),
    shortSlugPart(opts.title || '', 14),
    opts.suffix,
  ].filter(Boolean);
  return parts.join('-').slice(0, 48);
}

export function semesterField(): CertFormField {
  return {
    key: 'semester', label: 'Semester', bnLabel: 'সেমিস্টার', type: 'select', required: false,
    options: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'],
  };
}

// Normal (non-certificate) starter fields for standalone Studio forms.
export function defaultStandaloneFields(): CertFormField[] {
  return [
    { key: 'name', label: 'Your name', bnLabel: 'আপনার নাম', type: 'text', required: true, placeholder: 'Full name' },
    { key: 'email', label: 'Email', bnLabel: 'ইমেইল', type: 'email', required: true, placeholder: 'you@example.com', mapTo: 'email' },
    { key: 'message', label: 'Message', bnLabel: 'বার্তা', type: 'textarea', required: false, placeholder: 'Write your response…' },
  ];
}

export function defaultFormFields(): CertFormField[] {
  return [
    { key: 'memberName', label: 'Full Name', bnLabel: 'পূর্ণ নাম', type: 'text', required: true, placeholder: 'Md. Abdul Karim', mapTo: 'memberName' },
    { key: 'universityId', label: 'University ID', bnLabel: 'বিশ্ববিদ্যালয় আইডি', type: 'text', required: true, placeholder: 'Q233099', mapTo: 'universityId' },
    { key: 'department', label: 'Department', bnLabel: 'বিভাগ', type: 'department', required: true, mapTo: 'department' },
    semesterField(),
    { key: 'post', label: 'Post / Role', bnLabel: 'পদ / ভূমিকা', type: 'text', required: false, placeholder: 'Participant', mapTo: 'post' },
    { key: 'session', label: 'Session', bnLabel: 'সেশন', type: 'text', required: false, placeholder: '2022-23', mapTo: 'session' },
    { key: 'servicePeriod', label: 'Service Period', bnLabel: 'মেয়াদ', type: 'text', required: false, placeholder: '2024-2025', mapTo: 'servicePeriod' },
    { key: 'email', label: 'Email', bnLabel: 'ইমেইল', type: 'email', required: false, placeholder: 'you@example.com', mapTo: 'email' },
  ];
}

// Validate + normalize a field schema coming from the builder UI.
// Returns { fields } or { error }.
export function sanitizeFormFields(raw: unknown): { fields?: CertFormField[]; error?: string } {
  if (!Array.isArray(raw) || raw.length === 0) return { error: 'A form needs at least one field' };
  if (raw.length > 30) return { error: 'A form can have at most 30 fields' };
  const fields: CertFormField[] = [];
  const usedKeys = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const f: any = raw[i];
    const label = String(f?.label || '').trim().slice(0, 80);
    if (!label) return { error: `Field ${i + 1} needs a label` };
    let type = String(f?.type || 'text') as CertFormFieldType;
    if (!FIELD_TYPES.includes(type)) type = 'text';
    let key = String(f?.key || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40);
    if (!key) key = `field${i + 1}`;
    if (usedKeys.has(key)) key = `${key}${i + 1}`;
    usedKeys.add(key);
    const mapToRaw = String(f?.mapTo || '');
    const mapTo = MAP_TARGETS.has(mapToRaw) ? mapToRaw : '';
    const options = (type === 'select' || type === 'radio')
      ? (Array.isArray(f?.options) ? f.options.map((o: any) => String(o).trim()).filter(Boolean).slice(0, 50) : [])
      : undefined;
    fields.push({
      key,
      label,
      bnLabel: String(f?.bnLabel || '').trim().slice(0, 80) || undefined,
      correctAnswer: f?.correctAnswer !== undefined && f?.correctAnswer !== '' ? String(f.correctAnswer).slice(0, 500) : undefined,
      points: f?.points !== undefined && Number.isFinite(Number(f.points)) ? Math.max(0, Math.min(100, Number(f.points))) : undefined,
      type,
      required: !!f?.required,
      placeholder: String(f?.placeholder || '').trim().slice(0, 120) || undefined,
      ...(options && options.length > 0 ? { options } : {}),
      ...(mapTo ? { mapTo } : {}),
    });
  }
  return { fields };
}

export function parseFormFields(json: string | null | undefined): CertFormField[] {
  try {
    const arr = JSON.parse(json || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

// Validate submitted values against the schema. Returns cleaned values or error.
export function validateFormValues(
  fields: CertFormField[],
  raw: Record<string, unknown>,
): { values?: Record<string, string | boolean>; error?: string } {
  const values: Record<string, string | boolean> = {};
  for (const f of fields) {
    const v = raw?.[f.key];
    if (f.type === 'checkbox') {
      const b = v === true || v === 'true' || v === 'on' || v === 1;
      if (f.required && !b) return { error: `"${f.label}" must be checked` };
      values[f.key] = b;
      continue;
    }
    const s = String(v ?? '').trim().slice(0, 2000);
    if (f.required && !s) return { error: `"${f.label}" is required` };
    if (s && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
      return { error: `"${f.label}" must be a valid email` };
    }
    if (s && (f.type === 'select' || f.type === 'radio') && f.options && f.options.length > 0 && !f.options.includes(s)) {
      return { error: `"${f.label}" has an invalid choice` };
    }
    values[f.key] = s;
  }
  return { values };
}

// Map submitted values onto certificate columns using mapTo, falling back to
// well-known keys (memberName, universityId, department, ...).
export function mapValuesToCertificateFields(
  fields: CertFormField[],
  values: Record<string, string | boolean>,
): Record<string, string> {
  const out: Record<string, string> = {};
  const str = (v: string | boolean | undefined) => (typeof v === 'string' ? v.trim() : '');
  for (const f of fields) {
    const target = f.mapTo || (['memberName', 'universityId', 'department', 'session', 'post', 'servicePeriod', 'email', 'eventName'].includes(f.key) ? f.key : '');
    if (target && !out[target]) out[target] = str(values[f.key]);
  }
  return out;
}

// ─── Quiz scoring ────────────────────────────────────────────────────────────
// Questions are fields with a correctAnswer (select/radio/text). Score is
// points-weighted; percent = earned / max * 100 (rounded).

export function computeQuizScore(
  fields: CertFormField[],
  values: Record<string, string | boolean>,
): { percent: number; earned: number; maxPoints: number; correctCount: number; totalQuestions: number } | null {
  const questions = fields.filter(f => f.correctAnswer !== undefined && f.correctAnswer !== '');
  if (questions.length === 0) return null;
  let earned = 0;
  let maxPoints = 0;
  let correctCount = 0;
  for (const q of questions) {
    const pts = q.points && q.points > 0 ? q.points : 1;
    maxPoints += pts;
    const given = String(values[q.key] ?? '').trim();
    if (given && given === String(q.correctAnswer).trim()) {
      earned += pts;
      correctCount++;
    }
  }
  const percent = maxPoints > 0 ? Math.round((earned / maxPoints) * 100) : 0;
  return { percent, earned, maxPoints, correctCount, totalQuestions: questions.length };
}

// ─── Auto-close (count and/or date — either, both, or neither) ──────────────

export interface CertFormOpenInfo {
  isEnabled: boolean;
  maxSubmissions: number | null;
  closesAt: string | Date | null;
  formType?: string | null;
  passPercent?: number | null;
}

export function getCertFormOpenStatus(
  form: CertFormOpenInfo,
  submissionsCount: number,
  now: Date = new Date(),
): { open: boolean; reason: 'disabled' | 'max' | 'time' | null } {
  if (!form.isEnabled) return { open: false, reason: 'disabled' };
  if (form.maxSubmissions != null && submissionsCount >= form.maxSubmissions) {
    return { open: false, reason: 'max' };
  }
  if (form.closesAt) {
    const close = form.closesAt instanceof Date ? form.closesAt : new Date(form.closesAt);
    if (!Number.isNaN(close.getTime()) && now >= close) return { open: false, reason: 'time' };
  }
  return { open: true, reason: null };
}
