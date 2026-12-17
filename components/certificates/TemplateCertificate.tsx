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

const exportStylesId = 'cert-export-styles';
const exportContainerId = 'cert-export-container';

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
    const iframeDoc = iframe.contentDocument;
    if (!iframeDoc) throw new Error('Iframe document not accessible');

    // 1. Wait for everything in iframe
    await waitForFrame(iframe);

    // 2. Prepare parent context for capture
    // Copy font links
    const links = Array.from(iframeDoc.querySelectorAll('link[rel="stylesheet"]')) as HTMLLinkElement[];
    for (const link of links) {
      if (!document.querySelector(`link[href="${link.href}"]`)) {
        const l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = link.href;
        document.head.appendChild(l);
      }
    }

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
          return selector === `#${exportContainerId}` ? selector : `#${exportContainerId} ${selector}`;
        })
        .join(', ');
    });

    let styleTag = document.getElementById(exportStylesId) as HTMLStyleElement;
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = exportStylesId;
      document.head.appendChild(styleTag);
    }
    styleTag.textContent = prefixedCss;

    try {
      // 3. Final wait for parent
      await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      // 4. Capture
      const { toPng } = await import('dom-to-image-more');
      const dataUrl = await toPng(container, {
        width: 1123,
        height: 794,
        quality: 1,
        bgcolor: '#ffffff',
        pixelRatio: 2,
        loadExternalStyleSheet: (href) => href.includes('fonts.googleapis.com'),
        ignoreCSSRuleErrors: true,
      });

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
