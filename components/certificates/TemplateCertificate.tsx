'use client';

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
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

const exportFontLinks = new Map<string, Promise<void>>();

function waitForStylesheetLink(link: HTMLLinkElement): Promise<void> {
  return new Promise<void>((resolve) => {
    if (link.sheet) {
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
    timer = setTimeout(finish, 6000);
  });
}

function ensureParentStylesheetLink(href: string): Promise<void> {
  if (typeof document === 'undefined' || !href) return Promise.resolve();
  const cached = exportFontLinks.get(href);
  if (cached) return cached;
  const promise = (async () => {
    let link = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))
      .find(el => el.href === href || el.getAttribute('href') === href);
    if (!link) {
      link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.setAttribute('data-cert-export-font', '1');
      document.head.appendChild(link);
    }
    await waitForStylesheetLink(link);
  })();
  exportFontLinks.set(href, promise);
  return promise;
}

function syncExportFontFaceRules(sourceDoc: Document) {
  if (typeof document === 'undefined') return;
  const rules: string[] = [];
  for (const sheet of Array.from(sourceDoc.styleSheets || [])) {
    try {
      for (const rule of Array.from(sheet.cssRules || [])) {
        if (rule.type === CSSRule.FONT_FACE_RULE) rules.push(rule.cssText);
      }
    } catch {}
  }
  let style = document.getElementById('cert-export-font-faces') as HTMLStyleElement | null;
  if (rules.length === 0) {
    if (style) style.textContent = '';
    return;
  }
  if (!style) {
    style = document.createElement('style');
    style.id = 'cert-export-font-faces';
    document.head.appendChild(style);
  }
  style.textContent = rules.join('\n');
}

async function prepareExportFonts(iframe: HTMLIFrameElement): Promise<Set<string>> {
  const doc = iframe.contentDocument;
  if (!doc) return new Set();
  const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
  await Promise.all(links.map(waitForStylesheetLink));
  syncExportFontFaceRules(doc);
  const hrefs = new Set(links.map(link => link.href).filter(Boolean));
  await Promise.all(Array.from(hrefs).map(ensureParentStylesheetLink));
  return hrefs;
}

async function waitForFrame(iframe: HTMLIFrameElement): Promise<HTMLElement> {
  const doc = iframe.contentDocument;
  const body = doc?.body;
  if (!doc || !body) throw new Error('Certificate frame is not ready');

  const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
  await Promise.all(links.map(waitForStylesheetLink));

  try {
    await (doc as any).fonts?.ready;
  } catch {}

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
    const url = `${resolvedSiteUrl}/certificate/preview/${cert?.certificateId || ''}`;
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#1a1a2e', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [cert?.certificateId, resolvedSiteUrl]);

  const doc = useMemo(() => {
    const values = buildTemplateValues(cert, { siteUrl: resolvedSiteUrl, qrDataUrl });
    return renderTemplateDocument(template?.html || '', template?.css || '', values);
  }, [template, cert, resolvedSiteUrl, qrDataUrl]);

  async function renderPng(): Promise<{ dataUrl: string; width: number; height: number }> {
    const iframe = iframeRef.current;
    if (!iframe) throw new Error('Certificate frame is not ready');
    const body = await waitForFrame(iframe);
    const fontHrefs = await prepareExportFonts(iframe);
    const width = Math.max(body.scrollWidth, body.offsetWidth, 1123);
    const height = Math.max(body.scrollHeight, body.offsetHeight, 794);
    const { toPng } = await import('dom-to-image-more');
    const dataUrl = await toPng(body, {
      quality: 1,
      bgcolor: '#ffffff',
      width,
      height,
      style: { transform: 'none', margin: '0' },
      loadExternalStyleSheet: (href: string) => fontHrefs.has(href),
      ignoreCSSRuleErrors: true,
    });
    return { dataUrl, width, height };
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
