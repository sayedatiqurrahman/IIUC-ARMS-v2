'use client';

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { buildTemplateValues, renderTemplateDocument } from '@/lib/cert-template';

export interface TemplateCertificateHandle {
  downloadPng: (filename?: string) => Promise<void>;
  downloadPdf: (filename?: string) => Promise<void>;
}

interface Props {
  template: { html: string; css: string; name?: string };
  cert: any;
  siteUrl?: string;
  className?: string;
}

const exportStylesId = 'cert-export-styles';
const exportContainerId = 'cert-export-container';

function waitForStylesheetLink(link: HTMLLinkElement, timeoutMs = 30000): Promise<void> {
  return new Promise<void>((resolve) => {
    if ((link as any).sheet) {
      resolve();
      return;
    }
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve();
    };
    link.addEventListener('load', finish, { once: true });
    link.addEventListener('error', finish, { once: true });
    timer = setTimeout(finish, timeoutMs);
  });
}

function withTimeout(promise: Promise<unknown>, timeoutMs: number): Promise<void> {
  return Promise.race([
    promise.then(() => undefined).catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

async function waitForExportImages(container: HTMLElement) {
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(async (img) => {
      try {
        if (typeof (img as any).decode === 'function') {
          await withTimeout((img as any).decode(), 5000);
        }
      } catch {}
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
          setTimeout(resolve, 5000);
        });
      }
    }),
  );
}

async function waitForExportFonts(container: HTMLElement, cssText: string) {
  const families = new Set<string>();
  const familyRe = /font-family\s*:\s*([^;}{]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = familyRe.exec(cssText)) !== null) {
    for (const raw of match[1].split(',')) {
      const name = raw.trim().replace(/^['"]|['"]$/g, '').trim();
      if (name) families.add(name);
    }
  }
  const sample = 'Sayed Atiqur Rahman 665 commits Founder & Lead IIUC-ARMS';
  const loads: Promise<unknown>[] = [];
  try {
    for (const el of Array.from(container.querySelectorAll('*'))) {
      const cs = getComputedStyle(el);
      const fams = cs.fontFamily.split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '').trim()).filter(Boolean);
      for (const fam of fams) families.add(fam);
      const weights = Array.from(new Set(['400', cs.fontWeight || '400']));
      for (const fam of fams) {
        for (const weight of weights) {
          try {
            loads.push(document.fonts.load(`${cs.fontStyle || 'normal'} ${weight} 16px "${fam}"`, sample));
          } catch {}
        }
      }
    }
  } catch {}
  try {
    for (const face of Array.from((document.fonts as any).values?.() || []) as any[]) {
      if (face?.load) loads.push(face.load());
    }
  } catch {}
  for (const fam of Array.from(families)) {
    try {
      loads.push(document.fonts.load(`16px "${fam}"`, sample));
      loads.push(document.fonts.load(`700 16px "${fam}"`, sample));
    } catch {}
  }
  await withTimeout(Promise.allSettled(loads) as unknown as Promise<unknown>, 30000);
  try {
    await withTimeout(document.fonts.ready as unknown as Promise<unknown>, 30000);
  } catch {}
}

async function waitForFrame(iframe: HTMLIFrameElement): Promise<HTMLElement> {
  const doc = iframe.contentDocument;
  const body = doc?.body;
  if (!doc || !body) throw new Error('Certificate frame is not ready');

  // Wait for images
  const images = Array.from(doc.images || []);
  await Promise.all(
    images.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }),
    ),
  );

  // Wait for fonts
  try {
    await (doc as any).fonts?.ready;
  } catch {}

  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  return body;
}

const TemplateCertificate = forwardRef<TemplateCertificateHandle, Props>(function TemplateCertificate(
  { template, cert, siteUrl, className },
  ref,
) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [scale, setScale] = useState(1);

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
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update);
      ro.observe(el);
    }
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const resolvedSiteUrl = siteUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://arms.iiuc.net');

  useEffect(() => {
    let cancelled = false;
    const url = `${resolvedSiteUrl}/certificate/preview/${cert?.certificateId || ''}`;
    import('qrcode')
      .then((mod: any) => (mod.default || mod).toDataURL(url, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#1a1a2e', light: '#ffffff' },
      }))
      .then((dataUrl: string) => { if (!cancelled) setQrDataUrl(dataUrl); })
      .catch(() => { if (!cancelled) setQrDataUrl(''); });
    return () => { cancelled = true; };
  }, [cert?.certificateId, resolvedSiteUrl]);

  const doc = useMemo(() => {
    const values = buildTemplateValues(cert, { siteUrl: resolvedSiteUrl, qrDataUrl });
    return renderTemplateDocument(template?.html || '', template?.css || '', values);
  }, [template, cert, resolvedSiteUrl, qrDataUrl]);

  async function renderPng(): Promise<{ dataUrl: string; width: number; height: number }> {
    const iframe = iframeRef.current;
    if (!iframe) throw new Error('Certificate frame is not ready');
    const iframeDoc = iframe.contentDocument;
    if (!iframeDoc) throw new Error('Iframe document not accessible');

    // 1. Wait for everything in iframe
    await waitForFrame(iframe);

    // 2. Prepare parent context for capture
    // Copy font links and wait for them to actually load (important on slower mobile networks)
    const links = Array.from(iframeDoc.querySelectorAll('link[rel="stylesheet"]')) as HTMLLinkElement[];
    const linkWaits: Promise<void>[] = [];
    for (const link of links) {
      let parentLink = document.querySelector(`link[href="${link.href}"]`) as HTMLLinkElement | null;
      if (!parentLink) {
        parentLink = document.createElement('link');
        parentLink.rel = 'stylesheet';
        parentLink.href = link.href;
        document.head.appendChild(parentLink);
      }
      linkWaits.push(waitForStylesheetLink(parentLink));
    }
    await Promise.all(linkWaits);
    const exportFontHrefs = new Set(links.map((l) => l.href));

    // Create hidden container in parent
    let container = document.getElementById(exportContainerId);
    if (!container) {
      container = document.createElement('div');
      container.id = exportContainerId;
      document.body.appendChild(container);
    }
    Object.assign(container.style, {
      position: 'fixed',
      left: '-9999px',
      top: '0',
      width: '1123px',
      height: '794px',
      overflow: 'hidden',
      background: 'white',
      zIndex: '-100',
    });
    container.style.setProperty('text-size-adjust', '100%');
    container.style.setProperty('-webkit-text-size-adjust', '100%');
    container.innerHTML = iframeDoc.body.innerHTML;

    // Isolate and inject styles
    const rawCss = Array.from(iframeDoc.querySelectorAll('style')).map((s) => s.textContent).join('\n');
    const prefixedCss = rawCss.replace(/([^\r\n,{}]+)(?=[^{}]*{)/g, (match) => {
      return match
        .split(',')
        .map((s) => {
          const part = s.trim();
          if (!part || part.startsWith('@')) return part;
          const selector = part.replace(/\b(html|body)\b/g, `#${exportContainerId}`);
          if (selector.startsWith(`#${exportContainerId}`)) return selector;
          return `#${exportContainerId} ${selector}`;
        })
        .join(', ');
    });

    let styleTag = document.getElementById(exportStylesId) as HTMLStyleElement;
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = exportStylesId;
      document.head.appendChild(styleTag);
    }
    styleTag.textContent = prefixedCss +
      '\n#cert-export-container{line-height:normal}' +
      '\n#cert-export-container .cc-title,#cert-export-container .cc-intro,#cert-export-container .cc-text,#cert-export-container .cc-role,#cert-export-container .cc-note,#cert-export-container .cc-meta,#cert-export-container .cc-meta span,#cert-export-container .cc-presented,#cert-export-container .cc-presented span,#cert-export-container .cc-brand-name,#cert-export-container .cc-brand-sub,#cert-export-container .sig-name,#cert-export-container .sig-title,#cert-export-container .sig-designation,#cert-export-container .contrib-list li,#cert-export-container .cert-title,#cert-export-container .cert-subtitle,#cert-export-container .cert-intro,#cert-export-container .cert-meta{white-space:nowrap}' +
      '\n#cert-export-container .cc-meta span,#cert-export-container .cc-presented{flex-shrink:0}';

    try {
      // 3. Wait for fonts/images in the parent copy to be fully ready before capture
      await waitForExportFonts(container, rawCss);
      await waitForExportImages(container);
      void container.offsetHeight;
      try {
        await withTimeout(document.fonts.ready as unknown as Promise<unknown>, 30000);
      } catch {}
      await withTimeout(
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))) as unknown as Promise<unknown>,
        1000,
      );

      // 4. Capture via the browser layout engine (identical to preview);
      // fall back to canvas rendering only if that fails.
      let dataUrl = '';
      try {
        const { toPng } = await import('dom-to-image-more');
        dataUrl = await toPng(container, {
          width: 1123,
          height: 794,
          quality: 1,
          bgcolor: '#ffffff',
          pixelRatio: 2,
          ensureShown: true,
          loadExternalStyleSheet: (href) => exportFontHrefs.has(href),
          ignoreCSSRuleErrors: true,
        });
        if (!dataUrl || dataUrl.length < 1000) throw new Error('Empty capture');
      } catch {
        const { default: html2canvas } = await import('html2canvas');
        const canvas = await html2canvas(container, {
          width: 1123,
          height: 794,
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: false,
        });
        dataUrl = canvas.toDataURL('image/png');
      }

      return { dataUrl, width: 1123, height: 794 };
    } finally {
      container.innerHTML = '';
      styleTag.textContent = '';
    }
  }

  useImperativeHandle(
    ref,
    () => ({
      async downloadPng(filename?: string) {
        const { dataUrl } = await renderPng();
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = filename || `certificate-${cert?.certificateId || 'download'}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      },
      async downloadPdf(filename?: string) {
        const { dataUrl, width, height } = await renderPng();
        const { jsPDF } = await import('jspdf');
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const ratio = Math.min(pageW / width, pageH / height);
        const w = width * ratio;
        const h = height * ratio;
        pdf.addImage(dataUrl, 'PNG', (pageW - w) / 2, (pageH - h) / 2, w, h);
        pdf.save(filename || `certificate-${cert?.certificateId || 'download'}.pdf`);
      },
    }),
    [cert],
  );

  return (
    <div
      ref={wrapRef}
      className={className || 'w-full rounded-xl border border-dark-border bg-white'}
      style={{ overflow: 'hidden' }}
    >
      <div style={{ width: '100%', height: 794 * scale, position: 'relative' }}>
        <div style={{ width: 1123, height: 794, margin: '0 auto', transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <iframe
            ref={iframeRef}
            loading="lazy"
            title={`Certificate ${cert?.certificateId || ''}`}
            srcDoc={doc}
            sandbox="allow-same-origin"
            style={{ width: 1123, height: 794, border: 0, display: 'block', background: '#ffffff' }}
          />
        </div>
      </div>
    </div>
  );
});

export default TemplateCertificate;
