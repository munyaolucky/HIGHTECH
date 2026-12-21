export function downloadStudentDocument(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseContentDispositionFilename(
  headerValue: string | null,
  fallback: string
): string {
  if (!headerValue) return fallback;
  const match = headerValue.match(/filename="([^"]+)"|filename=([^;\s]+)/i);
  const raw = (match?.[1] || match?.[2] || '').trim();
  const sanitized = raw.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return sanitized.toLowerCase().endsWith('.pdf') ? sanitized : fallback;
}

export function downloadPdfBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

