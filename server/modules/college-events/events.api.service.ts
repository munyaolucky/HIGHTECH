import { randomUUID } from 'node:crypto';
import {
  COLLEGE_TIMEZONE,
  GREETING_MESSAGES,
  SWAHILI_GREETING_MESSAGES,
} from './events.constants.ts';
import {
  getDateInTimezone,
  getDateKeyInTimezone,
  getHourInTimezone,
  isSameMonthAndDay,
  resolveEventDatesForYear,
} from './events.dates.ts';
import {
  buildActiveEventResponse,
  buildCountdown,
  getActiveEvents,
  getPrimaryEvent,
  getPrimaryTheme,
  listUpcomingCountdowns,
} from './events.engine.ts';
import { eventConflict, eventNotFound } from './events.api.errors.ts';
import { recordCollegeEventAudit } from './events.audit.ts';
import { collegeEventsRepository } from './events.repository.ts';
import { seedCollegeEventsIfEmpty } from './events.seed.ts';
import type {
  CreateAssetInput,
  CreateEventInput,
  EventAuthenticatedUser,
  UpdateEventInput,
  UpsertMotivationInput,
  UpsertThemeInput,
  UpsertWelcomeInput,
} from './events.api.types.ts';
import type {
  ActiveEventResponse,
  CelebrationPreferencesDTO,
  CollegeEvent,
  EventAssetDTO,
  EventAuditLogDTO,
  EventCountdown,
  EventPublicationDTO,
  EventStatus,
  EventTheme,
  MotivationMessage,
  PortalSurface,
  WelcomeGreeting,
  WelcomeMessageRecordDTO,
} from './events.types.ts';

function getTimeOfDayBand(hour: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

function deterministicDailyIndex(dateKey: string, userUid: string | undefined, length: number): number {
  if (length <= 0) return 0;
  const seed = `${dateKey}:${userUid ?? 'guest'}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % length;
}

function matchesAudienceRole(roles: string[], userRole: string): boolean {
  const upper = userRole.toUpperCase();
  if (roles.some((r) => r.toUpperCase() === 'ALL')) return true;
  if (roles.some((r) => r.toUpperCase() === upper)) return true;
  if (
    ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'FINANCE_OFFICER', 'HR', 'LIBRARIAN', 'ADMIN', 'COMMUNICATIONS_OFFICER', 'STUDENT_AFFAIRS'].includes(upper) &&
    roles.some((r) => r.toUpperCase() === 'ADMIN')
  ) {
    return true;
  }
  return false;
}

export class CollegeEventsApiService {
  private async ensureSeeded(): Promise<void> {
    await seedCollegeEventsIfEmpty();
  }

  async getActiveCollegeEvents(options?: {
    surface?: PortalSurface;
    role?: string;
    date?: Date;
  }): Promise<ActiveEventResponse> {
    await this.ensureSeeded();
    const published = await collegeEventsRepository.listPublishedEvents();
    return buildActiveEventResponse(
      published,
      options?.date ?? new Date(),
      COLLEGE_TIMEZONE,
      {
        surface: options?.surface,
        role: options?.role,
      }
    );
  }

  async getCollegeEventCalendar(params?: {
    year?: number;
    month?: number;
    category?: string;
    includeDrafts?: boolean;
  }): Promise<CollegeEvent[]> {
    await this.ensureSeeded();
    const { year: currentYear } = getDateInTimezone(new Date(), COLLEGE_TIMEZONE);
    const targetYear = params?.year && params.year >= 2000 && params.year <= 2100 ? params.year : currentYear;

    const rawEvents = params?.includeDrafts
      ? await collegeEventsRepository.listAllEvents()
      : await collegeEventsRepository.listPublishedEvents();

    const projected = rawEvents.map((ev) => {
      if (!ev.annual && (ev.dateRule === 'MANUAL' || ev.dateRule === 'ISLAMIC_MANUAL')) {
        return ev;
      }
      const dates = resolveEventDatesForYear(ev, targetYear);
      return {
        ...ev,
        startDate: dates.startDate,
        endDate: dates.endDate,
      };
    });

    return projected
      .filter((ev) => {
        if (params?.category && ev.category !== params.category.toUpperCase()) {
          return false;
        }
        if (params?.month && params.month >= 1 && params.month <= 12) {
          const monthPrefix = `${targetYear}-${String(params.month).padStart(2, '0')}`;
          return ev.startDate.startsWith(monthPrefix) || ev.endDate.startsWith(monthPrefix);
        }
        return true;
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || b.priority - a.priority);
  }

  async getUpcomingCountdowns(limit = 6, surface?: PortalSurface): Promise<EventCountdown[]> {
    await this.ensureSeeded();
    const published = await collegeEventsRepository.listPublishedEvents();
    const filtered = surface
      ? published.filter((ev) => {
          if (surface === 'website') return ev.showOnWebsite;
          if (surface === 'student') return ev.showOnStudentPortal;
          if (surface === 'staff') return ev.showOnStaffPortal;
          if (surface === 'mobile') return ev.showOnMobile;
          return true;
        })
      : published;
    return listUpcomingCountdowns(filtered, new Date(), COLLEGE_TIMEZONE, limit);
  }

  async getEventNotifications(
    user?: EventAuthenticatedUser,
    surface?: PortalSurface
  ): Promise<{
    activeBanner: CollegeEvent | null;
    upcomingCountdowns: EventCountdown[];
    unreadHighlights: Array<{
      id: string;
      title: string;
      message: string;
      category: string;
      startsOn: string;
      isOngoing: boolean;
      accentColor?: string;
    }>;
  }> {
    await this.ensureSeeded();
    const now = new Date();
    const todayKey = getDateKeyInTimezone(now, COLLEGE_TIMEZONE);
    const published = await collegeEventsRepository.listPublishedEvents();
    const active = getActiveEvents(published, now, COLLEGE_TIMEZONE, {
      surface,
      role: user?.role,
    });
    const countdowns = listUpcomingCountdowns(published, now, COLLEGE_TIMEZONE, 5);

    const highlights = countdowns.map((c) => {
      const ev = published.find((item) => item.id === c.eventId);
      return {
        id: c.eventId,
        title: c.title,
        message:
          c.isOngoing
            ? ev?.metadata?.tagline || ev?.description || `${c.title} is active across campus.`
            : `${c.title} begins in ${c.daysRemaining} day${c.daysRemaining === 1 ? '' : 's'} (${c.targetDate}).`,
        category: c.category,
        startsOn: c.targetDate,
        isOngoing: c.isOngoing || c.targetDate === todayKey,
        accentColor: c.accentColor,
      };
    });

    return {
      activeBanner: getPrimaryEvent(active),
      upcomingCountdowns: countdowns,
      unreadHighlights: highlights,
    };
  }

  async getDailyMotivation(
    user?: EventAuthenticatedUser,
    language = 'en'
  ): Promise<MotivationMessage> {
    await this.ensureSeeded();
    const all = await collegeEventsRepository.getMotivationMessages(false);
    const todayKey = getDateKeyInTimezone(new Date(), COLLEGE_TIMEZONE);
    const userRole = user?.role ?? 'ALL';

    const byRole = all.filter((m) => matchesAudienceRole(m.audience, userRole));
    const byLang = byRole.filter((m) => m.language === language);
    const pool = byLang.length > 0 ? byLang : byRole.length > 0 ? byRole : all;

    // Expand weighted items safely up to weight 5
    const weighted: MotivationMessage[] = [];
    for (const item of pool) {
      const w = Math.min(5, Math.max(1, item.displayWeight ?? 1));
      for (let i = 0; i < w; i += 1) {
        weighted.push(item);
      }
    }

    const idx = deterministicDailyIndex(todayKey, user?.uid, weighted.length);
    return (
      weighted[idx] ?? {
        id: 'mot-fallback',
        title: 'Steady Progress',
        message: 'Consistent effort builds lasting mastery at HIGHTECH COLLEGE.',
        category: 'ACADEMIC',
        audience: ['ALL'],
        active: true,
        language: 'en',
      }
    );
  }

  async getLoginWelcome(
    user: EventAuthenticatedUser,
    surface: PortalSurface = 'student'
  ): Promise<WelcomeGreeting> {
    await this.ensureSeeded();
    const now = new Date();
    const timezone = user.timezone || COLLEGE_TIMEZONE;
    const todayKey = getDateKeyInTimezone(now, timezone);
    const hour = getHourInTimezone(now, timezone);
    const band = getTimeOfDayBand(hour);

    const prefs = await this.getUserEventPreferences(user.uid);
    const preferredLanguage = prefs.preferredLanguage === 'sw' ? 'sw' : 'en';

    const greeting = GREETING_MESSAGES[band];
    const greetingSw = SWAHILI_GREETING_MESSAGES[band];

    const published = await collegeEventsRepository.listPublishedEvents();
    const active = getActiveEvents(published, now, timezone, {
      surface,
      role: user.role,
    });
    const primaryEvent = getPrimaryEvent(active);
    const theme = getPrimaryTheme(active);

    const welcomePool = await collegeEventsRepository.getWelcomeMessages(false);
    const matchingWelcomes = welcomePool
      .filter((w) => {
        if (w.startDate && todayKey < w.startDate) return false;
        if (w.endDate && todayKey > w.endDate) return false;
        return matchesAudienceRole(w.audienceRoles, user.role);
      })
      .sort((a, b) => {
        const aEventScore = primaryEvent && a.eventId === primaryEvent.id ? 1000 : 0;
        const bEventScore = primaryEvent && b.eventId === primaryEvent.id ? 1000 : 0;
        const aLangScore = a.language === preferredLanguage ? 200 : 0;
        const bLangScore = b.language === preferredLanguage ? 200 : 0;
        return bEventScore + bLangScore + b.priority - (aEventScore + aLangScore + a.priority);
      });

    const selectedWelcome = matchingWelcomes[0];
    const motivation = await this.getDailyMotivation(user, preferredLanguage);

    const isBirthday = Boolean(
      prefs.showBirthdayGreetings &&
        user.dateOfBirth &&
        isSameMonthAndDay(todayKey, user.dateOfBirth)
    );

    const displayName = user.firstName || user.displayName || 'Colleague';

    return {
      greeting,
      greetingSw,
      displayName,
      role: user.role,
      messageTitle: selectedWelcome?.title ?? primaryEvent?.title ?? 'Welcome to HIGHTECH COLLEGE',
      message:
        selectedWelcome?.message ??
        primaryEvent?.metadata?.tagline ??
        'Your campus workspace, learning modules, and updates are ready.',
      motivation: prefs.showMotivation ? motivation.message : undefined,
      motivationAttribution: prefs.showMotivation ? motivation.attribution : undefined,
      event: primaryEvent,
      theme,
      isBirthday,
      birthdayMessage: isBirthday
        ? `Happy Birthday, ${displayName}! The entire HIGHTECH COLLEGE community celebrates with you today.`
        : undefined,
      localTime: now.toLocaleTimeString('en-KE', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
      }),
      timezone,
      language: preferredLanguage,
    };
  }

  async getUserEventPreferences(userUid: string): Promise<CelebrationPreferencesDTO> {
    await this.ensureSeeded();
    const existing = await collegeEventsRepository.getUserPreferences(userUid);
    if (existing) return existing;
    return {
      userUid,
      showWelcome: true,
      showCelebrations: true,
      showAnimations: true,
      showMotivation: true,
      showBirthdayGreetings: false,
      reducedMotion: false,
      soundEnabled: false,
      preferredLanguage: 'en',
      lastWelcomeAt: null,
    };
  }

  async updateUserEventPreferences(
    user: EventAuthenticatedUser,
    patch: Partial<{
      showWelcome: boolean;
      showCelebrations: boolean;
      showAnimations: boolean;
      showMotivation: boolean;
      showBirthdayGreetings: boolean;
      reducedMotion: boolean;
      soundEnabled: boolean;
      preferredLanguage: string;
      markWelcomeSeen: boolean;
    }>
  ): Promise<CelebrationPreferencesDTO> {
    await this.ensureSeeded();
    const before = await this.getUserEventPreferences(user.uid);
    const updated = await collegeEventsRepository.saveUserPreferences(user.uid, {
      ...(patch.showWelcome !== undefined ? { showWelcome: patch.showWelcome } : {}),
      ...(patch.showCelebrations !== undefined ? { showCelebrations: patch.showCelebrations } : {}),
      ...(patch.showAnimations !== undefined ? { showAnimations: patch.showAnimations } : {}),
      ...(patch.showMotivation !== undefined ? { showMotivation: patch.showMotivation } : {}),
      ...(patch.showBirthdayGreetings !== undefined
        ? { showBirthdayGreetings: patch.showBirthdayGreetings }
        : {}),
      ...(patch.reducedMotion !== undefined ? { reducedMotion: patch.reducedMotion } : {}),
      ...(patch.soundEnabled !== undefined ? { soundEnabled: patch.soundEnabled } : {}),
      ...(patch.preferredLanguage !== undefined
        ? { preferredLanguage: patch.preferredLanguage === 'sw' ? 'sw' : 'en' }
        : {}),
      ...(patch.markWelcomeSeen ? { lastWelcomeAt: new Date() } : {}),
    });

    await recordCollegeEventAudit({
      actor: user,
      action: 'PREFERENCES_UPDATED',
      resourceType: 'USER_CELEBRATION_PREFERENCES',
      resourceId: user.uid,
      beforeState: before,
      afterState: updated,
    });

    return updated;
  }

  // ============================================================================
  // ADMIN & GOVERNANCE OPERATIONS
  // ============================================================================

  async listAllCollegeEvents(): Promise<CollegeEvent[]> {
    await this.ensureSeeded();
    return collegeEventsRepository.listAllEvents();
  }

  async getCollegeEventById(id: string): Promise<CollegeEvent> {
    await this.ensureSeeded();
    const found = await collegeEventsRepository.findById(id);
    if (!found) {
      throw eventNotFound(`Event "${id}" was not found.`);
    }
    return found;
  }

  async createCollegeEvent(
    input: CreateEventInput,
    actor: EventAuthenticatedUser,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<CollegeEvent> {
    await this.ensureSeeded();
    const existingSlug = await collegeEventsRepository.findBySlug(input.slug);
    if (existingSlug) {
      throw eventConflict(`An event with slug "${input.slug}" already exists.`);
    }

    const id = `ce-${randomUUID().slice(0, 8)}`;
    const initialStatus: EventStatus =
      input.status === 'ACTIVE' || input.status === 'SCHEDULED' ? 'DRAFT' : (input.status as EventStatus);

    const created = await collegeEventsRepository.createEvent({
      id,
      slug: input.slug.trim().toLowerCase(),
      title: input.title.trim(),
      description: input.description?.trim() ?? null,
      category: input.category,
      dateRule: input.dateRule,
      startDate: input.startDate,
      endDate: input.endDate,
      timezone: COLLEGE_TIMEZONE,
      annual: input.annual,
      priority: input.priority,
      status: initialStatus,
      visibility: 'PUBLIC',
      showOnWebsite: input.showOnWebsite,
      showOnStudentPortal: input.showOnStudentPortal,
      showOnStaffPortal: input.showOnStaffPortal,
      showOnMobile: input.showOnMobile,
      showWelcome: input.showWelcome,
      showLoadingScreen: input.showLoadingScreen,
      allowCombinedTheme: Boolean(input.allowCombinedTheme),
      audiences: input.audiences,
      metadata: input.metadata ?? {},
      createdByUid: actor.uid,
    });

    await recordCollegeEventAudit({
      actor,
      action: 'EVENT_CREATED',
      resourceType: 'COLLEGE_CELEBRATION',
      resourceId: created.id,
      eventId: created.id,
      afterState: created,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return created;
  }

  async updateCollegeEvent(
    id: string,
    input: UpdateEventInput,
    actor: EventAuthenticatedUser,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<CollegeEvent> {
    await this.ensureSeeded();
    const existing = await collegeEventsRepository.findById(id);
    if (!existing) {
      throw eventNotFound(`Event "${id}" was not found.`);
    }

    if (input.slug && input.slug !== existing.slug) {
      const slugTaken = await collegeEventsRepository.findBySlug(input.slug);
      if (slugTaken && slugTaken.id !== id) {
        throw eventConflict(`Slug "${input.slug}" is already assigned to another event.`);
      }
    }

    const nextStart = input.startDate ?? existing.startDate;
    const nextEnd = input.endDate ?? existing.endDate;
    if (nextStart > nextEnd) {
      throw eventConflict('End date cannot be earlier than start date.');
    }

    const updated = await collegeEventsRepository.updateEvent(id, {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.slug !== undefined ? { slug: input.slug.trim().toLowerCase() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.dateRule !== undefined ? { dateRule: input.dateRule } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.annual !== undefined ? { annual: input.annual } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.audiences !== undefined ? { audiences: input.audiences } : {}),
      ...(input.showOnWebsite !== undefined ? { showOnWebsite: input.showOnWebsite } : {}),
      ...(input.showOnStudentPortal !== undefined
        ? { showOnStudentPortal: input.showOnStudentPortal }
        : {}),
      ...(input.showOnStaffPortal !== undefined
        ? { showOnStaffPortal: input.showOnStaffPortal }
        : {}),
      ...(input.showOnMobile !== undefined ? { showOnMobile: input.showOnMobile } : {}),
      ...(input.showWelcome !== undefined ? { showWelcome: input.showWelcome } : {}),
      ...(input.showLoadingScreen !== undefined
        ? { showLoadingScreen: input.showLoadingScreen }
        : {}),
      ...(input.allowCombinedTheme !== undefined
        ? { allowCombinedTheme: input.allowCombinedTheme }
        : {}),
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
    });

    if (!updated) throw eventNotFound();

    await recordCollegeEventAudit({
      actor,
      action: 'EVENT_UPDATED',
      resourceType: 'COLLEGE_CELEBRATION',
      resourceId: id,
      eventId: id,
      beforeState: existing,
      afterState: updated,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return updated;
  }

  async approveCollegeEvent(
    id: string,
    actor: EventAuthenticatedUser,
    reason?: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<CollegeEvent> {
    await this.ensureSeeded();
    const existing = await this.getCollegeEventById(id);
    if (existing.status === 'CANCELLED') {
      throw eventConflict('Cancelled events cannot be approved without restoring first.');
    }

    const nextStatus: EventStatus = existing.status === 'DRAFT' ? 'SCHEDULED' : existing.status;
    const updated = await collegeEventsRepository.transitionStatusWithAudit({
      eventId: id,
      previousStatus: existing.status,
      newStatus: nextStatus,
      actorUid: actor.uid,
      action: 'APPROVE',
      reason,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      extraUpdate: {
        approvedByUid: actor.uid,
        approvedAt: new Date(),
      },
    });
    if (!updated) throw eventNotFound();
    return updated;
  }

  async publishCollegeEvent(
    id: string,
    actor: EventAuthenticatedUser,
    reason?: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<CollegeEvent> {
    await this.ensureSeeded();
    const existing = await this.getCollegeEventById(id);
    if (existing.status === 'CANCELLED') {
      throw eventConflict('Cancelled events cannot be published.');
    }

    const updated = await collegeEventsRepository.transitionStatusWithAudit({
      eventId: id,
      previousStatus: existing.status,
      newStatus: 'ACTIVE',
      actorUid: actor.uid,
      action: 'PUBLISH',
      reason,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      extraUpdate: {
        publishedAt: new Date(),
        approvedByUid: existing.approvedBy ?? actor.uid,
        approvedAt: existing.approvedAt ? new Date(existing.approvedAt) : new Date(),
      },
    });
    if (!updated) throw eventNotFound();
    return updated;
  }

  async pauseCollegeEvent(
    id: string,
    actor: EventAuthenticatedUser,
    reason?: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<CollegeEvent> {
    await this.ensureSeeded();
    const existing = await this.getCollegeEventById(id);
    const updated = await collegeEventsRepository.transitionStatusWithAudit({
      eventId: id,
      previousStatus: existing.status,
      newStatus: 'PAUSED',
      actorUid: actor.uid,
      action: 'PAUSE',
      reason,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });
    if (!updated) throw eventNotFound();
    return updated;
  }

  async resumeCollegeEvent(
    id: string,
    actor: EventAuthenticatedUser,
    reason?: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<CollegeEvent> {
    await this.ensureSeeded();
    const existing = await this.getCollegeEventById(id);
    const today = getDateKeyInTimezone(new Date(), COLLEGE_TIMEZONE);
    const targetStatus: EventStatus =
      today >= existing.startDate && today <= existing.endDate ? 'ACTIVE' : 'SCHEDULED';

    const updated = await collegeEventsRepository.transitionStatusWithAudit({
      eventId: id,
      previousStatus: existing.status,
      newStatus: targetStatus,
      actorUid: actor.uid,
      action: 'RESUME',
      reason,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });
    if (!updated) throw eventNotFound();
    return updated;
  }

  async cancelCollegeEvent(
    id: string,
    actor: EventAuthenticatedUser,
    reason?: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<CollegeEvent> {
    await this.ensureSeeded();
    const existing = await this.getCollegeEventById(id);
    const updated = await collegeEventsRepository.transitionStatusWithAudit({
      eventId: id,
      previousStatus: existing.status,
      newStatus: 'CANCELLED',
      actorUid: actor.uid,
      action: 'CANCEL',
      reason,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });
    if (!updated) throw eventNotFound();
    return updated;
  }

  async listThemes(): Promise<EventTheme[]> {
    await this.ensureSeeded();
    return collegeEventsRepository.listThemes();
  }

  async upsertEventTheme(
    input: UpsertThemeInput,
    actor: EventAuthenticatedUser
  ): Promise<EventTheme> {
    await this.ensureSeeded();
    await this.getCollegeEventById(input.eventId);

    const saved = await collegeEventsRepository.upsertEventTheme({
      id: `theme-${input.eventId}`,
      eventId: input.eventId,
      name: input.name,
      themeType: input.themeType,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      accentColor: input.accentColor,
      backgroundColor: input.backgroundColor ?? '#f8fafc',
      textColor: input.textColor ?? '#0f172a',
      logoOverlay: input.logoOverlay ?? 'NONE',
      logoAnimation: input.logoAnimation ?? 'none',
      faviconAsset: input.faviconAsset ?? null,
      bannerAsset: input.bannerAsset ?? null,
      backgroundAsset: input.backgroundAsset ?? null,
      loadingAnimation: input.loadingAnimation ?? null,
      welcomeAnimation: input.welcomeAnimation ?? null,
      animationEnabled: input.animationEnabled,
      snowEnabled: input.snowEnabled,
      musicEnabled: input.musicEnabled,
      reducedMotionFallback: input.reducedMotionFallback ?? true,
      configuration: {
        animation: input.animation,
        ...(input.configuration ?? {}),
      },
    });

    await recordCollegeEventAudit({
      actor,
      action: 'THEME_UPSERTED',
      resourceType: 'CELEBRATION_THEME',
      resourceId: saved.id,
      eventId: input.eventId,
      afterState: saved,
    });

    return saved;
  }

  async listWelcomeMessages(): Promise<WelcomeMessageRecordDTO[]> {
    await this.ensureSeeded();
    return collegeEventsRepository.getWelcomeMessages(true);
  }

  async upsertWelcomeMessage(
    input: UpsertWelcomeInput,
    actor: EventAuthenticatedUser
  ): Promise<WelcomeMessageRecordDTO> {
    await this.ensureSeeded();
    const id = input.id || `wm-${randomUUID().slice(0, 8)}`;
    const saved = await collegeEventsRepository.saveWelcomeMessage({
      id,
      eventId: input.eventId ?? null,
      title: input.title,
      message: input.message,
      language: input.language,
      audienceRoles: input.audienceRoles,
      greetingType: input.greetingType,
      priority: input.priority,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      isActive: input.isActive,
      dismissible: input.dismissible,
      displayDurationMs: input.displayDurationMs,
    });

    await recordCollegeEventAudit({
      actor,
      action: 'WELCOME_MESSAGE_SAVED',
      resourceType: 'WELCOME_MESSAGE',
      resourceId: saved.id,
      eventId: saved.eventId ?? undefined,
      afterState: saved,
    });

    return saved;
  }

  async deleteWelcomeMessage(id: string, actor: EventAuthenticatedUser): Promise<boolean> {
    await this.ensureSeeded();
    const deleted = await collegeEventsRepository.deleteWelcomeMessage(id);
    if (!deleted) throw eventNotFound('Welcome greeting not found.');

    await recordCollegeEventAudit({
      actor,
      action: 'WELCOME_MESSAGE_DELETED',
      resourceType: 'WELCOME_MESSAGE',
      resourceId: id,
    });

    return true;
  }

  async listMotivationMessages(): Promise<MotivationMessage[]> {
    await this.ensureSeeded();
    return collegeEventsRepository.getMotivationMessages(true);
  }

  async upsertMotivationMessage(
    input: UpsertMotivationInput,
    actor: EventAuthenticatedUser
  ): Promise<MotivationMessage> {
    await this.ensureSeeded();
    const id = input.id || `mot-${randomUUID().slice(0, 8)}`;
    const saved = await collegeEventsRepository.saveMotivationMessage({
      id,
      title: input.title,
      message: input.message,
      category: input.category,
      audienceRoles: input.audienceRoles,
      language: input.language,
      attribution: input.attribution ?? null,
      sourceUrl: input.sourceUrl ?? null,
      eventId: input.eventId ?? null,
      activeFrom: input.activeFrom ?? null,
      activeUntil: input.activeUntil ?? null,
      isActive: input.isActive,
      displayWeight: input.displayWeight,
    });

    await recordCollegeEventAudit({
      actor,
      action: 'MOTIVATION_MESSAGE_SAVED',
      resourceType: 'MOTIVATION_MESSAGE',
      resourceId: saved.id,
      eventId: saved.eventId ?? undefined,
      afterState: saved,
    });

    return saved;
  }

  async deleteMotivationMessage(id: string, actor: EventAuthenticatedUser): Promise<boolean> {
    await this.ensureSeeded();
    const deleted = await collegeEventsRepository.deleteMotivationMessage(id);
    if (!deleted) throw eventNotFound('Motivation message not found.');

    await recordCollegeEventAudit({
      actor,
      action: 'MOTIVATION_MESSAGE_DELETED',
      resourceType: 'MOTIVATION_MESSAGE',
      resourceId: id,
    });

    return true;
  }

  async createEventAsset(
    input: CreateAssetInput,
    actor: EventAuthenticatedUser
  ): Promise<EventAssetDTO> {
    await this.ensureSeeded();
    const saved = await collegeEventsRepository.createAsset({
      id: `ast-${randomUUID().slice(0, 8)}`,
      eventId: input.eventId ?? null,
      themeId: input.themeId ?? null,
      name: input.name,
      assetType: input.assetType,
      storageKey: input.storageKey,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      width: input.width ?? null,
      height: input.height ?? null,
      altText: input.altText ?? null,
      isApproved: true,
      uploadedByUid: actor.uid,
    });

    await recordCollegeEventAudit({
      actor,
      action: 'ASSET_CREATED',
      resourceType: 'CELEBRATION_ASSET',
      resourceId: saved.id,
      eventId: saved.eventId ?? undefined,
      afterState: saved,
    });

    return saved;
  }

  async listAuditLogs(limit = 60): Promise<EventAuditLogDTO[]> {
    await this.ensureSeeded();
    return collegeEventsRepository.listAuditLogs(limit);
  }

  async listPublications(limit = 50): Promise<EventPublicationDTO[]> {
    await this.ensureSeeded();
    return collegeEventsRepository.listPublications(limit);
  }
}

export const collegeEventsApiService = new CollegeEventsApiService();
