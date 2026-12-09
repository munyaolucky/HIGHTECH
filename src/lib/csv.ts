/** CSV Formula-injection protection + mandatory quoting */
export function sanitizeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  const trimmed = str.trimStart();
  const safe =
    trimmed.startsWith('=') ||
    trimmed.startsWith('+') ||
    trimmed.startsWith('-') ||
    trimmed.startsWith('@')
      ? `'${str}`
      : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildSafeCsv(
  headers: string[],
  rows: (string | number)[][]
): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  // UTF-8 BOM + CRLF
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}
