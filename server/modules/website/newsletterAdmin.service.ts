import crypto from 'node:crypto';
import { getDb, saveDb, type NewsletterSubscriberRecord } from '../../data/store.ts';
import type { AuthenticatedSessionUser } from '../../middleware/auth.ts';

export interface NewsletterListResult {
  items: NewsletterSubscriberRecord[];
  total: number;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and safely RFC-4180 escapes CSV cells.
 */
export function escapeCsvCell(raw: unknown): string {
  const str = String(raw ?? '');
  const trimmedStart = str.replace(/^ +/, '');
  const neutralized =
    trimmedStart.length > 0 && ['=', '+', '-', '@', '\t', '\r'].includes(trimmedStart[0])
      ? `'${str}`
      : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildNewsletterCsv(items: NewsletterSubscriberRecord[]): string {
  const headers = ['ID', 'Email', 'Source', 'Status', 'Subscribed At'];
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const sub of items) {
    lines.push(
      [sub.id, sub.email, sub.source, sub.status, sub.subscribedAt]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

function recordNewsletterAudit(
  actor: AuthenticatedSessionUser,
  action: string,
  entityId: string,
  detail: string
) {
  const db = getDb();
  db.websiteAuditLogs.unshift({
    id: `wlog-${crypto.randomUUID().slice(0, 8)}`,
    entityType: 'NEWSLETTER',
    entityId,
    entityLabel: 'Newsletter Subscribers',
    action,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (db.websiteAuditLogs.length > 300) {
    db.websiteAuditLogs.length = 300;
  }
}

export const newsletterAdminService = {
  listSubscribers(query?: string): NewsletterListResult {
    const db = getDb();
    const all = [...db.newsletterSubscribers].sort((a, b) =>
      b.subscribedAt.localeCompare(a.subscribedAt)
    );
    const term = (query ?? '').trim().toLowerCase();
    const items = term
      ? all.filter(
          (sub) =>
            sub.email.toLowerCase().includes(term) ||
            sub.source.toLowerCase().includes(term)
        )
      : all;
    return { items, total: all.length };
  },

  exportCsv(actor: AuthenticatedSessionUser): string {
    const { items } = this.listSubscribers();
    const csv = buildNewsletterCsv(items);
    const db = getDb();
    recordNewsletterAudit(
      actor,
      'EXPORTED_CSV',
      'newsletter-subscribers',
      `Exported ${items.length} newsletter subscriber record(s) to CSV.`
    );
    saveDb(db);
    return csv;
  },

  deleteSubscriber(actor: AuthenticatedSessionUser, id: string): void {
    const db = getDb();
    const idx = db.newsletterSubscribers.findIndex((sub) => sub.id === id);
    if (idx === -1) {
      throw new Error('Subscriber not found.');
    }
    const [removed] = db.newsletterSubscribers.splice(idx, 1);
    recordNewsletterAudit(
      actor,
      'DELETED_SUBSCRIBER',
      removed.id,
      `Removed newsletter subscriber ${removed.email}.`
    );
    saveDb(db);
  },
};
