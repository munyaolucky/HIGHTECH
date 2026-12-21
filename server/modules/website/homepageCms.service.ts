import crypto from 'node:crypto';
import {
  ALLOWED_HOMEPAGE_IMAGE_KEYS,
  createDefaultHomepageCmsConfig,
  isAllowedHomepageRoute,
  isBannerPubliclyVisible,
  isValidIsoDateOnly,
  isWithinSchedule,
  sanitizeHomepageUrl,
  type HomepageCmsConfig,
  type HomepageContentStatus,
  type HomepageCtaTarget,
  type HomepageEventHighlightsConfig,
  type HomepageHeroSlide,
  type HomepageImageKey,
  type HomepageLiveStats,
  type HomepageSeasonalBanner,
  type HomepageTestimonial,
  type HomepageThemeKey,
  type PublicHomepagePayload,
} from '../../../shared/homepageCms.ts';
import { getDb, saveDb } from '../../data/store.ts';
import type { AuthenticatedSessionUser } from '../../middleware/auth.ts';

const ALLOWED_THEMES = new Set<HomepageThemeKey>([
  'default',
  'intake',
  'graduation',
  'christmas',
  'easter',
  'national',
]);

function clampText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function normalizeRoute(value: unknown, fallback: HomepageCtaTarget): HomepageCtaTarget {
  return isAllowedHomepageRoute(value) ? value : fallback;
}

function normalizeImageKey(value: unknown): HomepageImageKey {
  return typeof value === 'string' && ALLOWED_HOMEPAGE_IMAGE_KEYS.includes(value as HomepageImageKey)
    ? (value as HomepageImageKey)
    : 'innovation-campus';
}

const ALLOWED_BANNER_STATUSES = new Set<HomepageContentStatus>([
  'DRAFT',
  'PENDING_APPROVAL',
  'PUBLISHED',
  'ARCHIVED',
]);

function ensureHomepageCms(): HomepageCmsConfig {
  const db = getDb();
  const defaults = createDefaultHomepageCmsConfig();
  if (!db.homepageCms || typeof db.homepageCms !== 'object') {
    db.homepageCms = defaults;
  } else {
    if (!db.homepageCms.greeting || typeof db.homepageCms.greeting !== 'object') {
      db.homepageCms.greeting = defaults.greeting;
    }
    if (!db.homepageCms.eventHighlights || typeof db.homepageCms.eventHighlights !== 'object') {
      db.homepageCms.eventHighlights = defaults.eventHighlights;
    }
  }
  return db.homepageCms;
}

function recordAudit(actor: AuthenticatedSessionUser, action: string, detail: string) {
  const db = getDb();
  db.websiteAuditLogs.unshift({
    id: `wlog-${crypto.randomUUID().slice(0, 8)}`,
    entityType: 'HOMEPAGE',
    entityId: 'homepage-cms',
    entityLabel: 'Public Homepage CMS',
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

export function getStoreLiveStats(): HomepageLiveStats {
  const db = getDb();
  return {
    studentsEnrolled: db.studentAccounts.length,
    academicProgrammes: db.programmes.filter((p) => p.active).length,
    activeCampuses: db.campuses.filter((c) => c.active).length,
    departmentsCount: db.departments.filter((d) => d.active).length,
  };
}

export const homepageCmsService = {
  getAdminConfig(): HomepageCmsConfig {
    return ensureHomepageCms();
  },

  getPublicPayload(liveStatsOverride?: HomepageLiveStats, now: Date = new Date()): PublicHomepagePayload {
    const config = ensureHomepageCms();
    const activeSlides = config.hero.slides.filter((slide) => slide.active);
    const activeIntakeBanner = isWithinSchedule(
      config.intakeBanner.enabled,
      config.intakeBanner.startDate,
      config.intakeBanner.endDate,
      now
    )
      ? config.intakeBanner
      : null;

    const activeSeasonalBanners = config.seasonalBanners
      .filter((banner) => isBannerPubliclyVisible(banner, now))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    const graduation =
      config.graduation.enabled && config.graduation.ceremonyDate.trim()
        ? config.graduation
        : null;

    const approvedTestimonials = [...config.testimonials]
      .filter((t) => t.approved)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    return {
      hero: {
        ...config.hero,
        slides: activeSlides.length > 0 ? activeSlides : createDefaultHomepageCmsConfig().hero.slides,
      },
      activeIntakeBanner,
      activeSeasonalBanners,
      greeting: config.greeting,
      eventHighlights: config.eventHighlights,
      graduation,
      approvedTestimonials,
      stats: config.stats,
      liveStats: liveStatsOverride ?? getStoreLiveStats(),
      updatedAt: config.updatedAt,
    };
  },

  updateConfig(actor: AuthenticatedSessionUser, input: Partial<HomepageCmsConfig>): HomepageCmsConfig {
    const db = getDb();
    const current = ensureHomepageCms();
    const defaults = createDefaultHomepageCmsConfig();

    const nextHero = input.hero
      ? {
          kicker: clampText(input.hero.kicker, 120, current.hero.kicker),
          headlineLine1: clampText(input.hero.headlineLine1, 80, current.hero.headlineLine1),
          headlineHighlight: clampText(input.hero.headlineHighlight, 80, current.hero.headlineHighlight),
          subheading: clampText(input.hero.subheading, 360, current.hero.subheading),
          primaryCtaLabel: clampText(input.hero.primaryCtaLabel, 48, current.hero.primaryCtaLabel),
          primaryCtaTarget: normalizeRoute(input.hero.primaryCtaTarget, current.hero.primaryCtaTarget),
          secondaryCtaLabel: clampText(input.hero.secondaryCtaLabel, 48, current.hero.secondaryCtaLabel),
          secondaryCtaTarget: normalizeRoute(
            input.hero.secondaryCtaTarget,
            current.hero.secondaryCtaTarget
          ),
          trustPoints: Array.isArray(input.hero.trustPoints)
            ? input.hero.trustPoints
                .map((p) => clampText(p, 80))
                .filter(Boolean)
                .slice(0, 6)
            : current.hero.trustPoints,
          slides: Array.isArray(input.hero.slides)
            ? input.hero.slides
                .slice(0, 8)
                .map((slide, index): HomepageHeroSlide => {
                  const safeUrl = sanitizeHomepageUrl(slide.imageUrl);
                  return {
                    id: clampText(slide.id, 64) || `slide-${index + 1}-${crypto.randomBytes(2).toString('hex')}`,
                    imageKey: normalizeImageKey(slide.imageKey),
                    ...(safeUrl ? { imageUrl: safeUrl } : {}),
                    alt: clampText(slide.alt, 220, 'HI-TECH College campus view'),
                    tag: clampText(slide.tag, 40, 'CAMPUS').toUpperCase(),
                    title: clampText(slide.title, 90, 'HI-TECH College'),
                    caption: clampText(slide.caption, 160),
                    active: Boolean(slide.active),
                  };
                })
            : current.hero.slides,
        }
      : current.hero;

    if (nextHero.slides.length === 0) {
      nextHero.slides = defaults.hero.slides;
    }

    const nextIntake = input.intakeBanner
      ? (() => {
          const startDate = clampText(input.intakeBanner.startDate, 10);
          const endDate = clampText(input.intakeBanner.endDate, 10);
          const deadlineDate = clampText(input.intakeBanner.deadlineDate, 10);
          if (!isValidIsoDateOnly(startDate) || !isValidIsoDateOnly(endDate) || !isValidIsoDateOnly(deadlineDate)) {
            throw new Error('Intake banner dates must use YYYY-MM-DD format.');
          }
          if (startDate && endDate && startDate > endDate) {
            throw new Error('Intake banner start date cannot be after end date.');
          }
          return {
            enabled: Boolean(input.intakeBanner.enabled),
            label: clampText(input.intakeBanner.label, 60, current.intakeBanner.label),
            message: clampText(input.intakeBanner.message, 260, current.intakeBanner.message),
            intakeCode: clampText(input.intakeBanner.intakeCode, 40),
            deadlineDate,
            ctaLabel: clampText(input.intakeBanner.ctaLabel, 40, current.intakeBanner.ctaLabel),
            ctaTarget: normalizeRoute(input.intakeBanner.ctaTarget, current.intakeBanner.ctaTarget),
            startDate,
            endDate,
          };
        })()
      : current.intakeBanner;

    const nextSeasonalBanners: HomepageSeasonalBanner[] = Array.isArray(input.seasonalBanners)
      ? input.seasonalBanners.slice(0, 12).map((b, index) => {
          const startDate = clampText(b.startDate, 10);
          const endDate = clampText(b.endDate, 10);
          if (!isValidIsoDateOnly(startDate) || !isValidIsoDateOnly(endDate)) {
            throw new Error(`Seasonal banner "${b.title || index + 1}" dates must use YYYY-MM-DD format.`);
          }
          if (startDate && endDate && startDate > endDate) {
            throw new Error(`Seasonal banner "${b.title || index + 1}" start date cannot be after end date.`);
          }
          const rawTheme = typeof b.theme === 'string' ? (b.theme as HomepageThemeKey) : 'default';
          const rawStatus = typeof b.status === 'string' ? (b.status as HomepageContentStatus) : 'PUBLISHED';
          return {
            id: clampText(b.id, 64) || `banner-${crypto.randomUUID().slice(0, 8)}`,
            enabled: Boolean(b.enabled),
            title: clampText(b.title, 80, 'College Announcement'),
            message: clampText(b.message, 260),
            theme: ALLOWED_THEMES.has(rawTheme) ? rawTheme : 'default',
            startDate,
            endDate,
            ctaLabel: clampText(b.ctaLabel, 40),
            ctaTarget: normalizeRoute(b.ctaTarget, 'news'),
            status: ALLOWED_BANNER_STATUSES.has(rawStatus) ? rawStatus : 'PUBLISHED',
            displayOrder:
              typeof b.displayOrder === 'number' && Number.isFinite(b.displayOrder)
                ? Math.max(0, Math.min(1000, Math.round(b.displayOrder)))
                : index,
            updatedAt: b.updatedAt || new Date().toISOString(),
            updatedByName: actor.fullName,
          };
        })
      : current.seasonalBanners;

    const nextGraduation = input.graduation
      ? (() => {
          const ceremonyDate = clampText(input.graduation.ceremonyDate, 40);
          if (ceremonyDate && Number.isNaN(Date.parse(ceremonyDate))) {
            throw new Error('Graduation ceremony date is invalid.');
          }
          return {
            enabled: Boolean(input.graduation.enabled),
            title: clampText(input.graduation.title, 100, current.graduation.title),
            ceremonyDate,
            venue: clampText(input.graduation.venue, 140, current.graduation.venue),
            subtitle: clampText(input.graduation.subtitle, 240, current.graduation.subtitle),
            ctaLabel: clampText(input.graduation.ctaLabel, 40, current.graduation.ctaLabel),
            ctaTarget: normalizeRoute(input.graduation.ctaTarget, 'graduation'),
          };
        })()
      : current.graduation;

    const nextStats = input.stats
      ? {
          showLiveCounts: Boolean(input.stats.showLiveCounts),
          fallbackStudentsLabel: clampText(input.stats.fallbackStudentsLabel, 32, 'Active'),
          fallbackProgrammesLabel: clampText(input.stats.fallbackProgrammesLabel, 32, 'TVETA'),
          fallbackCampusesLabel: clampText(input.stats.fallbackCampusesLabel, 32, 'Multi-Campus'),
          fallbackDepartmentsLabel: clampText(input.stats.fallbackDepartmentsLabel, 32, 'Core'),
        }
      : current.stats;

    const nextGreeting = input.greeting
      ? {
          autoHolidayEnabled:
            typeof input.greeting.autoHolidayEnabled === 'boolean'
              ? input.greeting.autoHolidayEnabled
              : current.greeting.autoHolidayEnabled,
          overrideEnabled: Boolean(input.greeting.overrideEnabled),
          overrideTitle: clampText(input.greeting.overrideTitle, 100),
          overrideMessage: clampText(input.greeting.overrideMessage, 280),
        }
      : current.greeting;

    const nextEventHighlights: HomepageEventHighlightsConfig = input.eventHighlights
      ? {
          enabled:
            typeof input.eventHighlights.enabled === 'boolean'
              ? input.eventHighlights.enabled
              : current.eventHighlights.enabled,
          featuredEventIds: Array.isArray(input.eventHighlights.featuredEventIds)
            ? Array.from(
                new Set(
                  input.eventHighlights.featuredEventIds
                    .map((id) => clampText(id, 80))
                    .filter(Boolean)
                )
              ).slice(0, 12)
            : current.eventHighlights.featuredEventIds,
          maxEvents:
            typeof input.eventHighlights.maxEvents === 'number' &&
            Number.isFinite(input.eventHighlights.maxEvents)
              ? Math.max(1, Math.min(6, Math.round(input.eventHighlights.maxEvents)))
              : current.eventHighlights.maxEvents,
          sectionTitle: clampText(
            input.eventHighlights.sectionTitle,
            100,
            current.eventHighlights.sectionTitle
          ),
          sectionSubtitle: clampText(
            input.eventHighlights.sectionSubtitle,
            240,
            current.eventHighlights.sectionSubtitle
          ),
        }
      : current.eventHighlights;

    const nowIso = new Date().toISOString();
    const updated: HomepageCmsConfig = {
      hero: nextHero,
      intakeBanner: nextIntake,
      seasonalBanners: nextSeasonalBanners,
      greeting: nextGreeting,
      eventHighlights: nextEventHighlights,
      graduation: nextGraduation,
      testimonials: current.testimonials,
      stats: nextStats,
      updatedAt: nowIso,
      updatedByName: actor.fullName,
    };

    db.homepageCms = updated;
    recordAudit(
      actor,
      'UPDATED_HOMEPAGE',
      'Updated public homepage hero, banners, greetings, event highlights, graduation countdown, and stats configuration.'
    );
    saveDb(db);
    return updated;
  },

  saveBanner(
    actor: AuthenticatedSessionUser,
    input: Partial<HomepageSeasonalBanner>
  ): HomepageSeasonalBanner {
    const db = getDb();
    const current = ensureHomepageCms();
    const title = clampText(input.title, 80);
    if (!title) {
      throw new Error('Banner title is required.');
    }
    const startDate = clampText(input.startDate, 10);
    const endDate = clampText(input.endDate, 10);
    if (!isValidIsoDateOnly(startDate) || !isValidIsoDateOnly(endDate)) {
      throw new Error('Banner dates must use YYYY-MM-DD format.');
    }
    if (startDate && endDate && startDate > endDate) {
      throw new Error('Banner start date cannot be after end date.');
    }

    const existingIdx = input.id
      ? current.seasonalBanners.findIndex((b) => b.id === input.id)
      : -1;
    const existing = existingIdx >= 0 ? current.seasonalBanners[existingIdx] : null;
    const rawTheme = typeof input.theme === 'string' ? (input.theme as HomepageThemeKey) : existing?.theme ?? 'default';
    const nowIso = new Date().toISOString();

    const banner: HomepageSeasonalBanner = {
      id: existing?.id ?? `banner-${crypto.randomUUID().slice(0, 8)}`,
      enabled: input.enabled ?? existing?.enabled ?? true,
      title,
      message: clampText(input.message, 260, existing?.message ?? ''),
      theme: ALLOWED_THEMES.has(rawTheme) ? rawTheme : 'default',
      startDate,
      endDate,
      ctaLabel: clampText(input.ctaLabel, 40, existing?.ctaLabel ?? ''),
      ctaTarget: normalizeRoute(input.ctaTarget, existing?.ctaTarget ?? 'news'),
      status: existing?.status ?? 'DRAFT',
      displayOrder:
        typeof input.displayOrder === 'number' && Number.isFinite(input.displayOrder)
          ? Math.max(0, Math.min(1000, Math.round(input.displayOrder)))
          : existing?.displayOrder ?? current.seasonalBanners.length,
      updatedAt: nowIso,
      updatedByName: actor.fullName,
    };

    if (existingIdx >= 0) {
      current.seasonalBanners[existingIdx] = banner;
    } else {
      current.seasonalBanners.unshift(banner);
    }
    current.updatedAt = nowIso;
    current.updatedByName = actor.fullName;
    recordAudit(
      actor,
      existing ? 'HOMEPAGE_BANNER_UPDATED' : 'HOMEPAGE_BANNER_CREATED',
      `${existing ? 'Updated' : 'Created'} homepage banner "${banner.title}".`
    );
    saveDb(db);
    return banner;
  },

  transitionBanner(
    actor: AuthenticatedSessionUser,
    bannerId: string,
    action: 'submit' | 'approve' | 'publish' | 'archive'
  ): HomepageSeasonalBanner {
    const db = getDb();
    const current = ensureHomepageCms();
    const banner = current.seasonalBanners.find((b) => b.id === bannerId);
    if (!banner) {
      throw new Error('Homepage banner not found.');
    }

    const currentStatus: HomepageContentStatus = banner.status ?? 'PUBLISHED';
    const transitions: Record<
      'submit' | 'approve' | 'publish' | 'archive',
      { from: HomepageContentStatus[]; to: HomepageContentStatus }
    > = {
      submit: { from: ['DRAFT'], to: 'PENDING_APPROVAL' },
      approve: { from: ['PENDING_APPROVAL'], to: 'PUBLISHED' },
      publish: { from: ['DRAFT', 'PENDING_APPROVAL'], to: 'PUBLISHED' },
      archive: { from: ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED'], to: 'ARCHIVED' },
    };

    const rule = transitions[action];
    if (!rule.from.includes(currentStatus)) {
      throw new Error(`Cannot ${action} a banner with status ${currentStatus}.`);
    }

    const nowIso = new Date().toISOString();
    banner.status = rule.to;
    banner.updatedAt = nowIso;
    banner.updatedByName = actor.fullName;
    if (rule.to === 'ARCHIVED') {
      banner.enabled = false;
    } else if (rule.to === 'PUBLISHED') {
      banner.enabled = true;
    }

    current.updatedAt = nowIso;
    current.updatedByName = actor.fullName;
    recordAudit(
      actor,
      `HOMEPAGE_BANNER_${action.toUpperCase()}`,
      `Transitioned homepage banner "${banner.title}" from ${currentStatus} to ${rule.to}.`
    );
    saveDb(db);
    return banner;
  },

  addTestimonial(
    actor: AuthenticatedSessionUser,
    input: Partial<HomepageTestimonial>
  ): HomepageTestimonial {
    const db = getDb();
    const current = ensureHomepageCms();
    const name = clampText(input.name, 80);
    const quote = clampText(input.quote, 420);
    if (!name || !quote) {
      throw new Error('Student name and testimonial quote are required.');
    }

    const record: HomepageTestimonial = {
      id: `testi-${crypto.randomUUID().slice(0, 8)}`,
      name,
      roleOrProgramme: clampText(input.roleOrProgramme, 100, 'HI-TECH College Student'),
      cohort: clampText(input.cohort, 40),
      quote,
      approved: Boolean(input.approved),
      displayOrder:
        typeof input.displayOrder === 'number' && Number.isFinite(input.displayOrder)
          ? input.displayOrder
          : current.testimonials.length + 1,
      createdAt: new Date().toISOString(),
    };

    current.testimonials.push(record);
    current.updatedAt = new Date().toISOString();
    current.updatedByName = actor.fullName;
    recordAudit(actor, 'ADDED_TESTIMONIAL', `Added testimonial by ${record.name} (approved: ${record.approved}).`);
    saveDb(db);
    return record;
  },

  updateTestimonial(
    actor: AuthenticatedSessionUser,
    id: string,
    input: Partial<HomepageTestimonial>
  ): HomepageTestimonial {
    const db = getDb();
    const current = ensureHomepageCms();
    const target = current.testimonials.find((t) => t.id === id);
    if (!target) {
      throw new Error('Testimonial not found.');
    }

    if (typeof input.name === 'string') {
      const cleaned = clampText(input.name, 80);
      if (!cleaned) throw new Error('Student name cannot be empty.');
      target.name = cleaned;
    }
    if (typeof input.roleOrProgramme === 'string') {
      target.roleOrProgramme = clampText(input.roleOrProgramme, 100);
    }
    if (typeof input.cohort === 'string') {
      target.cohort = clampText(input.cohort, 40);
    }
    if (typeof input.quote === 'string') {
      const cleanedQuote = clampText(input.quote, 420);
      if (!cleanedQuote) throw new Error('Testimonial quote cannot be empty.');
      target.quote = cleanedQuote;
    }
    if (typeof input.approved === 'boolean') {
      target.approved = input.approved;
    }
    if (typeof input.displayOrder === 'number' && Number.isFinite(input.displayOrder)) {
      target.displayOrder = input.displayOrder;
    }

    current.updatedAt = new Date().toISOString();
    current.updatedByName = actor.fullName;
    recordAudit(actor, 'UPDATED_TESTIMONIAL', `Updated testimonial by ${target.name} (approved: ${target.approved}).`);
    saveDb(db);
    return target;
  },

  deleteTestimonial(actor: AuthenticatedSessionUser, id: string): void {
    const db = getDb();
    const current = ensureHomepageCms();
    const idx = current.testimonials.findIndex((t) => t.id === id);
    if (idx === -1) {
      throw new Error('Testimonial not found.');
    }
    const [removed] = current.testimonials.splice(idx, 1);
    current.updatedAt = new Date().toISOString();
    current.updatedByName = actor.fullName;
    recordAudit(actor, 'DELETED_TESTIMONIAL', `Removed testimonial by ${removed.name}.`);
    saveDb(db);
  },
};
