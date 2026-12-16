import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { asc, desc, eq, or, sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  celebrationAssets,
  celebrationAuditLogs,
  celebrationPublications,
  celebrationThemes,
  collegeCelebrations,
  motivationMessages,
  userCelebrationPreferences,
  welcomeMessages,
} from '../../../src/db/schema.ts';
import {
  DEFAULT_KENYAN_AND_COLLEGE_EVENTS,
  DEFAULT_MOTIVATION_MESSAGES,
  DEFAULT_WELCOME_MESSAGES,
} from './events.catalogue.ts';
import type {
  CollegeEventRecord,
  EventThemeRecord,
  MotivationMessageRecord,
  WelcomeMessageRecord,
} from './events.database-types.ts';
import type {
  AudienceRole,
  CelebrationPreferencesDTO,
  CollegeEvent,
  EventAnimation,
  EventAssetDTO,
  EventAuditLogDTO,
  EventCategory,
  EventDateRule,
  EventPublicationDTO,
  EventStatus,
  EventTheme,
  MotivationMessage,
  WelcomeMessageRecordDTO,
} from './events.types.ts';

let schemaReadyPromise: Promise<void> | null = null;

const REQUIRED_CELEBRATION_TABLES = [
  'college_celebrations',
  'celebration_themes',
  'celebration_assets',
  'welcome_messages',
  'motivation_messages',
  'user_celebration_preferences',
  'celebration_publications',
  'celebration_audit_logs',
];

export async function ensureCollegeEventsTables(): Promise<void> {
  if (!isPostgresConfigured()) return;
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
    const check = await db.execute(sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `);
    const existing = new Set(
      ((check.rows ?? []) as Array<{ table_name: string }>).map((r) => r.table_name)
    );
    const allPresent = REQUIRED_CELEBRATION_TABLES.every((t) => existing.has(t));
    if (allPresent) return;

    const migrationPath = path.resolve(process.cwd(), 'migrations/20261215_college_events.sql');
    if (fs.existsSync(migrationPath)) {
      const sqlText = fs.readFileSync(migrationPath, 'utf8');
      await db.execute(sql.raw(sqlText));
    }
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });

  return schemaReadyPromise;
}

// ============================================================================
// EXPLICIT ROW MAPPERS
// ============================================================================

export function mapThemeRowToDto(row: EventThemeRecord): EventTheme {
  return {
    id: row.id,
    eventId: row.eventId,
    name: row.name,
    themeType: row.themeType,
    primaryColor: row.primaryColor,
    secondaryColor: row.secondaryColor,
    accentColor: row.accentColor,
    backgroundColor: row.backgroundColor ?? '#f8fafc',
    textColor: row.textColor ?? '#0f172a',
    logoOverlay: row.logoOverlay ?? 'NONE',
    logoAnimation: row.logoAnimation ?? 'none',
    favicon: row.faviconAsset ?? undefined,
    banner: row.bannerAsset ?? undefined,
    backgroundAsset: row.backgroundAsset ?? undefined,
    loadingAnimation: row.loadingAnimation ?? undefined,
    welcomeAnimation: row.welcomeAnimation ?? undefined,
    animation: ((row.configuration as Record<string, unknown> | null)?.animation as EventAnimation) ??
      (row.snowEnabled ? 'SNOW' : 'NONE'),
    animationEnabled: row.animationEnabled,
    snowEnabled: row.snowEnabled,
    musicEnabled: row.musicEnabled,
    reducedMotionFallback: row.reducedMotionFallback,
    configuration: row.configuration ?? {},
  };
}

export function mapEventRowToDto(
  row: CollegeEventRecord,
  theme?: EventTheme | null
): CollegeEvent {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description ?? undefined,
    category: row.category as EventCategory,
    dateRule: row.dateRule as EventDateRule,
    startDate: row.startDate,
    endDate: row.endDate,
    startTime: row.startTime,
    endTime: row.endTime,
    timezone: row.timezone,
    annual: row.annual,
    priority: row.priority,
    status: row.status as EventStatus,
    visibility: (row.visibility as CollegeEvent['visibility']) ?? 'PUBLIC',
    theme: theme ?? null,
    audiences: (row.audiences ?? ['ALL']) as AudienceRole[],
    showOnWebsite: row.showOnWebsite,
    showOnStudentPortal: row.showOnStudentPortal,
    showOnStaffPortal: row.showOnStaffPortal,
    showOnMobile: row.showOnMobile,
    showWelcome: row.showWelcome,
    showLoadingScreen: row.showLoadingScreen,
    allowCombinedTheme: row.allowCombinedTheme,
    metadata: (row.metadata ?? {}) as CollegeEvent['metadata'],
    createdBy: row.createdByUid,
    approvedBy: row.approvedByUid,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapWelcomeRowToDto(row: WelcomeMessageRecord): WelcomeMessageRecordDTO {
  return {
    id: row.id,
    eventId: row.eventId,
    title: row.title,
    message: row.message,
    language: row.language,
    audienceRoles: (row.audienceRoles ?? ['ALL']) as AudienceRole[],
    greetingType: row.greetingType,
    priority: row.priority,
    startDate: row.startDate,
    endDate: row.endDate,
    isActive: row.isActive,
    dismissible: row.dismissible,
    displayDurationMs: row.displayDurationMs,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapMotivationRowToDto(row: MotivationMessageRecord): MotivationMessage {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    category: row.category,
    audience: (row.audienceRoles ?? ['ALL']) as AudienceRole[],
    active: row.isActive,
    language: row.language,
    attribution: row.attribution ?? undefined,
    sourceUrl: row.sourceUrl ?? undefined,
    eventId: row.eventId,
    activeFrom: row.activeFrom,
    activeUntil: row.activeUntil,
    displayWeight: row.displayWeight,
  };
}

// ============================================================================
// ISOLATED FALLBACK MEMORY STORE (used only when PG is not configured in tests)
// ============================================================================

interface MemoryEventsState {
  events: CollegeEvent[];
  themes: EventTheme[];
  assets: EventAssetDTO[];
  welcomeMessages: WelcomeMessageRecordDTO[];
  motivationMessages: MotivationMessage[];
  preferences: Map<string, CelebrationPreferencesDTO>;
  publications: EventPublicationDTO[];
  auditLogs: EventAuditLogDTO[];
}

function createInitialMemoryState(): MemoryEventsState {
  const themes: EventTheme[] = [];
  const events: CollegeEvent[] = DEFAULT_KENYAN_AND_COLLEGE_EVENTS.map((ev) => {
    if (ev.theme) {
      themes.push({ ...ev.theme, eventId: ev.id });
    }
    return { ...ev };
  });
  return {
    events,
    themes,
    assets: [],
    welcomeMessages: DEFAULT_WELCOME_MESSAGES.map((m) => ({ ...m })),
    motivationMessages: DEFAULT_MOTIVATION_MESSAGES.map((m) => ({ ...m })),
    preferences: new Map(),
    publications: [],
    auditLogs: [],
  };
}

let memoryState: MemoryEventsState = createInitialMemoryState();

export function resetMemoryEventsStore(): void {
  memoryState = createInitialMemoryState();
}

// ============================================================================
// REPOSITORY IMPLEMENTATION
// ============================================================================

export class CollegeEventsRepository {
  private usePg(): boolean {
    return isPostgresConfigured();
  }

  private isForeignKeyError(err: unknown): boolean {
    const e = err as { code?: string; cause?: { code?: string } } | null;
    return e?.code === '23503' || e?.cause?.code === '23503';
  }

  async listPublishedEvents(): Promise<CollegeEvent[]> {
    if (!this.usePg()) {
      return memoryState.events
        .filter((e) => e.status === 'ACTIVE' || e.status === 'SCHEDULED')
        .sort((a, b) => b.priority - a.priority || a.startDate.localeCompare(b.startDate))
        .map((e) => ({
          ...e,
          theme: memoryState.themes.find((t) => t.eventId === e.id) ?? e.theme ?? null,
        }));
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(collegeCelebrations)
      .where(
        or(
          eq(collegeCelebrations.status, 'ACTIVE'),
          eq(collegeCelebrations.status, 'SCHEDULED')
        )
      )
      .orderBy(desc(collegeCelebrations.priority), asc(collegeCelebrations.startDate));

    const themeRows = await db.select().from(celebrationThemes);
    const themeMap = new Map<string, EventTheme>();
    for (const tr of themeRows) {
      if (!themeMap.has(tr.eventId)) {
        themeMap.set(tr.eventId, mapThemeRowToDto(tr));
      }
    }
    return rows.map((r) => mapEventRowToDto(r, themeMap.get(r.id) ?? null));
  }

  async listAllEvents(): Promise<CollegeEvent[]> {
    if (!this.usePg()) {
      return [...memoryState.events]
        .sort((a, b) => b.priority - a.priority || a.startDate.localeCompare(b.startDate))
        .map((e) => ({
          ...e,
          theme: memoryState.themes.find((t) => t.eventId === e.id) ?? e.theme ?? null,
        }));
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(collegeCelebrations)
      .orderBy(desc(collegeCelebrations.priority), asc(collegeCelebrations.startDate));
    const themeRows = await db.select().from(celebrationThemes);
    const themeMap = new Map<string, EventTheme>();
    for (const tr of themeRows) {
      if (!themeMap.has(tr.eventId)) {
        themeMap.set(tr.eventId, mapThemeRowToDto(tr));
      }
    }
    return rows.map((r) => mapEventRowToDto(r, themeMap.get(r.id) ?? null));
  }

  async findById(id: string): Promise<CollegeEvent | null> {
    if (!this.usePg()) {
      const found = memoryState.events.find((e) => e.id === id);
      if (!found) return null;
      return {
        ...found,
        theme: memoryState.themes.find((t) => t.eventId === found.id) ?? found.theme ?? null,
      };
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(collegeCelebrations)
      .where(eq(collegeCelebrations.id, id))
      .limit(1);
    if (!rows[0]) return null;
    const theme = await this.getEventTheme(rows[0].id);
    return mapEventRowToDto(rows[0], theme);
  }

  async findBySlug(slug: string): Promise<CollegeEvent | null> {
    if (!this.usePg()) {
      const found = memoryState.events.find((e) => e.slug === slug);
      if (!found) return null;
      return {
        ...found,
        theme: memoryState.themes.find((t) => t.eventId === found.id) ?? found.theme ?? null,
      };
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(collegeCelebrations)
      .where(eq(collegeCelebrations.slug, slug))
      .limit(1);
    if (!rows[0]) return null;
    const theme = await this.getEventTheme(rows[0].id);
    return mapEventRowToDto(rows[0], theme);
  }

  async createEvent(data: typeof collegeCelebrations.$inferInsert): Promise<CollegeEvent> {
    if (!this.usePg()) {
      const nowIso = new Date().toISOString();
      const created: CollegeEvent = {
        id: data.id,
        slug: data.slug,
        title: data.title,
        description: data.description ?? undefined,
        category: data.category as EventCategory,
        dateRule: (data.dateRule ?? 'FIXED') as EventDateRule,
        startDate: data.startDate,
        endDate: data.endDate,
        startTime: data.startTime ?? null,
        endTime: data.endTime ?? null,
        timezone: data.timezone ?? 'Africa/Nairobi',
        annual: Boolean(data.annual),
        priority: data.priority ?? 50,
        status: (data.status ?? 'DRAFT') as EventStatus,
        visibility: (data.visibility ?? 'PUBLIC') as CollegeEvent['visibility'],
        audiences: (data.audiences ?? ['ALL']) as AudienceRole[],
        showOnWebsite: data.showOnWebsite ?? true,
        showOnStudentPortal: data.showOnStudentPortal ?? true,
        showOnStaffPortal: data.showOnStaffPortal ?? true,
        showOnMobile: data.showOnMobile ?? true,
        showWelcome: data.showWelcome ?? true,
        showLoadingScreen: data.showLoadingScreen ?? true,
        allowCombinedTheme: data.allowCombinedTheme ?? false,
        metadata: (data.metadata ?? {}) as CollegeEvent['metadata'],
        createdBy: data.createdByUid ?? null,
        approvedBy: data.approvedByUid ?? null,
        approvedAt: data.approvedAt ? new Date(data.approvedAt).toISOString() : null,
        publishedAt: data.publishedAt ? new Date(data.publishedAt).toISOString() : null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      memoryState.events.unshift(created);
      return created;
    }

    await ensureCollegeEventsTables();
    try {
      const rows = await db.insert(collegeCelebrations).values(data).returning();
      return mapEventRowToDto(rows[0], null);
    } catch (err) {
      if (!this.isForeignKeyError(err)) throw err;
      const rows = await db
        .insert(collegeCelebrations)
        .values({
          ...data,
          createdByUid: null,
          approvedByUid: null,
        })
        .returning();
      return mapEventRowToDto(rows[0], null);
    }
  }

  async updateEvent(
    id: string,
    data: Partial<typeof collegeCelebrations.$inferInsert>
  ): Promise<CollegeEvent | null> {
    if (!this.usePg()) {
      const idx = memoryState.events.findIndex((e) => e.id === id);
      if (idx === -1) return null;
      const existing = memoryState.events[idx];
      const updated: CollegeEvent = {
        ...existing,
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.slug !== undefined ? { slug: data.slug } : {}),
        ...(data.description !== undefined ? { description: data.description ?? undefined } : {}),
        ...(data.category !== undefined ? { category: data.category as EventCategory } : {}),
        ...(data.dateRule !== undefined ? { dateRule: data.dateRule as EventDateRule } : {}),
        ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
        ...(data.endDate !== undefined ? { endDate: data.endDate } : {}),
        ...(data.annual !== undefined ? { annual: data.annual } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.status !== undefined ? { status: data.status as EventStatus } : {}),
        ...(data.audiences !== undefined ? { audiences: data.audiences as AudienceRole[] } : {}),
        ...(data.showOnWebsite !== undefined ? { showOnWebsite: data.showOnWebsite } : {}),
        ...(data.showOnStudentPortal !== undefined
          ? { showOnStudentPortal: data.showOnStudentPortal }
          : {}),
        ...(data.showOnStaffPortal !== undefined
          ? { showOnStaffPortal: data.showOnStaffPortal }
          : {}),
        ...(data.showOnMobile !== undefined ? { showOnMobile: data.showOnMobile } : {}),
        ...(data.showWelcome !== undefined ? { showWelcome: data.showWelcome } : {}),
        ...(data.showLoadingScreen !== undefined
          ? { showLoadingScreen: data.showLoadingScreen }
          : {}),
        ...(data.approvedByUid !== undefined ? { approvedBy: data.approvedByUid } : {}),
        ...(data.approvedAt !== undefined
          ? { approvedAt: data.approvedAt ? new Date(data.approvedAt).toISOString() : null }
          : {}),
        ...(data.publishedAt !== undefined
          ? { publishedAt: data.publishedAt ? new Date(data.publishedAt).toISOString() : null }
          : {}),
        ...(data.metadata !== undefined
          ? { metadata: data.metadata as CollegeEvent['metadata'] }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      memoryState.events[idx] = updated;
      return updated;
    }

    await ensureCollegeEventsTables();
    try {
      const rows = await db
        .update(collegeCelebrations)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(collegeCelebrations.id, id))
        .returning();
      if (!rows[0]) return null;
      const theme = await this.getEventTheme(rows[0].id);
      return mapEventRowToDto(rows[0], theme);
    } catch (err) {
      if (!this.isForeignKeyError(err)) throw err;
      const rows = await db
        .update(collegeCelebrations)
        .set({
          ...data,
          ...(data.createdByUid !== undefined ? { createdByUid: null } : {}),
          ...(data.approvedByUid !== undefined ? { approvedByUid: null } : {}),
          updatedAt: new Date(),
        })
        .where(eq(collegeCelebrations.id, id))
        .returning();
      if (!rows[0]) return null;
      const theme = await this.getEventTheme(rows[0].id);
      return mapEventRowToDto(rows[0], theme);
    }
  }

  /**
   * Executes an event status transition alongside publication and audit entries atomically.
   */
  async transitionStatusWithAudit(params: {
    eventId: string;
    previousStatus: EventStatus;
    newStatus: EventStatus;
    actorUid: string;
    action: string;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
    extraUpdate?: Partial<typeof collegeCelebrations.$inferInsert>;
  }): Promise<CollegeEvent | null> {
    if (!this.usePg()) {
      const updated = await this.updateEvent(params.eventId, {
        status: params.newStatus,
        ...(params.extraUpdate ?? {}),
      });
      if (!updated) return null;
      await this.addPublication({
        id: randomUUID(),
        eventId: params.eventId,
        action: params.action,
        previousStatus: params.previousStatus,
        newStatus: params.newStatus,
        actorUid: params.actorUid,
        reason: params.reason ?? null,
      });
      await this.addAuditLog({
        id: randomUUID(),
        actorUid: params.actorUid,
        eventId: params.eventId,
        action: params.action,
        resourceType: 'COLLEGE_CELEBRATION',
        resourceId: params.eventId,
        beforeState: { status: params.previousStatus },
        afterState: { status: params.newStatus },
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      });
      return updated;
    }

    await ensureCollegeEventsTables();
    const runTransitionTx = async (nullActorFk: boolean) =>
      db.transaction(async (tx) => {
        const sanitizedExtra =
          nullActorFk && params.extraUpdate
            ? {
                ...params.extraUpdate,
                ...(params.extraUpdate.approvedByUid !== undefined
                  ? { approvedByUid: null }
                  : {}),
                ...(params.extraUpdate.createdByUid !== undefined
                  ? { createdByUid: null }
                  : {}),
              }
            : (params.extraUpdate ?? {});

        const updatedRows = await tx
          .update(collegeCelebrations)
          .set({
            status: params.newStatus,
            ...sanitizedExtra,
            updatedAt: new Date(),
          })
          .where(eq(collegeCelebrations.id, params.eventId))
          .returning();

        if (!updatedRows[0]) return null;

        await tx.insert(celebrationPublications).values({
          id: randomUUID(),
          eventId: params.eventId,
          action: params.action,
          previousStatus: params.previousStatus,
          newStatus: params.newStatus,
          actorUid: nullActorFk ? null : params.actorUid,
          reason: params.reason ?? null,
        });

        await tx.insert(celebrationAuditLogs).values({
          id: randomUUID(),
          actorUid: nullActorFk ? null : params.actorUid,
          eventId: params.eventId,
          action: params.action,
          resourceType: 'COLLEGE_CELEBRATION',
          resourceId: params.eventId,
          beforeState: { status: params.previousStatus },
          afterState: { status: params.newStatus },
          ipAddress: params.ipAddress ?? null,
          userAgent: params.userAgent ?? null,
        });

        return updatedRows[0];
      });

    let resultRow;
    try {
      resultRow = await runTransitionTx(false);
    } catch (err) {
      if (!this.isForeignKeyError(err)) throw err;
      resultRow = await runTransitionTx(true);
    }

    if (!resultRow) return null;
    const theme = await this.getEventTheme(resultRow.id);
    return mapEventRowToDto(resultRow, theme);
  }

  async deleteEvent(id: string): Promise<boolean> {
    if (!this.usePg()) {
      const len = memoryState.events.length;
      memoryState.events = memoryState.events.filter((e) => e.id !== id);
      return memoryState.events.length < len;
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .delete(collegeCelebrations)
      .where(eq(collegeCelebrations.id, id))
      .returning({ id: collegeCelebrations.id });
    return rows.length > 0;
  }

  async getEventTheme(eventId: string): Promise<EventTheme | null> {
    if (!this.usePg()) {
      return memoryState.themes.find((t) => t.eventId === eventId) ?? null;
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(celebrationThemes)
      .where(eq(celebrationThemes.eventId, eventId))
      .limit(1);
    return rows[0] ? mapThemeRowToDto(rows[0]) : null;
  }

  async listThemes(): Promise<EventTheme[]> {
    if (!this.usePg()) {
      return [...memoryState.themes];
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(celebrationThemes)
      .orderBy(desc(celebrationThemes.updatedAt));
    return rows.map(mapThemeRowToDto);
  }

  async upsertEventTheme(
    input: typeof celebrationThemes.$inferInsert
  ): Promise<EventTheme> {
    if (!this.usePg()) {
      const existingIdx = memoryState.themes.findIndex(
        (t) => t.id === input.id || t.eventId === input.eventId
      );
      const dto = mapThemeRowToDto({
        ...input,
        backgroundColor: input.backgroundColor ?? '#f8fafc',
        textColor: input.textColor ?? '#0f172a',
        logoOverlay: input.logoOverlay ?? 'NONE',
        logoAnimation: input.logoAnimation ?? 'none',
        faviconAsset: input.faviconAsset ?? null,
        bannerAsset: input.bannerAsset ?? null,
        backgroundAsset: input.backgroundAsset ?? null,
        loadingAnimation: input.loadingAnimation ?? null,
        welcomeAnimation: input.welcomeAnimation ?? null,
        animationEnabled: input.animationEnabled ?? true,
        snowEnabled: input.snowEnabled ?? false,
        musicEnabled: input.musicEnabled ?? false,
        reducedMotionFallback: input.reducedMotionFallback ?? true,
        configuration: input.configuration ?? {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      if (existingIdx >= 0) {
        memoryState.themes[existingIdx] = dto;
      } else {
        memoryState.themes.unshift(dto);
      }
      return dto;
    }

    await ensureCollegeEventsTables();
    const existing = await db
      .select()
      .from(celebrationThemes)
      .where(eq(celebrationThemes.eventId, input.eventId))
      .limit(1);

    if (existing[0]) {
      const rows = await db
        .update(celebrationThemes)
        .set({
          name: input.name,
          themeType: input.themeType,
          primaryColor: input.primaryColor,
          secondaryColor: input.secondaryColor,
          accentColor: input.accentColor,
          backgroundColor: input.backgroundColor,
          textColor: input.textColor,
          logoOverlay: input.logoOverlay,
          logoAnimation: input.logoAnimation,
          faviconAsset: input.faviconAsset,
          bannerAsset: input.bannerAsset,
          backgroundAsset: input.backgroundAsset,
          loadingAnimation: input.loadingAnimation,
          welcomeAnimation: input.welcomeAnimation,
          animationEnabled: input.animationEnabled,
          snowEnabled: input.snowEnabled,
          musicEnabled: input.musicEnabled,
          reducedMotionFallback: input.reducedMotionFallback,
          configuration: input.configuration,
          updatedAt: new Date(),
        })
        .where(eq(celebrationThemes.id, existing[0].id))
        .returning();
      return mapThemeRowToDto(rows[0]);
    }

    const rows = await db.insert(celebrationThemes).values(input).returning();
    return mapThemeRowToDto(rows[0]);
  }

  async getEventAssets(eventId: string): Promise<EventAssetDTO[]> {
    if (!this.usePg()) {
      return memoryState.assets.filter((a) => a.eventId === eventId);
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(celebrationAssets)
      .where(eq(celebrationAssets.eventId, eventId));
    return rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async createAsset(input: typeof celebrationAssets.$inferInsert): Promise<EventAssetDTO> {
    if (!this.usePg()) {
      const created: EventAssetDTO = {
        id: input.id,
        eventId: input.eventId ?? null,
        themeId: input.themeId ?? null,
        name: input.name,
        assetType: input.assetType,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        width: input.width ?? null,
        height: input.height ?? null,
        checksum: input.checksum ?? null,
        altText: input.altText ?? null,
        isApproved: input.isApproved ?? false,
        uploadedByUid: input.uploadedByUid ?? null,
        createdAt: new Date().toISOString(),
      };
      memoryState.assets.unshift(created);
      return created;
    }

    await ensureCollegeEventsTables();
    try {
      const rows = await db.insert(celebrationAssets).values(input).returning();
      return {
        ...rows[0],
        createdAt: rows[0].createdAt.toISOString(),
      };
    } catch (err) {
      if (!this.isForeignKeyError(err)) throw err;
      const rows = await db
        .insert(celebrationAssets)
        .values({ ...input, uploadedByUid: null })
        .returning();
      return {
        ...rows[0],
        createdAt: rows[0].createdAt.toISOString(),
      };
    }
  }

  async getWelcomeMessages(includeInactive = false): Promise<WelcomeMessageRecordDTO[]> {
    if (!this.usePg()) {
      return memoryState.welcomeMessages
        .filter((m) => includeInactive || m.isActive)
        .sort((a, b) => b.priority - a.priority);
    }

    await ensureCollegeEventsTables();
    const rows = includeInactive
      ? await db.select().from(welcomeMessages).orderBy(desc(welcomeMessages.priority))
      : await db
          .select()
          .from(welcomeMessages)
          .where(eq(welcomeMessages.isActive, true))
          .orderBy(desc(welcomeMessages.priority));
    return rows.map(mapWelcomeRowToDto);
  }

  async saveWelcomeMessage(
    input: typeof welcomeMessages.$inferInsert
  ): Promise<WelcomeMessageRecordDTO> {
    if (!this.usePg()) {
      const dto: WelcomeMessageRecordDTO = {
        id: input.id,
        eventId: input.eventId ?? null,
        title: input.title,
        message: input.message,
        language: input.language ?? 'en',
        audienceRoles: (input.audienceRoles ?? ['ALL']) as AudienceRole[],
        greetingType: input.greetingType ?? 'GENERAL',
        priority: input.priority ?? 50,
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        isActive: input.isActive ?? true,
        dismissible: input.dismissible ?? true,
        displayDurationMs: input.displayDurationMs ?? 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const idx = memoryState.welcomeMessages.findIndex((w) => w.id === input.id);
      if (idx >= 0) memoryState.welcomeMessages[idx] = dto;
      else memoryState.welcomeMessages.unshift(dto);
      return dto;
    }

    await ensureCollegeEventsTables();
    const existing = await db
      .select()
      .from(welcomeMessages)
      .where(eq(welcomeMessages.id, input.id))
      .limit(1);

    if (existing[0]) {
      const rows = await db
        .update(welcomeMessages)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(welcomeMessages.id, input.id))
        .returning();
      return mapWelcomeRowToDto(rows[0]);
    }

    const rows = await db.insert(welcomeMessages).values(input).returning();
    return mapWelcomeRowToDto(rows[0]);
  }

  async deleteWelcomeMessage(id: string): Promise<boolean> {
    if (!this.usePg()) {
      const len = memoryState.welcomeMessages.length;
      memoryState.welcomeMessages = memoryState.welcomeMessages.filter((w) => w.id !== id);
      return memoryState.welcomeMessages.length < len;
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .delete(welcomeMessages)
      .where(eq(welcomeMessages.id, id))
      .returning({ id: welcomeMessages.id });
    return rows.length > 0;
  }

  async getMotivationMessages(includeInactive = false): Promise<MotivationMessage[]> {
    if (!this.usePg()) {
      return memoryState.motivationMessages.filter((m) => includeInactive || m.active);
    }

    await ensureCollegeEventsTables();
    const rows = includeInactive
      ? await db
          .select()
          .from(motivationMessages)
          .orderBy(desc(motivationMessages.displayWeight))
      : await db
          .select()
          .from(motivationMessages)
          .where(eq(motivationMessages.isActive, true))
          .orderBy(desc(motivationMessages.displayWeight));
    return rows.map(mapMotivationRowToDto);
  }

  async saveMotivationMessage(
    input: typeof motivationMessages.$inferInsert
  ): Promise<MotivationMessage> {
    if (!this.usePg()) {
      const dto: MotivationMessage = {
        id: input.id,
        title: input.title,
        message: input.message,
        category: input.category,
        audience: (input.audienceRoles ?? ['ALL']) as AudienceRole[],
        active: input.isActive ?? true,
        language: input.language ?? 'en',
        attribution: input.attribution ?? undefined,
        sourceUrl: input.sourceUrl ?? undefined,
        eventId: input.eventId ?? null,
        activeFrom: input.activeFrom ?? null,
        activeUntil: input.activeUntil ?? null,
        displayWeight: input.displayWeight ?? 1,
      };
      const idx = memoryState.motivationMessages.findIndex((m) => m.id === input.id);
      if (idx >= 0) memoryState.motivationMessages[idx] = dto;
      else memoryState.motivationMessages.unshift(dto);
      return dto;
    }

    await ensureCollegeEventsTables();
    const existing = await db
      .select()
      .from(motivationMessages)
      .where(eq(motivationMessages.id, input.id))
      .limit(1);

    if (existing[0]) {
      const rows = await db
        .update(motivationMessages)
        .set(input)
        .where(eq(motivationMessages.id, input.id))
        .returning();
      return mapMotivationRowToDto(rows[0]);
    }

    const rows = await db.insert(motivationMessages).values(input).returning();
    return mapMotivationRowToDto(rows[0]);
  }

  async deleteMotivationMessage(id: string): Promise<boolean> {
    if (!this.usePg()) {
      const len = memoryState.motivationMessages.length;
      memoryState.motivationMessages = memoryState.motivationMessages.filter((m) => m.id !== id);
      return memoryState.motivationMessages.length < len;
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .delete(motivationMessages)
      .where(eq(motivationMessages.id, id))
      .returning({ id: motivationMessages.id });
    return rows.length > 0;
  }

  async getUserPreferences(userUid: string): Promise<CelebrationPreferencesDTO | null> {
    if (!this.usePg()) {
      return memoryState.preferences.get(userUid) ?? null;
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(userCelebrationPreferences)
      .where(eq(userCelebrationPreferences.userUid, userUid))
      .limit(1);
    if (!rows[0]) return null;
    return {
      userUid: rows[0].userUid,
      showWelcome: rows[0].showWelcome,
      showCelebrations: rows[0].showCelebrations,
      showAnimations: rows[0].showAnimations,
      showMotivation: rows[0].showMotivation,
      showBirthdayGreetings: rows[0].showBirthdayGreetings,
      reducedMotion: rows[0].reducedMotion,
      soundEnabled: rows[0].soundEnabled,
      preferredLanguage: rows[0].preferredLanguage,
      lastWelcomeAt: rows[0].lastWelcomeAt ? rows[0].lastWelcomeAt.toISOString() : null,
      updatedAt: rows[0].updatedAt.toISOString(),
    };
  }

  async saveUserPreferences(
    userUid: string,
    data: Partial<typeof userCelebrationPreferences.$inferInsert>
  ): Promise<CelebrationPreferencesDTO> {
    if (!this.usePg()) {
      const existing = memoryState.preferences.get(userUid);
      const next: CelebrationPreferencesDTO = {
        userUid,
        showWelcome: data.showWelcome ?? existing?.showWelcome ?? true,
        showCelebrations: data.showCelebrations ?? existing?.showCelebrations ?? true,
        showAnimations: data.showAnimations ?? existing?.showAnimations ?? true,
        showMotivation: data.showMotivation ?? existing?.showMotivation ?? true,
        showBirthdayGreetings:
          data.showBirthdayGreetings ?? existing?.showBirthdayGreetings ?? false,
        reducedMotion: data.reducedMotion ?? existing?.reducedMotion ?? false,
        soundEnabled: data.soundEnabled ?? existing?.soundEnabled ?? false,
        preferredLanguage: data.preferredLanguage ?? existing?.preferredLanguage ?? 'en',
        lastWelcomeAt: data.lastWelcomeAt
          ? new Date(data.lastWelcomeAt).toISOString()
          : existing?.lastWelcomeAt ?? null,
        updatedAt: new Date().toISOString(),
      };
      memoryState.preferences.set(userUid, next);
      return next;
    }

    await ensureCollegeEventsTables();
    const existing = await this.getUserPreferences(userUid);
    if (existing) {
      const rows = await db
        .update(userCelebrationPreferences)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(userCelebrationPreferences.userUid, userUid))
        .returning();
      const row = rows[0];
      return {
        userUid: row.userUid,
        showWelcome: row.showWelcome,
        showCelebrations: row.showCelebrations,
        showAnimations: row.showAnimations,
        showMotivation: row.showMotivation,
        showBirthdayGreetings: row.showBirthdayGreetings,
        reducedMotion: row.reducedMotion,
        soundEnabled: row.soundEnabled,
        preferredLanguage: row.preferredLanguage,
        lastWelcomeAt: row.lastWelcomeAt ? row.lastWelcomeAt.toISOString() : null,
        updatedAt: row.updatedAt.toISOString(),
      };
    }

    try {
      const rows = await db
        .insert(userCelebrationPreferences)
        .values({
          id: randomUUID(),
          userUid,
          ...data,
        })
        .returning();
      const row = rows[0];
      return {
        userUid: row.userUid,
        showWelcome: row.showWelcome,
        showCelebrations: row.showCelebrations,
        showAnimations: row.showAnimations,
        showMotivation: row.showMotivation,
        showBirthdayGreetings: row.showBirthdayGreetings,
        reducedMotion: row.reducedMotion,
        soundEnabled: row.soundEnabled,
        preferredLanguage: row.preferredLanguage,
        lastWelcomeAt: row.lastWelcomeAt ? row.lastWelcomeAt.toISOString() : null,
        updatedAt: row.updatedAt.toISOString(),
      };
    } catch {
      // Fallback for non-PG staff-cookie identities not present in users table
      return {
        userUid,
        showWelcome: data.showWelcome ?? true,
        showCelebrations: data.showCelebrations ?? true,
        showAnimations: data.showAnimations ?? true,
        showMotivation: data.showMotivation ?? true,
        showBirthdayGreetings: data.showBirthdayGreetings ?? false,
        reducedMotion: data.reducedMotion ?? false,
        soundEnabled: data.soundEnabled ?? false,
        preferredLanguage: data.preferredLanguage ?? 'en',
        lastWelcomeAt: data.lastWelcomeAt ? new Date(data.lastWelcomeAt).toISOString() : null,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  async addPublication(
    data: typeof celebrationPublications.$inferInsert
  ): Promise<EventPublicationDTO> {
    if (!this.usePg()) {
      const entry: EventPublicationDTO = {
        id: data.id,
        eventId: data.eventId,
        action: data.action,
        previousStatus: data.previousStatus ?? null,
        newStatus: data.newStatus ?? null,
        actorUid: data.actorUid ?? null,
        reason: data.reason ?? null,
        createdAt: new Date().toISOString(),
      };
      memoryState.publications.unshift(entry);
      return entry;
    }

    await ensureCollegeEventsTables();
    try {
      const rows = await db.insert(celebrationPublications).values(data).returning();
      return {
        ...rows[0],
        createdAt: rows[0].createdAt.toISOString(),
      };
    } catch {
      const rows = await db
        .insert(celebrationPublications)
        .values({ ...data, actorUid: null })
        .returning();
      return {
        ...rows[0],
        createdAt: rows[0].createdAt.toISOString(),
      };
    }
  }

  async listPublications(limit = 50): Promise<EventPublicationDTO[]> {
    if (!this.usePg()) {
      return memoryState.publications.slice(0, limit);
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(celebrationPublications)
      .orderBy(desc(celebrationPublications.createdAt))
      .limit(limit);
    return rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async addAuditLog(
    data: typeof celebrationAuditLogs.$inferInsert
  ): Promise<EventAuditLogDTO> {
    if (!this.usePg()) {
      const entry: EventAuditLogDTO = {
        id: data.id,
        actorUid: data.actorUid ?? null,
        eventId: data.eventId ?? null,
        action: data.action,
        resourceType: data.resourceType,
        resourceId: data.resourceId ?? null,
        beforeState: data.beforeState ?? null,
        afterState: data.afterState ?? null,
        ipAddress: data.ipAddress ?? null,
        userAgent: data.userAgent ?? null,
        correlationId: data.correlationId ?? null,
        createdAt: new Date().toISOString(),
      };
      memoryState.auditLogs.unshift(entry);
      return entry;
    }

    await ensureCollegeEventsTables();
    try {
      const rows = await db.insert(celebrationAuditLogs).values(data).returning();
      return {
        ...rows[0],
        createdAt: rows[0].createdAt.toISOString(),
      };
    } catch {
      const rows = await db
        .insert(celebrationAuditLogs)
        .values({ ...data, actorUid: null })
        .returning();
      return {
        ...rows[0],
        createdAt: rows[0].createdAt.toISOString(),
      };
    }
  }

  async listAuditLogs(limit = 60): Promise<EventAuditLogDTO[]> {
    if (!this.usePg()) {
      return memoryState.auditLogs.slice(0, limit);
    }

    await ensureCollegeEventsTables();
    const rows = await db
      .select()
      .from(celebrationAuditLogs)
      .orderBy(desc(celebrationAuditLogs.createdAt))
      .limit(limit);
    return rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}

export const collegeEventsRepository = new CollegeEventsRepository();
