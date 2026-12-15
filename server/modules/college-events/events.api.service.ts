import { randomUUID } from "node:crypto";
import { getDb, saveDb, type CollegeCelebrationStateRecord } from "../../data/store.ts";
import type { ModuleActor } from "../../lib/moduleActor.ts";
import type { CollegeEvent, EventTheme, MotivationMessage, WelcomeGreeting } from "./events.types.ts";
import type { CreateEventDto, EventAuditLogRecord, EventLifecycle, PublicationRecord, StoredCelebrationEvent, UpdateEventDto, UserEventPreferences } from "./events.api.types.ts";
import { eventInvalidTransition, eventNotFound } from "./events.api.errors.ts";
import { buildActiveEventResponse, getActiveEvents } from "./events.engine.ts";
import { getDateInTimezone, formatDateKey } from "./events.dates.ts";
import { COLLEGE_TIMEZONE, GREETING_MESSAGES } from "./events.constants.ts";
import { generateAnnualCalendar } from "./calendar/calendar.generator.ts";
import type { AnnualEventCategory } from "./calendar/calendar.types.ts";

const DEFAULT_MOTIVATIONS: MotivationMessage[] = [
  { id: "motivation-focus", title: "Focus", message: "Small consistent steps every day compound into remarkable progress.", category: "STUDY", audience: ["ALL", "STUDENT"], active: true, language: "en" },
  { id: "motivation-kindness", title: "Kindness", message: "Treat every classmate and colleague with the respect you would like to receive.", category: "COMMUNITY", audience: ["ALL"], active: true, language: "en" },
  { id: "motivation-resilience", title: "Resilience", message: "A setback is a lesson, not an ending. Ask for help early and keep going.", category: "STUDY", audience: ["STUDENT", "LECTURER"], active: true, language: "en" },
];

export function ensureCelebrationState(): CollegeCelebrationStateRecord {
  const db = getDb();
  if (!db.collegeCelebrationState) {
    db.collegeCelebrationState = { events: [], publications: [], greetings: [], motivations: [], preferences: {}, auditLogs: [], seededYear: null };
  }
  const state = db.collegeCelebrationState;
  state.events ??= []; state.publications ??= []; state.greetings ??= []; state.motivations ??= [];
  state.preferences ??= {}; state.auditLogs ??= [];
  const year = getDateInTimezone(new Date(), COLLEGE_TIMEZONE).year;
  if (state.seededYear !== year) {
    seedAnnualEvents(state, year);
    state.seededYear = year;
  }
  if (!state.motivations.length) state.motivations = DEFAULT_MOTIVATIONS.map((m) => ({ ...m }) as unknown as Record<string, unknown>);
  saveDb(db);
  return state;
}

function seedAnnualEvents(state: CollegeCelebrationStateRecord, year: number): void {
  const now = new Date().toISOString();
  const generated = generateAnnualCalendar(year);
  for (const g of generated) {
    const id = `annual-${g.slug}-${year}`;
    if (state.events.some((e) => e.id === id)) continue;
    const audiences = g.category === "ACADEMIC" ? ["STUDENT", "LECTURER", "ADMIN"] : ["ALL"];
    const event: StoredCelebrationEvent = {
      id, title: g.title, slug: `${g.slug}-${year}`,
      description: g.description,
      category: g.category as CollegeEvent["category"],
      dateRule: g.dateRule === "MANUAL" ? "MANUAL" : g.dateRule,
      startDate: g.startDate, endDate: g.endDate, annual: true, priority: g.priority,
      status: "SCHEDULED", audiences: audiences as CollegeEvent["audiences"],
      showOnWebsite: true, showOnStudentPortal: true, showOnStaffPortal: true, showOnMobile: true,
      showWelcome: g.category === "NATIONAL" || g.category === "COLLEGE",
      showLoadingScreen: g.category === "NATIONAL" || g.category === "COLLEGE",
      lifecycle: "PUBLISHED", publishedAt: now, createdAt: now, updatedAt: now,
    };
    state.events.push(event as unknown as Record<string, unknown>);
  }
}

function asEvent(row: Record<string, unknown>): StoredCelebrationEvent {
  return row as unknown as StoredCelebrationEvent;
}

function audit(state: CollegeCelebrationStateRecord, actorKey: string, action: string, eventId: string | null, detail?: string): void {
  const log: EventAuditLogRecord = { id: randomUUID(), eventId, actorKey, action, detail, at: new Date().toISOString() };
  state.auditLogs.push(log as unknown as Record<string, unknown>);
}

function categoryToEventCategory(c: AnnualEventCategory): CollegeEvent["category"] { return c; }
export { categoryToEventCategory };

export class CollegeEventsService {
  listPublishedEvents(): CollegeEvent[] {
    const state = ensureCelebrationState();
    return state.events.map(asEvent).filter((e) => e.lifecycle === "PUBLISHED" && e.status !== "CANCELLED").map(stripLifecycle);
  }

  listAllEvents(): StoredCelebrationEvent[] {
    return ensureCelebrationState().events.map(asEvent);
  }

  findById(id: string): StoredCelebrationEvent {
    const row = ensureCelebrationState().events.find((e) => e.id === id);
    if (!row) throw eventNotFound();
    return asEvent(row);
  }

  findBySlug(slug: string): StoredCelebrationEvent {
    const row = ensureCelebrationState().events.find((e) => e.slug === slug);
    if (!row) throw eventNotFound();
    return asEvent(row);
  }

  createEvent(actor: ModuleActor, dto: CreateEventDto): StoredCelebrationEvent {
    const state = ensureCelebrationState();
    if (state.events.some((e) => e.slug === dto.slug)) throw eventInvalidTransition("DUPLICATE_SLUG", "create with an existing slug; use a unique slug");
    const now = new Date().toISOString();
    const event: StoredCelebrationEvent = {
      ...dto, id: randomUUID(), status: "DRAFT", lifecycle: "DRAFT",
      createdBy: actor.id, createdAt: now, updatedAt: now,
    };
    state.events.push(event as unknown as Record<string, unknown>);
    audit(state, actor.actorKey, "CREATE", event.id);
    saveDb(getDb());
    return event;
  }

  updateEvent(actor: ModuleActor, id: string, patch: UpdateEventDto): StoredCelebrationEvent {
    const state = ensureCelebrationState();
    const row = state.events.find((e) => e.id === id);
    if (!row) throw eventNotFound();
    const event = asEvent(row);
    if (event.lifecycle === "CANCELLED") throw eventInvalidTransition(event.lifecycle, "update");
    if (patch.slug && patch.slug !== event.slug && state.events.some((e) => e.slug === patch.slug)) throw eventInvalidTransition("DUPLICATE_SLUG", "reuse an existing slug");
    Object.assign(event, patch, { updatedAt: new Date().toISOString() });
    audit(state, actor.actorKey, "UPDATE", event.id);
    saveDb(getDb());
    return event;
  }

  deleteEvent(actor: ModuleActor, id: string): void {
    const state = ensureCelebrationState();
    const idx = state.events.findIndex((e) => e.id === id);
    if (idx < 0) throw eventNotFound();
    state.events.splice(idx, 1);
    audit(state, actor.actorKey, "DELETE", id);
    saveDb(getDb());
  }

  private transition(actor: ModuleActor, id: string, action: string, allowed: EventLifecycle[], apply: (e: StoredCelebrationEvent, now: string) => void): StoredCelebrationEvent {
    const state = ensureCelebrationState();
    const row = state.events.find((e) => e.id === id);
    if (!row) throw eventNotFound();
    const event = asEvent(row);
    if (!allowed.includes(event.lifecycle)) throw eventInvalidTransition(event.lifecycle, action);
    const now = new Date().toISOString();
    apply(event, now);
    event.updatedAt = now;
    audit(state, actor.actorKey, action.toUpperCase(), event.id);
    saveDb(getDb());
    return event;
  }

  approveEvent(actor: ModuleActor, id: string): StoredCelebrationEvent {
    return this.transition(actor, id, "approve", ["DRAFT", "PENDING_APPROVAL"], (e) => { e.lifecycle = "APPROVED"; e.approvedBy = actor.actorKey; });
  }

  publishEvent(actor: ModuleActor, id: string): StoredCelebrationEvent {
    const event = this.transition(actor, id, "publish", ["APPROVED"], (e, now) => { e.lifecycle = "PUBLISHED"; e.status = "SCHEDULED"; e.publishedAt = now; });
    const state = ensureCelebrationState();
    const pub: PublicationRecord = { id: randomUUID(), eventId: event.id, publishedBy: actor.actorKey, publishedAt: new Date().toISOString(), channel: "PORTAL" };
    state.publications.push(pub as unknown as Record<string, unknown>);
    saveDb(getDb());
    return event;
  }

  pauseEvent(actor: ModuleActor, id: string): StoredCelebrationEvent {
    return this.transition(actor, id, "pause", ["PUBLISHED", "APPROVED"], (e) => { e.lifecycle = "PAUSED"; e.status = "PAUSED"; });
  }

  cancelEvent(actor: ModuleActor, id: string): StoredCelebrationEvent {
    return this.transition(actor, id, "cancel", ["DRAFT", "PENDING_APPROVAL", "APPROVED", "PUBLISHED", "PAUSED"], (e) => { e.lifecycle = "CANCELLED"; e.status = "CANCELLED"; });
  }

  getActive(now: Date = new Date()) {
    return buildActiveEventResponse(this.listPublishedEvents(), now, COLLEGE_TIMEZONE);
  }

  getCalendarEvents(now: Date = new Date()): CollegeEvent[] {
    return getActiveEvents(this.listPublishedEvents(), now, COLLEGE_TIMEZONE);
  }

  getEventTheme(event?: CollegeEvent | null): EventTheme | null {
    return event?.theme ?? null;
  }

  getWelcomeMessages(actor: ModuleActor, now: Date = new Date()): WelcomeGreeting {
    const date = getDateInTimezone(now, COLLEGE_TIMEZONE);
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: COLLEGE_TIMEZONE, hour: "2-digit", hour12: false }).format(now)) || 0;
    const greeting = hour < 12 ? GREETING_MESSAGES.morning : hour < 17 ? GREETING_MESSAGES.afternoon : hour < 21 ? GREETING_MESSAGES.evening : GREETING_MESSAGES.night;
    const active = this.getActive(now);
    const motivation = active.primaryEvent?.showWelcome ? this.getDailyMotivation(now)?.message : undefined;
    return {
      greeting,
      displayName: actor.name || "there",
      role: (actor.role || "GUEST") as WelcomeGreeting["role"],
      message: `Welcome to HI-TECH College, ${actor.name || "there"}.`,
      motivation,
      event: active.primaryEvent ?? undefined,
      localTime: now.toLocaleTimeString("en-KE", { timeZone: COLLEGE_TIMEZONE }),
      timezone: COLLEGE_TIMEZONE,
    };
  }

  getDailyMotivation(now: Date = new Date()): MotivationMessage | null {
    const state = ensureCelebrationState();
    const list = (state.motivations as unknown as MotivationMessage[]).filter((m) => m.active);
    if (!list.length) return null;
    const key = formatDateKey(getDateInTimezone(now, COLLEGE_TIMEZONE));
    let hash = 0;
    for (const ch of key) hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0;
    return list[Math.abs(hash) % list.length];
  }

  getMotivationMessages(): MotivationMessage[] {
    return ensureCelebrationState().motivations as unknown as MotivationMessage[];
  }

  getWelcomeGreetings(): WelcomeGreeting[] {
    const state = ensureCelebrationState();
    return state.greetings as unknown as WelcomeGreeting[];
  }

  getUserPreferences(actorKey: string): UserEventPreferences {
    const state = ensureCelebrationState();
    const existing = state.preferences[actorKey] as unknown as UserEventPreferences | undefined;
    return existing ?? { actorKey, animationsEnabled: true, snowEnabled: false, musicEnabled: false, decorationsEnabled: true, themeOverride: null, updatedAt: new Date().toISOString() };
  }

  saveUserPreferences(actor: ModuleActor, patch: Partial<UserEventPreferences>): UserEventPreferences {
    const state = ensureCelebrationState();
    const current = this.getUserPreferences(actor.actorKey);
    const next: UserEventPreferences = { ...current, ...patch, actorKey: actor.actorKey, updatedAt: new Date().toISOString() };
    state.preferences[actor.actorKey] = next as unknown as Record<string, unknown>;
    audit(state, actor.actorKey, "PREFERENCES_UPDATE", null);
    saveDb(getDb());
    return next;
  }

  addPublication(actor: ModuleActor, eventId: string, channel = "PORTAL"): PublicationRecord {
    this.findById(eventId);
    const state = ensureCelebrationState();
    const pub: PublicationRecord = { id: randomUUID(), eventId, publishedBy: actor.actorKey, publishedAt: new Date().toISOString(), channel };
    state.publications.push(pub as unknown as Record<string, unknown>);
    audit(state, actor.actorKey, "PUBLISH_RECORD", eventId);
    saveDb(getDb());
    return pub;
  }

  addAuditLog(actorKey: string, action: string, eventId: string | null, detail?: string): void {
    const state = ensureCelebrationState();
    audit(state, actorKey, action, eventId, detail);
    saveDb(getDb());
  }
}

function stripLifecycle(e: StoredCelebrationEvent): CollegeEvent {
  const { lifecycle: _lifecycle, approvedBy: _a, publishedAt: _p, ...rest } = e;
  return rest;
}
