// Admin-built certificate forms (Google-Form style).
// Each form owns its field schema; submissions store raw values as JSON and
// additionally map known fields onto the certificate columns
// (memberName/universityId/department/...) so the existing approve→issue
// flow keeps working unchanged.

export type CertFormFieldType =
  | 'text' | 'email' | 'number' | 'tel' | 'date' | 'textarea'
  | 'select' | 'department' | 'checkbox';

export interface CertFormField {
  key: string;
  label: string;
  type: CertFormFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];      // for select
  mapTo?: string;          // certificate column: memberName | universityId | department | session | post | servicePeriod | email | eventName
}

export const CERT_FORM_FIELD_TYPES: { value: CertFormFieldType; label: string }[] = [
  { value: 'text', label: 'Short text' },
  { value: 'email', label: 'Email' },
  { value: 'number', label: 'Number' },
  { value: 'tel', label: 'Phone / WhatsApp' },
  { value: 'date', label: 'Date' },
  { value: 'textarea', label: 'Paragraph (long text)' },
  { value: 'select', label: 'Dropdown (multiple choice)' },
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

const FIELD_TYPES: CertFormFieldType[] = ['text', 'email', 'number', 'tel', 'date', 'textarea', 'select', 'department', 'checkbox'];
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

export function defaultFormFields(): CertFormField[] {
  return [
    { key: 'memberName', label: 'Full Name', type: 'text', required: true, placeholder: 'Md. Abdul Karim', mapTo: 'memberName' },
    { key: 'universityId', label: 'University ID', type: 'text', required: true, placeholder: 'Q233099', mapTo: 'universityId' },
    { key: 'department', label: 'Department', type: 'department', required: true, mapTo: 'department' },
    { key: 'post', label: 'Post / Role', type: 'text', required: false, placeholder: 'Participant', mapTo: 'post' },
    { key: 'session', label: 'Session', type: 'text', required: false, placeholder: '2022-23', mapTo: 'session' },
    { key: 'servicePeriod', label: 'Service Period', type: 'text', required: false, placeholder: '2024-2025', mapTo: 'servicePeriod' },
    { key: 'email', label: 'Email', type: 'email', required: false, placeholder: 'you@example.com', mapTo: 'email' },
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
    const options = type === 'select'
      ? (Array.isArray(f?.options) ? f.options.map((o: any) => String(o).trim()).filter(Boolean).slice(0, 50) : [])
      : undefined;
    fields.push({
      key,
      label,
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
    if (s && f.type === 'select' && f.options && f.options.length > 0 && !f.options.includes(s)) {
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
