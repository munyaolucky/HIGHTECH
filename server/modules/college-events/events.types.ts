export type EventCategory =
  | 'NATIONAL'
  | 'INTERNATIONAL'
  | 'RELIGIOUS'
  | 'CULTURAL'
  | 'ACADEMIC'
  | 'COLLEGE'
  | 'PERSONAL'
  | 'SPORTS'
  | 'AWARENESS'
  | 'SEASONAL';

export type EventStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED';

export type EventDateRule =
  | 'FIXED'
  | 'EASTER_RELATIVE'
  | 'MANUAL'
  | 'NTH_WEEKDAY'
  | 'LAST_WEEKDAY'
  | 'ISLAMIC_MANUAL';

export type EventAnimation =
  | 'NONE'
  | 'SNOW'
  | 'CONFETTI'
  | 'FIREWORKS'
  | 'HEARTS'
  | 'FLOWERS'
  | 'LIGHTS'
  | 'STARS'
  | 'BALLOONS'
  | 'LEAVES'
  | 'GRADUATION'
  | 'CULTURAL';

export type LogoOverlayType =
  | 'NONE'
  | 'SANTA_HAT'
  | 'GRADUATION_CAP'
  | 'KENYA_RIBBON'
  | 'ANNIVERSARY_LAUREL'
  | 'CRESCENT_STARS'
  | 'HEART_BADGE'
  | 'ECO_LEAF'
  | 'FLAME_TORCH';

export type PortalSurface = 'website' | 'student' | 'staff' | 'mobile';

export type AudienceRole =
  | 'ALL'
  | 'STUDENT'
  | 'PARENT'
  | 'LECTURER'
  | 'ADMIN'
  | 'PRINCIPAL'
  | 'REGISTRAR'
  | 'FINANCE_OFFICER'
  | 'HR'
  | 'LIBRARIAN'
  | 'GUEST';

export interface EventDate {
  startDate: string;
  endDate: string;
  timezone: string;
}

export interface EventTheme {
  id?: string;
  eventId?: string;
  name?: string;
  themeType?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  logoOverlay?: LogoOverlayType | string;
  logoAnimation?: string;
  favicon?: string;
  banner?: string;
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

export interface CollegeEventMetadata extends Record<string, unknown> {
  easterOffsetDays?: number;
  durationDays?: number;
  nthWeekday?: {
    month: number;
    weekday: number;
    occurrence: number;
  };
  lastWeekday?: {
    month: number;
    weekday: number;
  };
  verificationRequired?: boolean;
  verifiedForYear?: number | null;
  quietExamMode?: boolean;
  kenyanPublicHoliday?: boolean;
  badgeLabel?: string;
  tagline?: string;
  taglineSw?: string;
}

export interface CollegeEvent {
  id: string;
  title: string;
  slug: string;
  description?: string;
  category: EventCategory;
  dateRule: EventDateRule;
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  timezone?: string;
  annual: boolean;
  priority: number;
  status: EventStatus;
  visibility?: 'PUBLIC' | 'AUTHENTICATED' | 'INTERNAL';
  theme?: EventTheme | null;
  audiences: AudienceRole[];
  showOnWebsite: boolean;
  showOnStudentPortal: boolean;
  showOnStaffPortal: boolean;
  showOnMobile: boolean;
  showWelcome: boolean;
  showLoadingScreen: boolean;
  allowCombinedTheme?: boolean;
  metadata?: CollegeEventMetadata;
  createdBy?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WelcomeMessageRecordDTO {
  id: string;
  eventId?: string | null;
  title: string;
  message: string;
  language: string;
  audienceRoles: AudienceRole[];
  greetingType: string;
  priority: number;
  startDate?: string | null;
  endDate?: string | null;
  isActive: boolean;
  dismissible: boolean;
  displayDurationMs: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MotivationMessage {
  id: string;
  title: string;
  message: string;
  category: string;
  audience: AudienceRole[];
  active: boolean;
  language: string;
  attribution?: string;
  sourceUrl?: string;
  eventId?: string | null;
  activeFrom?: string | null;
  activeUntil?: string | null;
  displayWeight?: number;
}

export interface WelcomeGreeting {
  greeting: string;
  greetingSw: string;
  displayName: string;
  role: AudienceRole | string;
  message: string;
  messageTitle?: string;
  motivation?: string;
  motivationAttribution?: string;
  event?: CollegeEvent | null;
  theme?: EventTheme | null;
  isBirthday?: boolean;
  birthdayMessage?: string;
  localTime: string;
  timezone: string;
  language: string;
}

export interface EventCountdown {
  eventId: string;
  title: string;
  slug: string;
  category: EventCategory;
  targetDate: string;
  daysRemaining: number;
  isOngoing: boolean;
  accentColor?: string;
}

export interface CelebrationPreferencesDTO {
  userUid: string;
  showWelcome: boolean;
  showCelebrations: boolean;
  showAnimations: boolean;
  showMotivation: boolean;
  showBirthdayGreetings: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
  preferredLanguage: 'en' | 'sw' | string;
  lastWelcomeAt?: string | null;
  updatedAt?: string;
}

export interface ActiveEventResponse {
  date: string;
  timezone: string;
  events: CollegeEvent[];
  overlappingEvents?: CollegeEvent[];
  primaryEvent: CollegeEvent | null;
  theme: EventTheme | null;
  nextEvent: CollegeEvent | null;
  countdown?: EventCountdown | null;
  quietMode?: boolean;
}

export interface EventAssetDTO {
  id: string;
  eventId?: string | null;
  themeId?: string | null;
  name: string;
  assetType: string;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  width?: number | null;
  height?: number | null;
  checksum?: string | null;
  altText?: string | null;
  isApproved: boolean;
  uploadedByUid?: string | null;
  createdAt: string;
}

export interface EventAuditLogDTO {
  id: string;
  actorUid?: string | null;
  eventId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  beforeState?: unknown;
  afterState?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  correlationId?: string | null;
  createdAt: string;
}

export interface EventPublicationDTO {
  id: string;
  eventId: string;
  action: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  actorUid?: string | null;
  reason?: string | null;
  createdAt: string;
}
