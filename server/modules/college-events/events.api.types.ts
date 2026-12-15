import type { AudienceRole, CollegeEvent, EventCategory, EventDateRule, EventTheme } from "./events.types.ts";

export type EventLifecycle = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PUBLISHED" | "PAUSED" | "CANCELLED";

export interface StoredCelebrationEvent extends CollegeEvent {
  lifecycle: EventLifecycle;
  approvedBy?: string;
  publishedAt?: string;
}

export interface CreateEventDto {
  title: string;
  slug?: string;
  description?: string;
  category: EventCategory;
  dateRule: EventDateRule;
  startDate: string;
  endDate: string;
  annual: boolean;
  priority: number;
  theme?: EventTheme;
  audiences: AudienceRole[];
  showOnWebsite: boolean;
  showOnStudentPortal: boolean;
  showOnStaffPortal: boolean;
  showOnMobile: boolean;
  showWelcome: boolean;
  showLoadingScreen: boolean;
}

export type UpdateEventDto = Partial<CreateEventDto>;

export interface UserEventPreferences {
  actorKey: string;
  animationsEnabled: boolean;
  snowEnabled: boolean;
  musicEnabled: boolean;
  decorationsEnabled: boolean;
  themeOverride: string | null;
  updatedAt: string;
}

export interface PublicationRecord {
  id: string;
  eventId: string;
  publishedBy: string;
  publishedAt: string;
  channel: string;
}

export interface EventAuditLogRecord {
  id: string;
  eventId: string | null;
  actorKey: string;
  action: string;
  detail?: string;
  at: string;
}
