import type { Request } from "express";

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