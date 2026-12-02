/**
 * Export utilities for saving current SVG diagrams or HTML tables as standalone SVG or 2x PNG files.
 */

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

function collectThemeVariables(): Record<string, string> {
  const cs = getComputedStyle(document.documentElement);
  const keys = [
    'bg-canvas',
    'bg-surface',
    'bg-subtle',
    'border-hairline',
    'border-strong',
    'text-primary',
    'text-muted',
    'accent',
    'accent-soft',
    'accent-border',
    'ok',
    'ok-soft',
    'warn',
    'warn-soft',
    'warn-text',
    'bad',
    'bad-soft',
  ];
  const map: Record<string, string> = {};
  for (const k of keys) {
    map[k] = cs.getPropertyValue(`--${k}`).trim();
  }
  return map;
}

function inlineCssVars(cssText: string, vars: Record<string, string>): string {
  return cssText.replace(/var\(--([\w-]+)\)/g, (match, name: string) => vars[name] || match);
}

export function exportStageAsSvg(container: HTMLElement | null, title: string): boolean {
  if (!container) return false;
  const svgEl = container.querySelector('svg');
  const vars = collectThemeVariables();
  const safeName = (title || 'dstl-visualizer').toLowerCase().replace(/[^a-z0-9]+/g, '-');

  if (svgEl) {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    const vb = svgEl.viewBox?.baseVal;
    const width = vb && vb.width ? vb.width : Math.max(svgEl.clientWidth, 440);
    const height = vb && vb.height ? vb.height : Math.max(svgEl.clientHeight, 300);

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    clone.querySelectorAll('*').forEach((el) => {
      ['stroke', 'fill', 'style'].forEach((attr) => {
        const val = el.getAttribute(attr);
        if (val && val.includes('var(')) {
          el.setAttribute(attr, inlineCssVars(val, vars));
        }
      });
    });

    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('width', '100%');
    bgRect.setAttribute('height', '100%');
    bgRect.setAttribute('fill', vars['bg-canvas'] || '#ffffff');
    clone.insertBefore(bgRect, clone.firstChild);

    const xml = new XMLSerializer().serializeToString(clone);
    triggerDownload(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }), `${safeName}.svg`);
    return true;
  }

  // Fallback for HTML table views via foreignObject
  const width = Math.max(container.scrollWidth, 420);
  const height = Math.max(container.scrollHeight, 220);
  const varStyle = Object.entries(vars)
    .map(([k, v]) => `--${k}:${v}`)
    .join(';');

  const cloneHtml = new XMLSerializer().serializeToString(container.cloneNode(true));
  const wrapped = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <foreignObject width="100%" height="100%">
      <div xmlns="http://www.w3.org/1999/xhtml" style="${varStyle};width:${width}px;padding:16px;font:14px system-ui,sans-serif;color:${vars['text-primary']};background:${vars['bg-canvas']}">
        <style><![CDATA[
          table{border-collapse:collapse;margin:0 auto;font-family:monospace}
          td,th{border:1px solid ${vars['border-hairline']};padding:6px 10px;text-align:center}
          th{background:${vars['bg-subtle']};color:${vars['text-muted']}}
        ]]></style>
        ${cloneHtml}
      </div>
    </foreignObject>
  </svg>`;

  triggerDownload(new Blob([wrapped], { type: 'image/svg+xml;charset=utf-8' }), `${safeName}.svg`);
  return true;
}

export function exportStageAsPng(
  container: HTMLElement | null,
  title: string,
  onError: (msg: string) => void
): void {
  if (!container) return;
  const svgEl = container.querySelector('svg');
  if (!svgEl) {
    onError('PNG export is available for diagram views. Use Export SVG for tables.');
    return;
  }

  const vars = collectThemeVariables();
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  const vb = svgEl.viewBox?.baseVal;
  const width = vb && vb.width ? vb.width : Math.max(svgEl.clientWidth, 440);
  const height = vb && vb.height ? vb.height : Math.max(svgEl.clientHeight, 300);

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.querySelectorAll('*').forEach((el) => {
    ['stroke', 'fill', 'style'].forEach((attr) => {
      const val = el.getAttribute(attr);
      if (val && val.includes('var(')) {
        el.setAttribute(attr, inlineCssVars(val, vars));
      }
    });
  });

  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('width', '100%');
  bgRect.setAttribute('height', '100%');
  bgRect.setAttribute('fill', vars['bg-canvas'] || '#ffffff');
  clone.insertBefore(bgRect, clone.firstChild);

  const svgString = new XMLSerializer().serializeToString(clone);
  const svgUrl = URL.createObjectURL(new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }));
  const img = new Image();
  const safeName = (title || 'dstl-visualizer').toLowerCase().replace(/[^a-z0-9]+/g, '-');

  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (blob) {
          triggerDownload(blob, `${safeName}.png`);
        } else {
          onError('Failed to render PNG image.');
        }
      }, 'image/png');
    }
    URL.revokeObjectURL(svgUrl);
  };

  img.onerror = () => {
    URL.revokeObjectURL(svgUrl);
    onError('PNG export could not process this SVG in your browser. Try Export SVG.');
  };

  img.src = svgUrl;
}
