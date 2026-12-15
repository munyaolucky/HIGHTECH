import type { Request } from "express";
import type { AudienceRole, CollegeEvent, EventCategory, EventDateRule, EventTheme } from "./events.types.ts";

export type EventPermission =
  | "events.view"
  | "events.create"
  | "events.update"
  | "events.delete"
  | "events.approve"
  | "events.publish"
  | "events.manage_themes"
  | "events.manage_greetings"
  | "events.manage_motivation"
  | "events.manage_preferences"
  | "events.manage_animations";

export interface EventAuthenticatedUser {
  uid: string;
  role: string;
  permissions: string[];
  displayName?: string;
  firstName?: string;
  timezone?: string;
}

export interface EventRequest extends Request {
  user?: EventAuthenticatedUser;
}

export interface CreateEventInput {
  title: string;
  slug: string;
  description?: string;
  category: string;
  dateRule: string;
  startDate: string;
  endDate: string;
  annual: boolean;
  priority: number;
  status: string;
  audiences: string[];
  showOnWebsite: boolean;
  showOnStudentPortal: boolean;
  showOnStaffPortal: boolean;
  showOnMobile: boolean;
  showWelcome: boolean;
  showLoadingScreen: boolean;
}

export interface UpdateEventInput {
  title?: string;
  slug?: string;
  description?: string;
  category?: string;
  dateRule?: string;
  startDate?: string;
  endDate?: string;
  annual?: boolean;
  priority?: number;
  status?: string;
  audiences?: string[];
  showOnWebsite?: boolean;
  showOnStudentPortal?: boolean;
  showOnStaffPortal?: boolean;
  showOnMobile?: boolean;
  showWelcome?: boolean;
  showLoadingScreen?: boolean;
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export type EventLifecycle = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PUBLISHED" | "PAUSED" | "CANCELLED";

export interface StoredCelebrationEvent extends CollegeEvent {
  lifecycle: EventLifecycle;
  approvedBy?: string;
  publishedAt?: string;
}

export interface CreateEventDto {
  title: string;
  slug: string;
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