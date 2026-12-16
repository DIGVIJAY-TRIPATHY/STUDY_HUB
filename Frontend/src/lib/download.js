/** Triggers a browser download / open for a URL returned by the API. */
export function openFile(url, filename) {
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  if (url.startsWith('data:') || url.startsWith('blob:')) a.download = filename ?? 'download';
  else {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Downloads rows as CSV (client-side export of the current view). */
export function downloadCsv(filename, columns, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [columns.map((c) => esc(c.header)).join(','), ...rows.map((r) => columns.map((c) => esc(c.value(r))).join(','))].join('\n');
  const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  openFile(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
