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

function sanitizeClientFilename(candidate: string, fallback: string): string {
  const cleaned = String(candidate ?? '')
    .replace(/[\x00-\x1F\x7F"<>|:*?\\/]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function parseContentDispositionFilename(
  header: string | null,
  fallback: string
): string {
  const safeFallback = sanitizeClientFilename(fallback, 'HIGHTECH-Document');
  if (!header) return safeFallback;

  const utf8Match = header.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''));
      return sanitizeClientFilename(decoded, safeFallback);
    } catch {
      // Fall through to standard filename parameter.
    }
  }

  const quotedMatch = header.match(/filename\s*=\s*"([^"]+)"/i);
  if (quotedMatch?.[1]) {
    return sanitizeClientFilename(quotedMatch[1].trim(), safeFallback);
  }

  const plainMatch = header.match(/filename\s*=\s*([^;]+)/i);
  if (plainMatch?.[1]) {
    return sanitizeClientFilename(plainMatch[1].trim(), safeFallback);
  }

  return safeFallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const safeName = sanitizeClientFilename(filename, 'HIGHTECH-Document');
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = safeName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}

export async function downloadAuthenticatedFile(
  url: string,
  fallbackFilename: string
): Promise<string> {
  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/pdf, text/csv, application/json',
    },
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string | { message?: string };
      message?: string;
    } | null;
    const message =
      (typeof payload?.error === 'string' ? payload.error : payload?.error?.message) ||
      payload?.message ||
      `Unable to download file (${response.status}).`;
    throw new Error(message);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string | { message?: string };
      message?: string;
    } | null;
    const message =
      (typeof payload?.error === 'string' ? payload.error : payload?.error?.message) ||
      payload?.message ||
      'Unexpected server response while preparing your export.';
    throw new Error(message);
  }
  if (contentType.includes('text/html')) {
    throw new Error('Your session may have expired. Please sign in and try exporting again.');
  }

  const blob = await response.blob();
  const filename = parseContentDispositionFilename(
    response.headers.get('content-disposition'),
    fallbackFilename
  );
  triggerBlobDownload(blob, filename);
  return filename;
}
