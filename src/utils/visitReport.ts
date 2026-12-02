/**
 * Printable / shareable visit report. Turns the plain-text visit summary into a
 * clean, calm one-page document the parent can print, save as PDF, or share.
 */

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function isHeading(line: string): boolean {
  const t = line.trim();
  if (t.length > 90 || t.startsWith('-')) return false;
  if (t.endsWith(':') && !t.slice(0, -1).includes(': ')) return true;
  return /^[A-Z0-9 /&()–—\-,.]+$/.test(t) && /[A-Z]{3}/.test(t);
}

export function buildReportHtml(title: string, babyName: string, content: string): string {
  const lines = content.split('\n');
  const body: string[] = [];
  let inList = false;
  const closeList = () => {
    if (inList) {
      body.push('</ul>');
      inList = false;
    }
  };
  lines.forEach((raw, i) => {
    if (i === 0 && /^NURTURERHYTHM/.test(raw)) return; // replaced by the styled header
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) {
      closeList();
      return;
    }
    const bullet = line.match(/^\s*-\s+(.*)$/);
    if (bullet) {
      if (!inList) {
        body.push('<ul>');
        inList = true;
      }
      body.push(`<li>${esc(bullet[1])}</li>`);
      return;
    }
    closeList();
    if (isHeading(line)) {
      body.push(`<h2>${esc(line.replace(/:$/, ''))}</h2>`);
      return;
    }
    const kv = line.match(/^([^:]{2,32}):\s+(.+)$/);
    if (kv) body.push(`<p class="kv"><span>${esc(kv[1])}</span><strong>${esc(kv[2])}</strong></p>`);
    else body.push(`<p>${esc(line)}</p>`);
  });
  closeList();

  const printed = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>${esc(title)} — ${esc(babyName)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #2e2521; margin: 0; padding: 24px; background: #fff; font-size: 12.5px; line-height: 1.5; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #f3ebe2; padding-bottom: 12px; margin-bottom: 14px; }
  .brand { color: #d97a66; font-weight: 800; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
  h1 { font-size: 20px; margin: 4px 0 0; }
  .meta { color: #7c6f68; font-size: 11px; text-align: right; }
  h2 { font-size: 11.5px; letter-spacing: .06em; text-transform: uppercase; color: #4e749b; margin: 18px 0 6px; padding-top: 10px; border-top: 1px solid #f3ebe2; }
  p { margin: 3px 0; }
  .kv { display: flex; gap: 10px; }
  .kv span { color: #7c6f68; min-width: 140px; }
  ul { margin: 4px 0 0; padding-left: 18px; }
  li { margin: 2px 0; }
  .notes { margin-top: 22px; border: 1px dashed #e3d5c6; border-radius: 12px; padding: 12px; min-height: 90px; color: #a4958d; }
  footer { margin-top: 18px; color: #a4958d; font-size: 10px; }
</style></head>
<body>
  <header>
    <div><div class="brand">NurtureRhythm</div><h1>${esc(title)}</h1></div>
    <div class="meta"><strong>${esc(babyName)}</strong><br />Prepared ${esc(printed)}</div>
  </header>
  ${body.join('\n  ')}
  <div class="notes">Questions &amp; notes for this visit:</div>
  <footer>Parent-logged information for discussion with your care team. Not a medical record or diagnosis.</footer>
</body></html>`;
}

/** Prints via a hidden iframe so the app itself stays put. Returns false if printing isn't available. */
export function printReport(html: string): boolean {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return false;
  try {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    if (!doc || !win) {
      frame.remove();
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();
    const cleanup = () => window.setTimeout(() => frame.remove(), 1000);
    win.addEventListener('afterprint', cleanup, { once: true });
    window.setTimeout(() => {
      win.focus();
      win.print();
      cleanup();
    }, 250);
    return true;
  } catch {
    return false;
  }
}

export async function shareReport(title: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'failed';
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
