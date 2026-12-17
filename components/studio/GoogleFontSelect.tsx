'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { GOOGLE_FONTS, GOOGLE_FONT_FAMILIES, fetchAllGoogleFonts, loadGoogleFont, normalizeFontFamily, type GoogleFontCategory } from '@/lib/google-fonts';

interface Props {
  value?: string;
  onChange: (family: string) => void;
  label?: string;
  placeholder?: string;
  allowDefault?: boolean;
  defaultLabel?: string;
  className?: string;
  compact?: boolean;
}

const CATEGORY_LABEL: Record<GoogleFontCategory, string> = {
  script: 'Script',
  serif: 'Serif',
  'sans-serif': 'Sans',
  display: 'Display',
  monospace: 'Mono',
  arabic: 'Arabic',
  bengali: 'Bengali',
};

const CATEGORY_ORDER: GoogleFontCategory[] = ['script', 'serif', 'sans-serif', 'display', 'monospace', 'arabic', 'bengali'];

export default function GoogleFontSelect({
  value,
  onChange,
  label,
  placeholder = 'Search Google Fonts...',
  allowDefault = false,
  defaultLabel = 'Default (site font)',
  className = '',
  compact = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [remoteFonts, setRemoteFonts] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = normalizeFontFamily(value);

  useEffect(() => {
    if (current) loadGoogleFont(current);
  }, [current]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetchAllGoogleFonts().then(list => {
      if (!cancelled && list.length > 0) setRemoteFonts(list);
    });
    const timer = setTimeout(() => inputRef.current?.focus(), 30);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, GoogleFontCategory>();
    for (const f of GOOGLE_FONTS) map.set(f.family.toLowerCase(), f.category);
    return map;
  }, []);

  const allFamilies = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    const add = (name: string) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(name);
    };
    if (current) add(current);
    for (const f of GOOGLE_FONT_FAMILIES) add(f);
    for (const f of remoteFonts) add(f);
    return out;
  }, [current, remoteFonts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allFamilies;
    return allFamilies.filter(f => f.toLowerCase().includes(q));
  }, [allFamilies, query]);

  const grouped = useMemo(() => {
    if (query.trim()) return null;
    const groups = new Map<GoogleFontCategory, string[]>();
    for (const family of filtered) {
      const category = categoryMap.get(family.toLowerCase()) || 'display';
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category)!.push(family);
    }
    return CATEGORY_ORDER
      .map(cat => ({ category: cat, families: groups.get(cat) || [] }))
      .filter(g => g.families.length > 0);
  }, [filtered, categoryMap, query]);

  function choose(family: string) {
    const next = normalizeFontFamily(family);
    onChange(next);
    setOpen(false);
    setQuery('');
    if (next) loadGoogleFont(next);
  }

  const buttonHeight = compact ? 'py-1.5 text-[0.72rem]' : 'py-2.5 text-sm';

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {label && (
        <label className="text-[0.68rem] text-dark-text2 mb-1 block font-semibold">{label}</label>
      )}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3 ${buttonHeight} rounded-lg border border-dark-border bg-dark-bg text-dark-text outline-none focus:border-qsis cursor-pointer text-left`}
      >
        <span
          className="truncate"
          style={current ? { fontFamily: `"${current}", cursive, serif` } : undefined}
        >
          {current || defaultLabel}
        </span>
        <i className={`fas fa-chevron-${open ? 'up' : 'down'} text-dark-text3 text-[0.6rem] shrink-0`}></i>
      </button>

      {open && (
        <div className="absolute z-[80] left-0 right-0 mt-1 rounded-xl border border-dark-border bg-dark-bg2 shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-dark-border">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={placeholder}
              className="w-full px-2.5 py-1.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs outline-none focus:border-qsis"
            />
          </div>
          <div className="max-h-64 overflow-y-auto py-1">
            {allowDefault && (
              <button
                type="button"
                onClick={() => choose('')}
                className={`w-full text-left px-3 py-1.5 text-xs hover:bg-dark-bg3 transition cursor-pointer ${
                  !current ? 'text-qsis font-semibold bg-qsis/10' : 'text-dark-text2'
                }`}
              >
                {defaultLabel}
              </button>
            )}
            {grouped ? (
              grouped.map(group => (
                <div key={group.category}>
                  <div className="px-3 pt-2 pb-1 text-[0.58rem] uppercase tracking-wider text-dark-text3 font-bold">
                    {CATEGORY_LABEL[group.category]}
                  </div>
                  {group.families.map(family => (
                    <FontOption
                      key={family}
                      family={family}
                      active={family.toLowerCase() === current.toLowerCase()}
                      onSelect={() => choose(family)}
                    />
                  ))}
                </div>
              ))
            ) : filtered.length > 0 ? (
              filtered.map(family => (
                <FontOption
                  key={family}
                  family={family}
                  active={family.toLowerCase() === current.toLowerCase()}
                  onSelect={() => choose(family)}
                />
              ))
            ) : (
              <div className="px-3 py-4 text-center text-[0.7rem] text-dark-text3">
                No matching font found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function FontOption({ family, active, onSelect }: { family: string; active: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onMouseEnter={() => loadGoogleFont(family)}
      onClick={onSelect}
      className={`w-full text-left px-3 py-1.5 text-xs transition cursor-pointer truncate ${
        active ? 'text-qsis font-semibold bg-qsis/10' : 'text-dark-text hover:bg-dark-bg3'
      }`}
    >
      <span style={{ fontFamily: `"${family}", cursive, serif` }}>{family}</span>
    </button>
  );
}
