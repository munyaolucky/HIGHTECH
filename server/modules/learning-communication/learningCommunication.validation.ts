export class LCValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
  }
}

export function requiredText(value: unknown, field: string, maxLength = 4000): string {
  if (typeof value !== 'string') {
    throw new LCValidationError(`${field} is required.`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new LCValidationError(`${field} cannot be empty.`);
  }
  if (trimmed.length > maxLength) {
    throw new LCValidationError(`${field} must not exceed ${maxLength} characters.`);
  }
  return trimmed;
}

export function optionalText(value: unknown, maxLength = 4000): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new LCValidationError('Invalid text field.');
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLength) {
    throw new LCValidationError(`Text must not exceed ${maxLength} characters.`);
  }
  return trimmed;
}

export function requiredId(value: unknown, field = 'id'): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 128) {
    throw new LCValidationError(`Valid ${field} is required.`);
  }
  return value.trim();
}

export function optionalId(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > 128) {
    throw new LCValidationError('Invalid identifier.');
  }
  return value.trim();
}

export function enumValue<const T extends readonly string[]>(
  value: unknown,
  allowed: T,
  field: string
): T[number] {
  const upper = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!allowed.includes(upper as T[number])) {
    throw new LCValidationError(`${field} must be one of: ${allowed.join(', ')}.`);
  }
  return upper as T[number];
}

export function positiveInteger(value: unknown, field: string, max = 100000): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > max) {
    throw new LCValidationError(`${field} must be a positive integer (1..${max}).`);
  }
  return parsed;
}

export function nonNegativeInteger(value: unknown, field: string, max = 100000): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > max) {
    throw new LCValidationError(`${field} must be a non-negative integer.`);
  }
  return parsed;
}

export function validDate(value: unknown, field: string): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value !== 'string' || !value.trim()) {
    throw new LCValidationError(`${field} is required.`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new LCValidationError(`${field} must be a valid ISO date.`);
  }
  return date;
}

export function assertDateRange(start: Date, end: Date, label = 'Schedule'): void {
  if (end <= start) {
    throw new LCValidationError(`${label} end time must be after start time.`);
  }
}

export function safeUrl(value: unknown, field = 'URL', required = false): string | null {
  if (value === undefined || value === null || value === '') {
    if (required) throw new LCValidationError(`${field} is required.`);
    return null;
  }
  if (typeof value !== 'string') {
    throw new LCValidationError(`${field} must be a string URL.`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) throw new LCValidationError(`${field} is required.`);
    return null;
  }
  // Allow relative institutional asset paths or http/https URLs; strictly block javascript:/data:/vbscript:
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) {
      throw new LCValidationError(`${field} cannot use protocol-relative URLs.`);
    }
    return trimmed;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new LCValidationError(`${field} must be a valid http/https URL or relative path.`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new LCValidationError(`${field} must use https or http.`);
  }
  return trimmed;
}

export interface SafeAttachment {
  name: string;
  url: string;
  mimeType: string;
  sizeBytes?: number;
}

export function sanitizeAttachments(raw: unknown): SafeAttachment[] {
  if (!Array.isArray(raw)) return [];
  const clean: SafeAttachment[] = [];
  for (const item of raw.slice(0, 10)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = requiredText(rec.name ?? 'Attachment', 'Attachment name', 200);
    const url = safeUrl(rec.url, 'Attachment URL', true)!;
    const mimeType = optionalText(rec.mimeType, 120) ?? 'application/octet-stream';
    const sizeBytes =
      typeof rec.sizeBytes === 'number' && Number.isFinite(rec.sizeBytes) && rec.sizeBytes >= 0
        ? Math.floor(rec.sizeBytes)
        : undefined;
    clean.push({ name, url, mimeType, sizeBytes });
  }
  return clean;
}
