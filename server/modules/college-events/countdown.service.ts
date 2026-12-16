import { desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { collegeCountdowns, graduationEvents } from '../../../src/db/schema.ts';
import {
  calculateCountdown,
  getCountdownStatus,
  parseCountdownTimestamp,
  sortCountdowns,
} from '../../../src/modules/college-events/countdown/countdown.engine.ts';
import {
  DEFAULT_COLLEGE_TIMEZONE,
  VALID_COUNTDOWN_CATEGORIES,
  type CollegeCountdown,
  type CountdownCategory,
} from '../../../src/modules/college-events/countdown/countdown.types.ts';
import { EventApiError } from './events.api.errors.ts';
import { collegeEventsApiService } from './events.api.service.ts';
import type { EventAuthenticatedUser } from './events.api.types.ts';
import type { PortalSurface } from './events.types.ts';
import { assertValidUuid, sanitizeOptionalUrl } from './portalNotificationBridge.ts';

function normalizeCategory(raw: unknown): CountdownCategory {
  const up = String(raw ?? 'CUSTOM').trim().toUpperCase();
  if ((VALID_COUNTDOWN_CATEGORIES as readonly string[]).includes(up)) {
    return up as CountdownCategory;
  }
  return 'CUSTOM';
}

function mapCelebrationCategory(raw: string): CountdownCategory {
  const up = raw.toUpperCase();
  if (up.includes('GRAD')) return 'GRADUATION';
  if (up === 'NATIONAL') return 'NATIONAL_EVENT';
  if (up === 'SEASONAL') return 'CHRISTMAS';
  if (up === 'ACADEMIC') return 'EXAMINATION';
  return 'COLLEGE_EVENT';
}

function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-KE', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function mapCountdownRow(row: typeof collegeCountdowns.$inferSelect): CollegeCountdown {
  const iso = row.targetDate.toISOString();
  const rem = calculateCountdown(iso);
  const status = getCountdownStatus(iso, new Date(), row.endDate ?? undefined);
  return {
    id: row.id,
    eventId: row.id,
    slug: `countdown-${row.id}`,
    title: row.title,
    description: row.description,
    category: normalizeCategory(row.category),
    targetDate: iso,
    endDate: row.endDate ? row.endDate.toISOString() : null,
    timezone: row.timezone || DEFAULT_COLLEGE_TIMEZONE,
    location: row.location,
    isPublished: row.isPublished,
    isFeatured: row.isFeatured,
    showOnWebsite: row.showOnWebsite,
    showOnPortal: row.showOnPortal,
    showOnMobile: row.showOnMobile,
    showOnDashboard: row.showOnDashboard,
    priority: row.priority,
    imageUrl: row.imageUrl,
    registrationUrl: row.registrationUrl,
    daysRemaining: rem.days,
    isOngoing: status === 'LIVE',
    source: 'COUNTDOWN',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function matchesSurface(item: CollegeCountdown, surface?: PortalSurface): boolean {
  if (!surface) return true;
  if (surface === 'website') return item.showOnWebsite;
  if (surface === 'mobile') return item.showOnMobile;
  if (surface === 'student' || surface === 'staff') return item.showOnPortal || item.showOnDashboard;
  return true;
}

export const countdownService = {
  async listPublicCountdowns(options?: {
    limit?: number;
    surface?: PortalSurface;
    includeCompleted?: boolean;
  }): Promise<CollegeCountdown[]> {
    const limit = Math.min(24, Math.max(1, options?.limit ?? 8));
    const surface = options?.surface;
    const includeCompleted = Boolean(options?.includeCompleted);
    const now = new Date();
    const merged: CollegeCountdown[] = [];

    if (isPostgresConfigured()) {
      const customRows = await db
        .select()
        .from(collegeCountdowns)
        .where(eq(collegeCountdowns.isPublished, true))
        .orderBy(desc(collegeCountdowns.priority), desc(collegeCountdowns.createdAt))
        .limit(30);

      for (const row of customRows) {
        merged.push(mapCountdownRow(row));
      }

      // Include active published graduation ceremonies if not already mirrored as a GRADUATION countdown
      const gradRows = await db
        .select()
        .from(graduationEvents)
        .orderBy(desc(graduationEvents.ceremonyDate))
        .limit(5);

      for (const g of gradRows) {
        if (g.status === 'DRAFT' || g.status === 'CANCELLED') continue;
        const alreadyListed = merged.some(
          (m) =>
            m.category === 'GRADUATION' &&
            Math.abs(parseCountdownTimestamp(m.targetDate) - g.ceremonyDate.getTime()) < 86_400_000
        );
        if (alreadyListed) continue;
        const iso = g.ceremonyDate.toISOString();
        const rem = calculateCountdown(iso, now);
        const st = getCountdownStatus(iso, now);
        merged.push({
          id: `grad-${g.id}`,
          eventId: g.id,
          slug: 'graduation',
          title: g.title,
          description: g.description ?? `Annual graduation ceremony at ${g.venue}.`,
          category: 'GRADUATION',
          targetDate: iso,
          timezone: DEFAULT_COLLEGE_TIMEZONE,
          location: g.venue,
          isPublished: true,
          isFeatured: st !== 'COMPLETED',
          showOnWebsite: true,
          showOnPortal: true,
          showOnMobile: true,
          showOnDashboard: true,
          priority: 95,
          registrationUrl: g.registrationEnabled ? '/portal/student/graduation' : '/graduation',
          accentColor: '#E8B44A',
          daysRemaining: rem.days,
          isOngoing: st === 'LIVE' || g.status === 'IN_PROGRESS',
          source: 'GRADUATION',
          createdAt: g.createdAt.toISOString(),
        });
      }
    }

    // Merge existing published seasonal/college celebration countdowns for backward compatibility
    try {
      const celebrationCountdowns = await collegeEventsApiService.getUpcomingCountdowns(8, surface);
      for (const c of celebrationCountdowns) {
        const dup = merged.some((m) => m.title.toLowerCase() === c.title.toLowerCase());
        if (dup) continue;
        const isoTarget = /^\d{4}-\d{2}-\d{2}$/.test(c.targetDate)
          ? `${c.targetDate}T00:00:00+03:00`
          : c.targetDate;
        merged.push({
          id: `cel-${c.eventId}`,
          eventId: c.eventId,
          slug: c.slug,
          title: c.title,
          category:
            c.slug.includes('christmas')
              ? 'CHRISTMAS'
              : c.slug.includes('new-year')
              ? 'NEW_YEAR'
              : c.slug.includes('graduation')
              ? 'GRADUATION'
              : mapCelebrationCategory(c.category),
          targetDate: isoTarget,
          timezone: DEFAULT_COLLEGE_TIMEZONE,
          isPublished: true,
          isFeatured: false,
          showOnWebsite: true,
          showOnPortal: true,
          showOnMobile: true,
          showOnDashboard: true,
          priority: 40,
          accentColor: c.accentColor,
          daysRemaining: c.daysRemaining,
          isOngoing: c.isOngoing,
          source: 'CELEBRATION',
          createdAt: now.toISOString(),
        });
      }
    } catch {
      // Keep custom & graduation countdowns available even if celebrations list fails
    }

    const filtered = merged.filter((item) => {
      if (!matchesSurface(item, surface)) return false;
      if (!includeCompleted) {
        const st = getCountdownStatus(item.targetDate, now, item.endDate ?? undefined);
        if (st === 'COMPLETED' && !item.isOngoing) return false;
      }
      return true;
    });

    return sortCountdowns(filtered, now).slice(0, limit);
  },

  async getFeaturedCountdown(surface?: PortalSurface): Promise<CollegeCountdown | null> {
    const items = await this.listPublicCountdowns({ limit: 12, surface, includeCompleted: false });
    if (items.length === 0) return null;
    const explicit = items.find((i) => i.isFeatured);
    return explicit ?? items[0];
  },

  async listAdminCountdowns(): Promise<CollegeCountdown[]> {
    if (!isPostgresConfigured()) return [];
    const rows = await db
      .select()
      .from(collegeCountdowns)
      .orderBy(desc(collegeCountdowns.priority), desc(collegeCountdowns.createdAt))
      .limit(100);
    return rows.map(mapCountdownRow);
  },

  async createCountdown(
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<CollegeCountdown> {
    const title = String(raw.title ?? '').trim();
    if (title.length < 3 || title.length > 200) {
      throw new EventApiError(400, 'INVALID_TITLE', 'Countdown title must be between 3 and 200 characters.');
    }
    const targetMs = parseCountdownTimestamp(String(raw.targetDate ?? ''));
    if (!Number.isFinite(targetMs)) {
      throw new EventApiError(400, 'INVALID_TARGET_DATE', 'Please provide a valid ISO target date.');
    }
    let endDate: Date | null = null;
    if (raw.endDate !== undefined && raw.endDate !== null && String(raw.endDate).trim() !== '') {
      const endMs = parseCountdownTimestamp(String(raw.endDate));
      if (!Number.isFinite(endMs) || endMs < targetMs) {
        throw new EventApiError(400, 'INVALID_END_DATE', 'End date must be on or after the target date.');
      }
      endDate = new Date(endMs);
    }

    const categoryRaw = String(raw.category ?? 'CUSTOM').trim().toUpperCase();
    if (!(VALID_COUNTDOWN_CATEGORIES as readonly string[]).includes(categoryRaw)) {
      throw new EventApiError(
        400,
        'INVALID_CATEGORY',
        `Category must be one of: ${VALID_COUNTDOWN_CATEGORIES.join(', ')}.`
      );
    }

    const timezone = String(raw.timezone ?? DEFAULT_COLLEGE_TIMEZONE).trim() || DEFAULT_COLLEGE_TIMEZONE;
    if (!isValidTimezone(timezone)) {
      throw new EventApiError(400, 'INVALID_TIMEZONE', 'Invalid IANA timezone identifier.');
    }

    const priority = Math.min(100, Math.max(0, Math.floor(Number(raw.priority ?? 50) || 50)));
    const imageUrl = sanitizeOptionalUrl(raw.imageUrl, 'Image URL');
    const registrationUrl = sanitizeOptionalUrl(raw.registrationUrl, 'Registration URL');

    const [created] = await db
      .insert(collegeCountdowns)
      .values({
        title,
        description: raw.description ? String(raw.description).trim().slice(0, 2000) : null,
        category: categoryRaw,
        targetDate: new Date(targetMs),
        endDate,
        timezone,
        location: raw.location ? String(raw.location).trim().slice(0, 240) : null,
        isPublished: Boolean(raw.isPublished),
        isFeatured: Boolean(raw.isFeatured),
        showOnWebsite: raw.showOnWebsite !== false,
        showOnPortal: raw.showOnPortal !== false,
        showOnMobile: raw.showOnMobile !== false,
        showOnDashboard: raw.showOnDashboard !== false,
        priority,
        imageUrl,
        registrationUrl,
        createdBy: actor.uid,
      })
      .returning();

    return mapCountdownRow(created);
  },

  async updateCountdown(
    id: string,
    raw: Record<string, unknown>
  ): Promise<CollegeCountdown> {
    const validId = assertValidUuid(id, 'countdown ID');
    const [existing] = await db
      .select()
      .from(collegeCountdowns)
      .where(eq(collegeCountdowns.id, validId))
      .limit(1);

    if (!existing) {
      throw new EventApiError(404, 'COUNTDOWN_NOT_FOUND', 'Countdown record was not found.');
    }

    const patch: Partial<typeof collegeCountdowns.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (raw.title !== undefined) {
      const title = String(raw.title).trim();
      if (title.length < 3 || title.length > 200) {
        throw new EventApiError(400, 'INVALID_TITLE', 'Countdown title must be between 3 and 200 characters.');
      }
      patch.title = title;
    }
    if (raw.description !== undefined) {
      patch.description = raw.description ? String(raw.description).trim().slice(0, 2000) : null;
    }
    if (raw.category !== undefined) {
      const cat = String(raw.category).trim().toUpperCase();
      if (!(VALID_COUNTDOWN_CATEGORIES as readonly string[]).includes(cat)) {
        throw new EventApiError(400, 'INVALID_CATEGORY', 'Invalid countdown category.');
      }
      patch.category = cat;
    }
    let nextTargetMs = existing.targetDate.getTime();
    if (raw.targetDate !== undefined) {
      const ms = parseCountdownTimestamp(String(raw.targetDate));
      if (!Number.isFinite(ms)) {
        throw new EventApiError(400, 'INVALID_TARGET_DATE', 'Invalid target date.');
      }
      nextTargetMs = ms;
      patch.targetDate = new Date(ms);
    }
    if (raw.endDate !== undefined) {
      if (raw.endDate === null || String(raw.endDate).trim() === '') {
        patch.endDate = null;
      } else {
        const endMs = parseCountdownTimestamp(String(raw.endDate));
        if (!Number.isFinite(endMs) || endMs < nextTargetMs) {
          throw new EventApiError(400, 'INVALID_END_DATE', 'End date must be on or after the target date.');
        }
        patch.endDate = new Date(endMs);
      }
    }
    if (raw.timezone !== undefined) {
      const tz = String(raw.timezone).trim();
      if (!isValidTimezone(tz)) {
        throw new EventApiError(400, 'INVALID_TIMEZONE', 'Invalid timezone identifier.');
      }
      patch.timezone = tz;
    }
    if (raw.location !== undefined) {
      patch.location = raw.location ? String(raw.location).trim().slice(0, 240) : null;
    }
    if (typeof raw.isPublished === 'boolean') patch.isPublished = raw.isPublished;
    if (typeof raw.isFeatured === 'boolean') patch.isFeatured = raw.isFeatured;
    if (typeof raw.showOnWebsite === 'boolean') patch.showOnWebsite = raw.showOnWebsite;
    if (typeof raw.showOnPortal === 'boolean') patch.showOnPortal = raw.showOnPortal;
    if (typeof raw.showOnMobile === 'boolean') patch.showOnMobile = raw.showOnMobile;
    if (typeof raw.showOnDashboard === 'boolean') patch.showOnDashboard = raw.showOnDashboard;
    if (raw.priority !== undefined) {
      patch.priority = Math.min(100, Math.max(0, Math.floor(Number(raw.priority) || 50)));
    }
    if (raw.imageUrl !== undefined) {
      patch.imageUrl = sanitizeOptionalUrl(raw.imageUrl, 'Image URL');
    }
    if (raw.registrationUrl !== undefined) {
      patch.registrationUrl = sanitizeOptionalUrl(raw.registrationUrl, 'Registration URL');
    }

    const [updated] = await db
      .update(collegeCountdowns)
      .set(patch)
      .where(eq(collegeCountdowns.id, validId))
      .returning();

    return mapCountdownRow(updated);
  },

  async deleteCountdown(id: string): Promise<void> {
    const validId = assertValidUuid(id, 'countdown ID');
    const [deleted] = await db
      .delete(collegeCountdowns)
      .where(eq(collegeCountdowns.id, validId))
      .returning({ id: collegeCountdowns.id });
    if (!deleted) {
      throw new EventApiError(404, 'COUNTDOWN_NOT_FOUND', 'Countdown record was not found.');
    }
  },
};
