'use client';

import { useEffect, useState } from 'react';

export interface TeacherContact {
  phone: string;
  email: string;
}

export type TeacherContactMap = Record<string, TeacherContact>;

// Maps teacher names / short forms (normalized) → contact info (phone, then
// email fallback) from the faculty directory, so routine Course Information
// tables can show the teacher's phone number when available, otherwise their
// email. Routine cells often store variants ("Dr. Abdul Karim", "M.M.R.",
// "Karim (MMR)"), so keys are normalized by dropping titles and punctuation,
// and an unspaced compact alias is stored too (handles "MMR" vs "M.M.R.").
export function normalizeTeacherKey(value: string): string {
  return String(value || '')
    .toLowerCase()
    .replace(/\b(professor|prof|dr|mr|mrs|ms|miss)\b\.?/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findEntry(map: TeacherContactMap, teacher?: string | null): TeacherContact | null {
  if (!teacher) return null;
  const parts = String(teacher).split(/[/&+,]/).map((p) => p.trim()).filter(Boolean);
  const candidates = parts.length > 0 ? parts : [String(teacher)];
  for (const part of candidates) {
    const key = normalizeTeacherKey(part);
    if (key && map[key]) return map[key];
    const compact = key.replace(/\s+/g, '');
    if (compact && map[compact]) return map[compact];
  }
  let bestKey = '';
  let best: TeacherContact | null = null;
  for (const part of candidates) {
    const haystack = normalizeTeacherKey(part).replace(/\s+/g, '');
    for (const k of Object.keys(map)) {
      if (k.length >= 3 && haystack.includes(k) && k.length > bestKey.length) {
        bestKey = k;
        best = map[k];
      }
    }
  }
  return best;
}

export function findTeacherContact(map: TeacherContactMap, teacher?: string | null): TeacherContact | null {
  return findEntry(map, teacher);
}

export function findTeacherPhone(map: TeacherContactMap, teacher?: string | null): string {
  return findEntry(map, teacher)?.phone || '';
}

export function useTeacherContacts(): TeacherContactMap {
  const [contacts, setContacts] = useState<TeacherContactMap>({});

  useEffect(() => {
    let alive = true;
    fetch('/api/faculty')
      .then(r => r.json())
      .then(d => {
        if (!alive) return;
        const map: TeacherContactMap = {};
        const addKey = (raw: any, contact: TeacherContact) => {
          const key = normalizeTeacherKey(String(raw || ''));
          if (!key) return;
          if (!map[key]) map[key] = contact;
          const compact = key.replace(/\s+/g, '');
          if (compact && !map[compact]) map[compact] = contact;
        };
        for (const f of (d.members || []) as any[]) {
          const phone = String(f?.phone || f?.whatsapp || '').trim();
          const email = String(f?.email || '').trim();
          if (!phone && !email) continue;
          const contact: TeacherContact = { phone, email };
          addKey(f.name, contact);
          addKey(f.shortForm, contact);
        }
        setContacts(map);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  return contacts;
}

export function useTeacherPhones(): Record<string, string> {
  const contacts = useTeacherContacts();
  const [phones, setPhones] = useState<Record<string, string>>({});
  useEffect(() => {
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(contacts)) {
      if (v.phone) map[k] = v.phone;
    }
    setPhones(map);
  }, [contacts]);
  return phones;
}
