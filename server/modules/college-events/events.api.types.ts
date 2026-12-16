import type { Request } from 'express';
import type { EventAnimation, EventTheme } from './events.types.ts';

export type EventPermission =
  | 'events.view'
  | 'events.create'
  | 'events.update'
  | 'events.delete'
  | 'events.approve'
  | 'events.publish'
  | 'events.manage_themes'
  | 'events.manage_greetings'
  | 'events.manage_motivation'
  | 'events.manage_preferences'
  | 'events.manage_animations';

export interface EventAuthenticatedUser {
  uid: string;
  role: string;
  permissions: string[];
  displayName?: string;
  firstName?: string;
  timezone?: string;
  dateOfBirth?: string | null;
  registrationNumber?: string | null;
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
  allowCombinedTheme?: boolean;
  metadata?: Record<string, unknown>;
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
  allowCombinedTheme?: boolean;
  metadata?: Record<string, unknown>;
}

export interface UpsertThemeInput {
  eventId: string;
  name: string;
  themeType: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor?: string;
  textColor?: string;
  logoOverlay?: string;
  logoAnimation?: string;
  faviconAsset?: string;
  bannerAsset?: string;
  backgroundAsset?: string;
  loadingAnimation?: string;
  welcomeAnimation?: string;
  animation: EventAnimation;
  animationEnabled: boolean;
  snowEnabled: boolean;
  musicEnabled: boolean;
  reducedMotionFallback?: boolean;
  configuration?: Record<string, unknown>;
}

export interface UpsertWelcomeInput {
  id?: string;
  eventId?: string | null;
  title: string;
  message: string;
  language: string;
  audienceRoles: string[];
  greetingType: string;
  priority: number;
  startDate?: string | null;
  endDate?: string | null;
  isActive: boolean;
  dismissible: boolean;
  displayDurationMs: number;
}

export interface UpsertMotivationInput {
  id?: string;
  title: string;
  message: string;
  category: string;
  audienceRoles: string[];
  language: string;
  attribution?: string | null;
  sourceUrl?: string | null;
  eventId?: string | null;
  activeFrom?: string | null;
  activeUntil?: string | null;
  isActive: boolean;
  displayWeight: number;
}

export interface CreateAssetInput {
  eventId?: string | null;
  themeId?: string | null;
  name: string;
  assetType: string;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  width?: number | null;
  height?: number | null;
  altText?: string | null;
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

export type ThemePresetMap = Record<string, EventTheme>;
