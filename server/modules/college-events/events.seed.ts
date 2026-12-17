import { isPostgresConfigured } from '../../../src/db/index.ts';
import {
  DEFAULT_KENYAN_AND_COLLEGE_EVENTS,
  DEFAULT_MOTIVATION_MESSAGES,
  DEFAULT_WELCOME_MESSAGES,
} from './events.catalogue.ts';
import {
  collegeEventsRepository,
  ensureCollegeEventsTables,
} from './events.repository.ts';

let seedPromise: Promise<void> | null = null;

/**
 * Idempotently ensures PostgreSQL tables exist and seeds the authentic
 * HIGHTECH COLLEGE & Kenyan celebration calendar, themes, greetings, and motivations.
 */
export async function seedCollegeEventsIfEmpty(): Promise<void> {
  if (!isPostgresConfigured()) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await ensureCollegeEventsTables();

    const existingEvents = await collegeEventsRepository.listAllEvents();
    const existingSlugs = new Set(existingEvents.map((e) => e.slug));

    for (const ev of DEFAULT_KENYAN_AND_COLLEGE_EVENTS) {
      if (!existingSlugs.has(ev.slug)) {
        await collegeEventsRepository.createEvent({
          id: ev.id,
          slug: ev.slug,
          title: ev.title,
          description: ev.description ?? null,
          category: ev.category,
          dateRule: ev.dateRule,
          startDate: ev.startDate,
          endDate: ev.endDate,
          startTime: ev.startTime ?? null,
          endTime: ev.endTime ?? null,
          timezone: ev.timezone ?? 'Africa/Nairobi',
          annual: ev.annual,
          priority: ev.priority,
          status: ev.status,
          visibility: ev.visibility ?? 'PUBLIC',
          showOnWebsite: ev.showOnWebsite,
          showOnStudentPortal: ev.showOnStudentPortal,
          showOnStaffPortal: ev.showOnStaffPortal,
          showOnMobile: ev.showOnMobile,
          showWelcome: ev.showWelcome,
          showLoadingScreen: ev.showLoadingScreen,
          allowCombinedTheme: Boolean(ev.allowCombinedTheme),
          audiences: ev.audiences,
          metadata: ev.metadata ?? {},
        });
      }

      if (ev.theme) {
        const existingTheme = await collegeEventsRepository.getEventTheme(ev.id);
        if (!existingTheme) {
          await collegeEventsRepository.upsertEventTheme({
            id: ev.theme.id ?? `theme-${ev.id}`,
            eventId: ev.id,
            name: ev.theme.name ?? ev.title,
            themeType: ev.theme.themeType ?? ev.category,
            primaryColor: ev.theme.primaryColor,
            secondaryColor: ev.theme.secondaryColor,
            accentColor: ev.theme.accentColor,
            backgroundColor: ev.theme.backgroundColor,
            textColor: ev.theme.textColor,
            logoOverlay: ev.theme.logoOverlay ?? 'NONE',
            logoAnimation: ev.theme.logoAnimation ?? 'none',
            faviconAsset: ev.theme.favicon ?? null,
            bannerAsset: ev.theme.banner ?? null,
            backgroundAsset: ev.theme.backgroundAsset ?? null,
            loadingAnimation: ev.theme.loadingAnimation ?? null,
            welcomeAnimation: ev.theme.welcomeAnimation ?? null,
            animationEnabled: ev.theme.animationEnabled,
            snowEnabled: ev.theme.snowEnabled,
            musicEnabled: ev.theme.musicEnabled,
            reducedMotionFallback: ev.theme.reducedMotionFallback ?? true,
            configuration: {
              animation: ev.theme.animation,
              ...(ev.theme.configuration ?? {}),
            },
          });
        }
      }
    }

    const existingGreetings = await collegeEventsRepository.getWelcomeMessages(true);
    const existingGreetingIds = new Set(existingGreetings.map((g) => g.id));
    for (const msg of DEFAULT_WELCOME_MESSAGES) {
      if (!existingGreetingIds.has(msg.id)) {
        await collegeEventsRepository.saveWelcomeMessage({
          id: msg.id,
          eventId: msg.eventId ?? null,
          title: msg.title,
          message: msg.message,
          language: msg.language,
          audienceRoles: msg.audienceRoles,
          greetingType: msg.greetingType,
          priority: msg.priority,
          startDate: msg.startDate ?? null,
          endDate: msg.endDate ?? null,
          isActive: msg.isActive,
          dismissible: msg.dismissible,
          displayDurationMs: msg.displayDurationMs,
        });
      }
    }

    const existingMotivations = await collegeEventsRepository.getMotivationMessages(true);
    const existingMotivationIds = new Set(existingMotivations.map((m) => m.id));
    for (const mot of DEFAULT_MOTIVATION_MESSAGES) {
      if (!existingMotivationIds.has(mot.id)) {
        await collegeEventsRepository.saveMotivationMessage({
          id: mot.id,
          title: mot.title,
          message: mot.message,
          category: mot.category,
          audienceRoles: mot.audience,
          language: mot.language,
          attribution: mot.attribution ?? null,
          sourceUrl: mot.sourceUrl ?? null,
          eventId: mot.eventId ?? null,
          activeFrom: mot.activeFrom ?? null,
          activeUntil: mot.activeUntil ?? null,
          isActive: mot.active,
          displayWeight: mot.displayWeight ?? 1,
        });
      }
    }
  })().catch((err) => {
    seedPromise = null;
    console.error('[College Events] Seed synchronization warning:', err);
  });

  return seedPromise;
}
