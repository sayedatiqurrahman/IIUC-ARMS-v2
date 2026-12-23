'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { buildTemplateValues, renderTemplateDocument, buildVisualTemplate } from '@/lib/cert-template';
import { CertTheme, THEME_PRESETS, resolveDesign } from '@/lib/cert-theme';
import GoogleFontSelect from '@/components/studio/GoogleFontSelect';
import { downscaleImage } from '@/lib/image-upload';

// Canva-style direct editor: the certificate itself is the editing surface.
// Click any text on the canvas and type; style controls for the selected
// element appear in the side panel. Nothing commits (and the canvas never
// reloads mid-typing) until the element loses focus.

interface Props {
  theme: CertTheme;
  onChange: (theme: CertTheme) => void;
  cert: any;
  onBlank?: () => void;
}

const FIELD_META: Record<string, { label: string; fontKey?: 'titleFontSize' | 'subtitleFontSize' | 'bodySize'; fontRange?: [number, number]; colorKey?: 'primary' | 'secondary' | 'text' }> = {
  mainTitle: { label: 'Main Title', fontKey: 'titleFontSize', fontRange: [24, 96], colorKey: 'primary' },
  subtitle: { label: 'Subtitle', fontKey: 'subtitleFontSize', fontRange: [8, 30], colorKey: 'secondary' },
  intro: { label: 'Intro line', fontKey: 'bodySize', fontRange: [7, 20], colorKey: 'text' },
  appreciation: { label: 'Appreciation paragraph', fontKey: 'bodySize', fontRange: [7, 20], colorKey: 'text' },
  closing: { label: 'Closing line', colorKey: 'secondary' },
  certIdLabel: { label: 'Certificate ID label', colorKey: 'text' },
  issuedLabel: { label: 'Issued label', colorKey: 'text' },
  verifiedLabel: { label: 'Verification line', colorKey: 'text' },
  scanLabel: { label: 'QR caption', colorKey: 'text' },
  bismillahText: { label: 'Bismillah line', colorKey: 'primary' },
};

const rgb = (c: [number, number, number]) => `rgb(${c.join(',')})`;
const toHex = (c: [number, number, number]) => '#' + c.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
};

export default function VisualCertEditor({ theme, onChange, cert, onBlank }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const editingRef = useRef(false);
  const committedRef = useRef<CertTheme>(theme);
  const [scale, setScale] = useState(0.6);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [committed, setCommitted] = useState<CertTheme>(theme);
  useEffect(() => { committedRef.current = committed; }, [committed]);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedText, setSelectedText] = useState('');

  // Keep canvas in sync with external theme changes (presets, blank, panel).
  useEffect(() => {
    if (!editingRef.current) setCommitted(theme);
  }, [theme]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const cs = getComputedStyle(el);
      const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const width = el.clientWidth - pad;
      if (width > 0) setScale(Math.min(1, width / 1123));
    };
    update();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(update); ro.observe(el); }
    window.addEventListener('resize', update);
    return () => { ro?.disconnect(); window.removeEventListener('resize', update); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const url = `${window.location.origin}/certificate/preview/${cert?.certificateId || ''}`;
    import('qrcode')
      .then((mod: any) => (mod.default || mod).toDataURL(url, { width: 320, margin: 2, errorCorrectionLevel: 'H', color: { dark: '#1a1a2e', light: '#ffffff' } }))
      .then((d: string) => { if (!cancelled) setQrDataUrl(d); })
      .catch(() => { if (!cancelled) setQrDataUrl(''); });
    return () => { cancelled = true; };
  }, [cert?.certificateId]);

  const doc = useMemo(() => {
    const tpl = buildVisualTemplate(committed);
    const values = buildTemplateValues(cert, { qrDataUrl });
    return renderTemplateDocument(tpl.html, tpl.css, values);
  }, [committed, cert, qrDataUrl]);

  function commitFromCanvas() {
    const iframe = iframeRef.current;
    const d = iframe?.contentDocument;
    if (!d) return;
    const text: Record<string, string> = { ...(committed.design?.text || {}) };
    d.querySelectorAll('[data-token]').forEach((el: any) => {
      el.addEventListener('click', () => {
        setSelected('token:' + (el.getAttribute('data-token') || ''));
        setSelectedText('');
      });
    });
    d.querySelectorAll('[data-vfield]').forEach((el: any) => {
      text[el.getAttribute('data-vfield')] = (el.textContent || '').trim();
    });
    const next: CertTheme = {
      ...committed,
      design: { ...(committed.design || {}), text },
    };
    editingRef.current = false;
    setCommitted(next);
    onChange(next);
  }

  function setupCanvas() {
    const iframe = iframeRef.current;
    const d = iframe?.contentDocument;
    if (!d) return;
    const style = d.createElement('style');
    style.textContent =
      '[data-vfield]{cursor:grab;border-radius:4px}' +
      '[data-vfield]:hover,[data-token]:hover,[data-shape]:hover,[data-image]:hover{outline:1.5px dashed #14b8a6;outline-offset:3px}' +
      '[data-vfield]:focus{outline:2px solid #14b8a6;outline-offset:3px}' +
      '[data-vfield]:empty{display:block!important;min-height:1.15em;min-width:90px}' +
      '[data-vfield]:empty::before{content:attr(data-placeholder);color:#9aa0a6;font-style:italic;font-size:.7em}' +
      '[data-token]{cursor:grab;border-radius:4px}' +
      '[data-shape],[data-image]{cursor:grab}' +
      '[data-el-selected]{outline:2px solid #14b8a6!important;outline-offset:3px}';
    d.head.appendChild(style);

    const selectEl = (el: any, sel: string, text: string) => {
      d.querySelectorAll('[data-el-selected]').forEach((n: any) => n.removeAttribute('data-el-selected'));
      el.setAttribute('data-el-selected', 'true');
      setSelected(sel);
      setSelectedText(text);
    };

    const basePosFor = (key: string) => {
      const designNow = resolveDesign((committedRef.current as any)?.design);
      if (key.startsWith('shape:')) {
        const sh = (designNow.shapes || []).find((x: any) => x.id === key.slice(6));
        return { x: sh?.x || 0, y: sh?.y || 0 };
      }
      if (key.startsWith('image:')) {
        const im = (designNow.images || []).find((x: any) => x.id === key.slice(6));
        return { x: im?.x || 0, y: im?.y || 0 };
      }
      const pos = (designNow.positions || {})[key];
      return { x: pos?.x || 0, y: pos?.y || 0 };
    };

    const applyLive = (el: any, key: string, pos: { x: number; y: number }) => {
      if (key.startsWith('shape:') || key.startsWith('image:')) {
        el.style.left = pos.x + 'px';
        el.style.top = pos.y + 'px';
      } else {
        el.style.transform = `translate(${pos.x}px,${pos.y}px)`;
      }
    };

    const commitPosition = (key: string, pos: { x: number; y: number }) => {
      patchTheme(t => {
        const designNow = resolveDesign(t.design);
        if (key.startsWith('shape:')) {
          const id = key.slice(6);
          return { ...t, design: { ...designNow, shapes: (designNow.shapes || []).map((sh: any) => sh.id === id ? { ...sh, x: pos.x, y: pos.y } : sh) } };
        }
        if (key.startsWith('image:')) {
          const id = key.slice(6);
          return { ...t, design: { ...designNow, images: (designNow.images || []).map((im: any) => im.id === id ? { ...im, x: pos.x, y: pos.y } : im) } };
        }
        return { ...t, design: { ...designNow, positions: { ...(designNow.positions || {}), [key]: pos } } };
      });
    };

    const attachDrag = (el: any, key: string) => {
      el.addEventListener('pointerdown', (e: any) => {
        if (el.getAttribute('contenteditable') === 'true' && d.activeElement === el) return;
        const startX = e.clientX; const startY = e.clientY;
        const base = basePosFor(key);
        let dragging = false;
        let cur = { ...base };
        const move = (ev: any) => {
          const dx = ev.clientX - startX; const dy = ev.clientY - startY;
          if (!dragging && Math.hypot(dx, dy) < 3) return;
          dragging = true;
          cur = { x: Math.round(base.x + dx), y: Math.round(base.y + dy) };
          applyLive(el, key, cur);
        };
        const up = () => {
          d.removeEventListener('pointermove', move);
          d.removeEventListener('pointerup', up);
          if (dragging) commitPosition(key, cur);
        };
        d.addEventListener('pointermove', move);
        d.addEventListener('pointerup', up);
      });
    };

    d.querySelectorAll('[data-token]').forEach((el: any) => {
      const key = el.getAttribute('data-token') || '';
      attachDrag(el, key);
      el.addEventListener('click', () => selectEl(el, 'token:' + key, ''));
    });
    d.querySelectorAll('[data-shape]').forEach((el: any) => {
      const key = 'shape:' + (el.getAttribute('data-shape') || '');
      attachDrag(el, key);
      el.addEventListener('click', () => selectEl(el, key, ''));
    });
    d.querySelectorAll('[data-image]').forEach((el: any) => {
      const key = 'image:' + (el.getAttribute('data-image') || '');
      attachDrag(el, key);
      el.addEventListener('click', () => selectEl(el, key, ''));
    });
    d.querySelectorAll('[data-vfield]').forEach((el: any) => {
      const field = el.getAttribute('data-vfield');
      attachDrag(el, field);
      el.addEventListener('click', () => selectEl(el, field, el.textContent || ''));
      el.addEventListener('dblclick', () => {
        el.setAttribute('contenteditable', 'true');
        el.focus();
        try {
          const range = d.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          const sel = d.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
        } catch {}
      });
      el.addEventListener('focus', () => {
        editingRef.current = true;
        selectEl(el, field, el.textContent || '');
      });
      el.addEventListener('blur', () => {
        el.setAttribute('contenteditable', 'false');
        setTimeout(() => commitFromCanvas(), 80);
      });
    });
  }

  function focusField(field: string) {
    const d = iframeRef.current?.contentDocument;
    const el: any = d?.querySelector(`[data-vfield="${field}"]`);
    if (el) {
      el.setAttribute('contenteditable', 'true');
      el.focus();
    }
  }

  function patchTheme(patch: (t: CertTheme) => CertTheme) {
    const next = patch(committed);
    setCommitted(next);
    onChange(next);
  }

  const design = resolveDesign(committed.design);
  const meta = selected ? FIELD_META[selected] : null;
  const fontVal = meta?.fontKey ? (design.fonts[meta.fontKey] ?? 0) : 0;

  function applySelectedStyle(patch: { text?: string; fontSize?: number; colorHex?: string }) {
    if (!selected) return;
    if (patch.text !== undefined) setSelectedText(patch.text);
    patchTheme(t => {
      const d = resolveDesign(t.design);
      const next: CertTheme = { ...t, design: d };
      if (patch.text !== undefined) next.design!.text = { ...d.text, [selected]: patch.text };
      if (patch.fontSize !== undefined && meta?.fontKey) {
        next.design!.fonts = { ...d.fonts, [meta.fontKey]: patch.fontSize };
      }
      if (patch.colorHex !== undefined && meta?.colorKey) {
        next.colors = { ...t.colors, [meta.colorKey]: fromHex(patch.colorHex) };
      }
      return next;
    });
  }

  return (
    <div className="flex flex-col lg:flex-row gap-3">
      {/* ── Canvas ── */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <p className="text-[0.68rem] text-dark-text2">
            <i className="fas fa-hand-pointer text-qsis mr-1"></i>
            <strong className="text-dark-text">Click any text on the certificate and type</strong> — click outside to apply. Data fields (name, QR, dates, logos) update automatically when issuing.
          </p>
          {onBlank && (
            <button type="button" onClick={onBlank}
              className="px-2.5 py-1.5 rounded-lg border border-dashed border-qsis/40 bg-qsis/5 text-qsis text-[0.68rem] font-semibold hover:bg-qsis/10 transition cursor-pointer">
              <i className="fas fa-file-circle-plus mr-1"></i>Blank theme
            </button>
          )}
        </div>
        <div ref={wrapRef} className="w-full rounded-xl border border-dark-border bg-white" style={{ overflow: 'hidden' }}>
          <div style={{ width: '100%', height: 794 * scale, position: 'relative' }}>
            <div style={{ width: 1123, height: 794, margin: '0 auto', transform: `scale(${scale})`, transformOrigin: 'top left' }}>
              <iframe
                ref={iframeRef}
                title="Visual certificate editor"
                srcDoc={doc}
                sandbox="allow-same-origin"
                onLoad={setupCanvas}
                style={{ width: 1123, height: 794, border: 0, display: 'block', background: '#ffffff' }}
              />
            </div>
          </div>
        </div>
        <p className="text-[0.62rem] text-dark-text3 mt-1.5">Tip: clear a line&apos;s text completely and it disappears from the certificate.</p>
      </div>

      {/* ── Side panel ── */}
      <div className="w-full lg:w-64 shrink-0 space-y-3">
        <div className="rounded-xl border border-dark-border bg-dark-bg p-3">
          <p className="text-[0.68rem] font-bold text-dark-text2 mb-2"><i className="fas fa-layer-group mr-1"></i>ELEMENTS — click to edit on canvas</p>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(FIELD_META).map(([key, m]) => (
              <button key={key} type="button" onClick={() => focusField(key)}
                className={`px-2 py-1 rounded-md text-[0.66rem] font-semibold transition cursor-pointer border-none ${selected === key ? 'bg-qsis text-white' : 'bg-dark-bg3 text-dark-text2 hover:text-qsis'}`}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-dark-border bg-dark-bg p-3">
          <p className="text-[0.68rem] font-bold text-dark-text2 mb-2"><i className="fas fa-sliders-h mr-1"></i>{meta ? `SELECTED: ${meta.label.toUpperCase()}` : 'SELECTED ELEMENT'}</p>
          {selected?.startsWith('token:') ? (
            <div className="rounded-lg border border-violet-500/40 bg-violet-500/10 p-3">
              <p className="text-[0.7rem] font-bold text-violet-300"><i className="fas fa-database mr-1"></i>DATA FIELD — {selected.slice(6)}</p>
              <p className="text-[0.68rem] text-dark-text2 mt-1">
                This part is filled automatically for every recipient at issue time (name, ID, date, QR, logos, signatures…). You control its look via the template CSS (HTML mode) and the design controls — the sample values above are just a preview.
              </p>
            </div>
          ) : meta ? (
            <div className="space-y-2.5">
              <textarea value={selectedText} rows={2}
                onChange={e => setSelectedText(e.target.value)}
                onBlur={e => applySelectedStyle({ text: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis resize-y" />
              {meta.fontKey && meta.fontRange && (
                <div>
                  <label className="text-[0.65rem] text-dark-text2 block mb-1">Font size: {fontVal}px</label>
                  <input type="range" min={meta.fontRange[0]} max={meta.fontRange[1]} value={fontVal}
                    onChange={e => applySelectedStyle({ fontSize: Number(e.target.value) })} className="w-full accent-qsis" />
                </div>
              )}
              {meta.colorKey && (
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[0.65rem] text-dark-text2">Text color</label>
                  <input type="color" value={toHex(committed.colors[meta.colorKey])}
                    onChange={e => applySelectedStyle({ colorHex: e.target.value })}
                    className="w-10 h-8 rounded cursor-pointer border border-dark-border bg-transparent" />
                </div>
              )}
            </div>
          ) : (
            <p className="text-[0.68rem] text-dark-text3">Click a text element on the certificate (or above) to edit its words, size and color here.</p>
          )}
        </div>

        {(() => {
          const selKey = selected;
          const posKey = selKey?.startsWith('token:') ? selKey.slice(6) : selKey;
          const selShape = selKey?.startsWith('shape:') ? (design.shapes || []).find((x: any) => x.id === selKey.slice(6)) : null;
          const selImage = selKey?.startsWith('image:') ? (design.images || []).find((x: any) => x.id === selKey.slice(6)) : null;
          const selPos = selShape ? { x: selShape.x, y: selShape.y } : selImage ? { x: selImage.x, y: selImage.y } : (posKey ? (design.positions?.[posKey] || { x: 0, y: 0 }) : { x: 0, y: 0 });
          const isAbs = !!selShape || !!selImage;
          const applyPos = (x: number, y: number) => {
            if (!posKey) return;
            patchTheme(t => {
              const dn = resolveDesign(t.design);
              if (selShape) return { ...t, design: { ...dn, shapes: (dn.shapes || []).map((sh: any) => sh.id === selShape.id ? { ...sh, x, y } : sh) } };
              if (selImage) return { ...t, design: { ...dn, images: (dn.images || []).map((im: any) => im.id === selImage.id ? { ...im, x, y } : im) } };
              return { ...t, design: { ...dn, positions: { ...(dn.positions || {}), [posKey]: { x, y } } } };
            });
          };
          const elSt = posKey && !selShape && !selImage ? (design.elementStyles?.[posKey] || {}) : {};
          const applyElSt = (patch: any) => {
            if (!posKey) return;
            patchTheme(t => {
              const dn = resolveDesign(t.design);
              if (selShape) return { ...t, design: { ...dn, shapes: (dn.shapes || []).map((sh: any) => sh.id === selShape.id ? { ...sh, ...patch } : sh) } };
              if (selImage) return { ...t, design: { ...dn, images: (dn.images || []).map((im: any) => im.id === selImage.id ? { ...im, ...patch } : im) } };
              return { ...t, design: { ...dn, elementStyles: { ...(dn.elementStyles || {}), [posKey]: { ...(dn.elementStyles?.[posKey] || {}), ...patch } } } };
            });
          };
          if (!selKey) return null;
          return (
            <div className="rounded-xl border border-dark-border bg-dark-bg p-3 space-y-3">
              <p className="text-[0.68rem] font-bold text-dark-text2"><i className="fas fa-move mr-1"></i>POSITION &amp; BOX — {selKey}</p>
              <div>
                <label className="text-[0.65rem] text-dark-text2 block mb-1">Move X: {selPos.x}px <span className="text-dark-text3">(or drag the element on canvas)</span></label>
                <input type="range" min={isAbs ? 0 : -300} max={isAbs ? 1050 : 300} value={selPos.x} onChange={e => applyPos(Number(e.target.value), selPos.y)} className="w-full accent-qsis" />
              </div>
              <div>
                <label className="text-[0.65rem] text-dark-text2 block mb-1">Move Y: {selPos.y}px</label>
                <input type="range" min={isAbs ? 0 : -300} max={isAbs ? 720 : 300} value={selPos.y} onChange={e => applyPos(selPos.x, Number(e.target.value))} className="w-full accent-qsis" />
              </div>
              {!selImage && (
                <>
                  <div>
                    <label className="text-[0.65rem] text-dark-text2 block mb-1">Border width: {selShape ? (selShape.borderWidth || 0) : (elSt.borderWidth || 0)}px</label>
                    <input type="range" min={0} max={12} value={selShape ? (selShape.borderWidth || 0) : (elSt.borderWidth || 0)}
                      onChange={e => applyElSt({ borderWidth: Number(e.target.value) })} className="w-full accent-qsis" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[0.65rem] text-dark-text2">Border color</label>
                    <input type="color" value={selShape ? (selShape.borderColor || '#111827') : (elSt.borderColor || '#111827')}
                      onChange={e => applyElSt({ borderColor: e.target.value })} className="w-10 h-8 rounded cursor-pointer border border-dark-border bg-transparent" />
                  </div>
                  <div>
                    <label className="text-[0.65rem] text-dark-text2 block mb-1">Corner radius: {selShape ? (selShape.borderRadius ?? 8) : selImage ? (selImage.borderRadius ?? 8) : (elSt.borderRadius || 0)}px</label>
                    <input type="range" min={0} max={60} value={selShape ? (selShape.borderRadius ?? 8) : selImage ? (selImage.borderRadius ?? 8) : (elSt.borderRadius || 0)}
                      onChange={e => applyElSt({ borderRadius: Number(e.target.value) })} className="w-full accent-qsis" />
                  </div>
                </>
              )}
              {selImage && (
                <div>
                  <label className="text-[0.65rem] text-dark-text2 block mb-1">Corner radius: {selImage.borderRadius ?? 8}px</label>
                  <input type="range" min={0} max={60} value={selImage.borderRadius ?? 8}
                    onChange={e => applyElSt({ borderRadius: Number(e.target.value) })} className="w-full accent-qsis" />
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <label className="text-[0.65rem] text-dark-text2">Background</label>
                <span className="flex items-center gap-1.5">
                  <input type="color" value={selShape ? (selShape.fill || '#059669') : (elSt.background && elSt.background.startsWith('#') ? elSt.background : '#ffffff')}
                    onChange={e => applyElSt(selShape ? { fill: e.target.value } : { background: e.target.value })} className="w-10 h-8 rounded cursor-pointer border border-dark-border bg-transparent" />
                  {!selShape && <button type="button" onClick={() => applyElSt({ background: '' })} className="text-[0.65rem] text-dark-text3 hover:text-dark-text bg-transparent border-none cursor-pointer">Clear</button>}
                </span>
              </div>
              {selShape && (
                <>
                  <div>
                    <label className="text-[0.65rem] text-dark-text2 block mb-1">Shape width: {selShape.w}px</label>
                    <input type="range" min={10} max={1000} value={selShape.w} onChange={e => applyElSt({ w: Number(e.target.value) })} className="w-full accent-qsis" />
                  </div>
                  <div>
                    <label className="text-[0.65rem] text-dark-text2 block mb-1">Shape height: {selShape.h}px</label>
                    <input type="range" min={3} max={700} value={selShape.h} onChange={e => applyElSt({ h: Number(e.target.value) })} className="w-full accent-qsis" />
                  </div>
                  <button type="button" onClick={() => patchTheme(t => { const dn = resolveDesign(t.design); return { ...t, design: { ...dn, shapes: (dn.shapes || []).filter((sh: any) => sh.id !== selShape.id) } }; })}
                    className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 text-[0.7rem] font-semibold hover:bg-red-500/25 transition cursor-pointer border-none">
                    <i className="fas fa-trash mr-1"></i>Delete shape
                  </button>
                </>
              )}
              {selImage && (
                <>
                  <div>
                    <label className="text-[0.65rem] text-dark-text2 block mb-1">Image width: {selImage.w}px</label>
                    <input type="range" min={40} max={900} value={selImage.w} onChange={e => applyElSt({ w: Number(e.target.value) })} className="w-full accent-qsis" />
                  </div>
                  <button type="button" onClick={() => patchTheme(t => { const dn = resolveDesign(t.design); return { ...t, design: { ...dn, images: (dn.images || []).filter((im: any) => im.id !== selImage.id) } }; })}
                    className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 text-[0.7rem] font-semibold hover:bg-red-500/25 transition cursor-pointer border-none">
                    <i className="fas fa-trash mr-1"></i>Delete image
                  </button>
                </>
              )}
            </div>
          );
        })()}

        <div className="rounded-xl border border-dark-border bg-dark-bg p-3 space-y-2.5">
          <p className="text-[0.68rem] font-bold text-dark-text2"><i className="fas fa-shapes mr-1"></i>ADD SHAPE / IMAGE</p>
          <div className="flex flex-wrap gap-1.5">
            {(['rect', 'circle', 'line', 'diamond'] as const).map(kind => (
              <button key={kind} type="button"
                onClick={() => patchTheme(t => {
                  const dn = resolveDesign(t.design);
                  const id = 'sh' + Math.random().toString(36).slice(2, 8);
                  return { ...t, design: { ...dn, shapes: [...(dn.shapes || []), { id, kind, x: 460, y: 340, w: kind === 'line' ? 320 : 180, h: kind === 'line' ? 4 : kind === 'circle' ? 140 : 120, fill: '#059669', borderWidth: 0, borderColor: '#111827', borderRadius: 8 }] } };
                })}
                className="px-2.5 py-1.5 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.68rem] font-semibold hover:text-qsis transition cursor-pointer border-none capitalize">
                <i className={`fas ${kind === 'circle' ? 'fa-circle' : kind === 'line' ? 'fa-minus' : kind === 'diamond' ? 'fa-diamond' : 'fa-square'} mr-1`}></i>{kind === 'rect' ? 'Rectangle' : kind}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-dark-bg3 text-dark-text2 text-[0.72rem] font-semibold hover:text-qsis transition cursor-pointer w-fit">
            <i className="fas fa-image"></i>Add image
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
              onChange={async e => {
                const file = e.target.files?.[0];
                e.currentTarget.value = '';
                if (!file) return;
                try {
                  const src = await downscaleImage(file, 900, 900);
                  patchTheme(t => {
                    const dn = resolveDesign(t.design);
                    const id = 'im' + Math.random().toString(36).slice(2, 8);
                    return { ...t, design: { ...dn, images: [...(dn.images || []), { id, src, x: 420, y: 280, w: 260, borderRadius: 8 }] } };
                  });
                } catch { alert('Could not read that image'); }
              }} />
          </label>
          <p className="text-[0.62rem] text-dark-text3">Drag any element, shape or image on the canvas to move it. Double-click text to type. Shapes/images sit behind the text as decoration.</p>
        </div>

        <div className="rounded-xl border border-dark-border bg-dark-bg p-3 space-y-2.5">
          <p className="text-[0.68rem] font-bold text-dark-text2"><i className="fas fa-palette mr-1"></i>DESIGN</p>
          <div>
            <label className="text-[0.65rem] text-dark-text2 block mb-1.5">Start from preset theme (applies full design)</label>
            <select value={committed.name || ''} onChange={e => {
              const preset = THEME_PRESETS.find(x => x.name === e.target.value);
              if (preset) patchTheme(() => JSON.parse(JSON.stringify(preset)));
            }} className="w-full px-2.5 py-2 rounded-lg border border-dark-border bg-dark-bg2 text-dark-text text-xs outline-none focus:border-qsis">
              <option value="">Custom / current design</option>
              {THEME_PRESETS.map(pr => <option key={pr.name} value={pr.name}>{pr.displayName}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[0.65rem] text-dark-text2 block mb-1.5">Color presets</label>
            <div className="flex flex-wrap gap-1.5">
              {THEME_PRESETS.map(p => (
                <button key={p.name} type="button" title={p.displayName}
                  onClick={() => patchTheme(t => ({ ...t, colors: { ...p.colors } }))}
                  className="w-7 h-7 rounded-full border border-dark-border cursor-pointer transition hover:scale-110"
                  style={{ background: `linear-gradient(135deg, ${rgb(p.colors.primary)} 50%, ${rgb(p.colors.secondary)} 50%)` }} />
              ))}
            </div>
          </div>
          {(['background', 'primary', 'secondary', 'text'] as const).map(k => (
            <div key={k} className="flex items-center justify-between gap-2">
              <label className="text-[0.65rem] text-dark-text2 capitalize">{k === 'text' ? 'Body text' : k}</label>
              <input type="color" value={toHex(committed.colors[k])}
                onChange={e => patchTheme(t => ({ ...t, colors: { ...t.colors, [k]: fromHex(e.target.value) } }))}
                className="w-10 h-8 rounded cursor-pointer border border-dark-border bg-transparent" />
            </div>
          ))}
          <GoogleFontSelect
            label="Recipient name font"
            value={design.fonts.nameScriptFont || 'Dynalight'}
            onChange={family => patchTheme(t => ({ ...t, design: { ...resolveDesign(t.design), fonts: { ...resolveDesign(t.design).fonts, nameScriptFont: family || 'Dynalight' } } }))}
            placeholder="Search all Google Fonts..."
            defaultLabel="Dynalight (default)"
          />
          <div>
            <label className="text-[0.65rem] text-dark-text2 block mb-1">Recipient name size: {design.fonts.nameSize || 28}px</label>
            <input type="range" min={14} max={44} value={design.fonts.nameSize || 28}
              onChange={e => patchTheme(t => ({ ...t, design: { ...resolveDesign(t.design), fonts: { ...resolveDesign(t.design).fonts, nameSize: Number(e.target.value) } } }))}
              className="w-full accent-qsis" />
          </div>
          <div>
            <label className="text-[0.65rem] text-dark-text2 block mb-1">Title letter spacing: {design.fonts.titleLetterSpacing ?? 6}px</label>
            <input type="range" min={0} max={18} value={design.fonts.titleLetterSpacing ?? 6}
              onChange={e => patchTheme(t => ({ ...t, design: { ...resolveDesign(t.design), fonts: { ...resolveDesign(t.design).fonts, titleLetterSpacing: Number(e.target.value) } } }))}
              className="w-full accent-qsis" />
          </div>
        </div>
      </div>
    </div>
  );
}
