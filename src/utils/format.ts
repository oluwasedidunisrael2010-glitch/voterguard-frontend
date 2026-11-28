export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function truncateHash(hash: string, front = 10, back = 8): string {
  if (hash.length <= front + back + 3) return hash;
  return `${hash.slice(0, front)}…${hash.slice(-back)}`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const escape = (val: string | number | boolean | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n',
  );
  downloadTextFile(filename, csv, 'text/csv;charset=utf-8;');
}

export function exportJsonFile(filename: string, data: unknown): void {
  downloadTextFile(filename, JSON.stringify(data, null, 2), 'application/json;charset=utf-8;');
}

export function printAdvisoryPdfReport(
  title: string,
  subtitle: string,
  sections: Array<{ heading: string; rows: Array<[string, string]> }>,
): void {
  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const sectionHtml = sections
    .map(
      (sec) => `
      <section style="margin-bottom:20px;">
        <h2 style="font-size:13px;font-weight:700;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-bottom:8px;color:#0f4c81;">${escapeHtml(sec.heading)}</h2>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          ${sec.rows
            .map(
              ([k, v]) => `
            <tr>
              <td style="padding:4px 8px 4px 0;color:#475569;width:32%;vertical-align:top;">${escapeHtml(k)}</td>
              <td style="padding:4px 0;color:#0f172a;font-family:monospace;">${escapeHtml(v)}</td>
            </tr>`,
            )
            .join('')}
        </table>
      </section>`,
    )
    .join('');

  const html = `<!doctype html>
  <html>
    <head>
      <title>${escapeHtml(title)} — VoterGuard Report</title>
    </head>
    <body style="font-family:system-ui,sans-serif;margin:32px;color:#1f2937;line-height:1.45;">
      <header style="border-bottom:2px solid #0f4c81;padding-bottom:12px;margin-bottom:18px;">
        <div style="font-size:11px;font-weight:700;color:#0f4c81;letter-spacing:0.04em;">VOTERGUARD CIVIC REVIEW WORKBENCH</div>
        <h1 style="font-size:20px;margin:4px 0;">${escapeHtml(title)}</h1>
        <div style="font-size:12px;color:#475569;">${escapeHtml(subtitle)} · Generated ${escapeHtml(new Date().toISOString())}</div>
      </header>
      <div style="background:#fef3c7;border:1px solid #f59e0b;padding:10px 12px;font-size:11px;margin-bottom:20px;color:#78350f;">
        <strong>Advisory Notice:</strong> Similarity is not identity. AI assessment is advisory only. Human review is required. This system does not determine fraud.
      </div>
      ${sectionHtml}
    </body>
  </html>`;

  const printFrame = document.createElement('iframe');
  printFrame.style.position = 'fixed';
  printFrame.style.right = '0';
  printFrame.style.bottom = '0';
  printFrame.style.width = '0';
  printFrame.style.height = '0';
  printFrame.style.border = '0';
  printFrame.setAttribute('aria-hidden', 'true');
  printFrame.srcdoc = html;

  const cleanup = () => {
    window.setTimeout(() => {
      printFrame.remove();
    }, 1000);
  };

  printFrame.onload = () => {
    try {
      printFrame.contentWindow?.focus();
      printFrame.contentWindow?.print();
    } catch {
      window.print();
    } finally {
      cleanup();
    }
  };

  document.body.appendChild(printFrame);
}
