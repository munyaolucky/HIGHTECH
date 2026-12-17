import crypto from 'node:crypto';
import path from 'node:path';
import type { Request } from 'express';
import { eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { notifications, users } from '../../../src/db/schema.ts';
import { EventApiError } from './events.api.errors.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function assertValidUuid(value: unknown, label = 'record ID'): string {
  if (!isValidUuid(value)) {
    throw new EventApiError(400, 'INVALID_ID', `Invalid ${label}.`);
  }
  return value.trim();
}

export function getPgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let i = 0; i < 4 && current; i += 1) {
    if (typeof current === 'object' && current !== null) {
      const rec = current as { code?: unknown; cause?: unknown };
      if (typeof rec.code === 'string') return rec.code;
      current = rec.cause;
    } else {
      break;
    }
  }
  return undefined;
}

/**
 * Validates optional URLs stored in DB (images, registration links).
 * Accepts relative root paths (`/foo`) or http(s) URLs; rejects javascript:, data:, //evil.
 */
export function sanitizeOptionalUrl(raw: unknown, fieldName: string): string | null {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const val = String(raw).trim();
  if (val.length > 1000) {
    throw new EventApiError(400, 'INVALID_URL', `${fieldName} is too long.`);
  }
  if (val.startsWith('/') && !val.startsWith('//')) {
    return val;
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject below
  }
  throw new EventApiError(
    400,
    'INVALID_URL',
    `${fieldName} must be an https://, http://, or site-relative path starting with /.`
  );
}

/**
 * Resolves a safe public base URL for QR verification links.
 */
export function resolvePublicBaseUrl(req?: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  if (req) {
    const proto = req.protocol === 'https' ? 'https' : 'http';
    const host = req.get('host');
    if (host && /^[a-zA-Z0-9.:-]+$/.test(host)) {
      return `${proto}://${host}`;
    }
  }
  return 'http://localhost:3000';
}

/**
 * Safely confines a storage key inside a target directory to prevent path traversal.
 */
export function resolveConfinedStoragePath(baseDir: string, storageKey: string): string {
  const safeBase = path.resolve(baseDir);
  if (!storageKey || storageKey.includes('\0') || path.isAbsolute(storageKey)) {
    throw new EventApiError(400, 'INVALID_STORAGE_KEY', 'Invalid document storage key.');
  }
  const resolved = path.resolve(safeBase, storageKey);
  if (!resolved.startsWith(safeBase + path.sep)) {
    throw new EventApiError(403, 'STORAGE_PATH_FORBIDDEN', 'Document path is outside allowed storage.');
  }
  return resolved;
}

export interface PortalNotificationInput {
  recipientUid: string;
  category: 'SECURITY' | 'ACADEMIC' | 'DOCUMENT' | 'FINANCE' | 'ADMISSIONS' | 'GENERAL';
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  title: string;
  message: string;
  actionUrl?: string;
  senderName?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Bridges workflow notifications into the existing PostgreSQL `notifications` table.
 * Resolves `users.uid -> users.id` and safely skips if the recipient has not yet been mirrored.
 */
export async function dispatchPortalNotification(input: PortalNotificationInput): Promise<boolean> {
  if (!isPostgresConfigured() || !input.recipientUid) return false;
  try {
    const [userRow] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, input.recipientUid))
      .limit(1);

    if (!userRow) return false;

    await db.insert(notifications).values({
      id: `ntf-${crypto.randomUUID()}`,
      recipientUserId: userRow.id,
      category: input.category,
      priority: input.priority ?? 'NORMAL',
      title: input.title.slice(0, 200),
      message: input.message.slice(0, 1000),
      actionUrl: input.actionUrl ?? null,
      senderName: input.senderName ?? 'HIGHTECH COLLEGE System',
      metadata: input.metadata ?? {},
    });
    return true;
  } catch (err) {
    console.warn(
      'Skipping non-blocking portal notification dispatch:',
      err instanceof Error ? err.message : 'unknown error'
    );
    return false;
  }
}

export function requireParam(req: Request, name: string): string {
  const raw = req.params[name];
  return Array.isArray(raw) ? raw[0] : raw ?? '';
}

export function parsePositiveNumber(value: unknown, fallback: number, max = 1_000_000): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.min(max, num);
}
