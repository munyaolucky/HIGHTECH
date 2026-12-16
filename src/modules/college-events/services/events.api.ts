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

export interface EventThemeDTO {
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

export interface CollegeEventDTO {
  id: string;
  title: string;
  slug: string;
  description?: string;
  category: EventCategory;
  dateRule: EventDateRule;
  startDate: string;
  endDate: string;
  annual: boolean;
  priority: number;
  status: EventStatus;
  theme?: EventThemeDTO | null;
  audiences: string[];
  showOnWebsite: boolean;
  showOnStudentPortal: boolean;
  showOnStaffPortal: boolean;
  showOnMobile: boolean;
  showWelcome: boolean;
  showLoadingScreen: boolean;
  allowCombinedTheme?: boolean;
  metadata?: {
    badgeLabel?: string;
    tagline?: string;
    taglineSw?: string;
    kenyanPublicHoliday?: boolean;
    quietExamMode?: boolean;
    verificationRequired?: boolean;
    verifiedForYear?: number | null;
    [key: string]: unknown;
  };
  createdBy?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  publishedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventCountdownDTO {
  eventId: string;
  title: string;
  slug: string;
  category: EventCategory;
  targetDate: string;
  daysRemaining: number;
  isOngoing: boolean;
  accentColor?: string;
}

export interface ActiveEventResponseDTO {
  date: string;
  timezone: string;
  events: CollegeEventDTO[];
  overlappingEvents?: CollegeEventDTO[];
  primaryEvent: CollegeEventDTO | null;
  theme: EventThemeDTO | null;
  nextEvent: CollegeEventDTO | null;
  countdown?: EventCountdownDTO | null;
  quietMode?: boolean;
}

export interface WelcomeGreetingDTO {
  greeting: string;
  greetingSw: string;
  displayName: string;
  role: string;
  message: string;
  messageTitle?: string;
  motivation?: string;
  motivationAttribution?: string;
  event?: CollegeEventDTO | null;
  theme?: EventThemeDTO | null;
  isBirthday?: boolean;
  birthdayMessage?: string;
  localTime: string;
  timezone: string;
  language: string;
}

export interface MotivationMessageDTO {
  id: string;
  title: string;
  message: string;
  category: string;
  audience: string[];
  active: boolean;
  language: string;
  attribution?: string;
  sourceUrl?: string;
  eventId?: string | null;
  displayWeight?: number;
}

export interface WelcomeMessageRecordDTO {
  id: string;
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

export interface CelebrationPreferencesDTO {
  userUid: string;
  showWelcome: boolean;
  showCelebrations: boolean;
  showAnimations: boolean;
  showMotivation: boolean;
  showBirthdayGreetings: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
  preferredLanguage: string;
  lastWelcomeAt?: string | null;
  updatedAt?: string;
}

export interface EventNotificationsDTO {
  activeBanner: CollegeEventDTO | null;
  upcomingCountdowns: EventCountdownDTO[];
  unreadHighlights: Array<{
    id: string;
    title: string;
    message: string;
    category: string;
    startsOn: string;
    isOngoing: boolean;
    accentColor?: string;
  }>;
}

export interface EventAuditLogDTO {
  id: string;
  actorUid?: string | null;
  eventId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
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

const CACHE_KEY_PREFIX = 'hitech_ce_cache_v1_';

function readCache<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_KEY_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; payload: T };
    // Cache offline reads up to 12 hours
    if (Date.now() - parsed.savedAt > 12 * 60 * 60 * 1000) return null;
    return parsed.payload;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, payload: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${CACHE_KEY_PREFIX}${key}`,
      JSON.stringify({ savedAt: Date.now(), payload })
    );
  } catch {
    // Ignore quota errors cleanly
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/college-events${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const json = (await response.json()) as {
    success: boolean;
    data?: T;
    error?: { message?: string; details?: unknown } | string;
  };

  if (!response.ok || !json.success) {
    const message =
      typeof json.error === 'string'
        ? json.error
        : json.error?.message || `Request failed (${response.status})`;
    throw new Error(message);
  }

  return json.data as T;
}

export const collegeEventsApi = {
  async getActive(surface: PortalSurface = 'website', previewDate?: string): Promise<ActiveEventResponseDTO> {
    const params = new URLSearchParams({ surface });
    if (previewDate) params.set('previewDate', previewDate);
    const cacheKey = `active_${surface}_${previewDate ?? 'live'}`;
    try {
      const data = await apiRequest<ActiveEventResponseDTO>(`/active?${params.toString()}`);
      writeCache(cacheKey, data);
      return data;
    } catch (err) {
      const cached = readCache<ActiveEventResponseDTO>(cacheKey);
      if (cached) return cached;
      throw err;
    }
  },

  async getCalendar(params?: {
    year?: number;
    month?: number;
    category?: string;
    includeDrafts?: boolean;
  }): Promise<CollegeEventDTO[]> {
    const q = new URLSearchParams();
    if (params?.year) q.set('year', String(params.year));
    if (params?.month) q.set('month', String(params.month));
    if (params?.category) q.set('category', params.category);
    if (params?.includeDrafts) q.set('includeDrafts', 'true');
    const suffix = q.toString() ? `?${q.toString()}` : '';
    const cacheKey = `calendar_${suffix}`;
    try {
      const data = await apiRequest<CollegeEventDTO[]>(`/calendar${suffix}`);
      writeCache(cacheKey, data);
      return data;
    } catch (err) {
      const cached = readCache<CollegeEventDTO[]>(cacheKey);
      if (cached) return cached;
      throw err;
    }
  },

  async getCountdowns(surface?: PortalSurface, limit = 6): Promise<EventCountdownDTO[]> {
    const q = new URLSearchParams({ limit: String(limit) });
    if (surface) q.set('surface', surface);
    return apiRequest<EventCountdownDTO[]>(`/countdowns?${q.toString()}`);
  },

  async getWelcome(surface: PortalSurface = 'student'): Promise<WelcomeGreetingDTO> {
    return apiRequest<WelcomeGreetingDTO>(`/welcome?surface=${surface}`);
  },

  async getDailyMotivation(language = 'en'): Promise<MotivationMessageDTO> {
    const cacheKey = `motivation_${language}`;
    try {
      const data = await apiRequest<MotivationMessageDTO>(`/motivation/daily?language=${language}`);
      writeCache(cacheKey, data);
      return data;
    } catch (err) {
      const cached = readCache<MotivationMessageDTO>(cacheKey);
      if (cached) return cached;
      throw err;
    }
  },

  async getNotifications(surface?: PortalSurface): Promise<EventNotificationsDTO> {
    const q = surface ? `?surface=${surface}` : '';
    return apiRequest<EventNotificationsDTO>(`/notifications${q}`);
  },

  async getPreferences(): Promise<CelebrationPreferencesDTO> {
    return apiRequest<CelebrationPreferencesDTO>('/preferences');
  },

  async updatePreferences(
    patch: Partial<CelebrationPreferencesDTO> & { markWelcomeSeen?: boolean }
  ): Promise<CelebrationPreferencesDTO> {
    return apiRequest<CelebrationPreferencesDTO>('/preferences', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  // Admin endpoints
  async listAdminEvents(): Promise<CollegeEventDTO[]> {
    return apiRequest<CollegeEventDTO[]>('/admin/events');
  },

  async createEvent(payload: Record<string, unknown>): Promise<CollegeEventDTO> {
    return apiRequest<CollegeEventDTO>('/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateEvent(id: string, payload: Record<string, unknown>): Promise<CollegeEventDTO> {
    return apiRequest<CollegeEventDTO>(`/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async approveEvent(id: string, reason?: string): Promise<CollegeEventDTO> {
    return apiRequest<CollegeEventDTO>(`/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async publishEvent(id: string, reason?: string): Promise<CollegeEventDTO> {
    return apiRequest<CollegeEventDTO>(`/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async pauseEvent(id: string, reason?: string): Promise<CollegeEventDTO> {
    return apiRequest<CollegeEventDTO>(`/${encodeURIComponent(id)}/pause`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async resumeEvent(id: string, reason?: string): Promise<CollegeEventDTO> {
    return apiRequest<CollegeEventDTO>(`/${encodeURIComponent(id)}/resume`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async cancelEvent(id: string, reason?: string): Promise<CollegeEventDTO> {
    return apiRequest<CollegeEventDTO>(`/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason }),
    });
  },

  async listThemes(): Promise<EventThemeDTO[]> {
    return apiRequest<EventThemeDTO[]>('/themes');
  },

  async upsertTheme(payload: Record<string, unknown>): Promise<EventThemeDTO> {
    return apiRequest<EventThemeDTO>('/themes', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async listGreetings(): Promise<WelcomeMessageRecordDTO[]> {
    return apiRequest<WelcomeMessageRecordDTO[]>('/greetings');
  },

  async saveGreeting(payload: Record<string, unknown>): Promise<WelcomeMessageRecordDTO> {
    return apiRequest<WelcomeMessageRecordDTO>('/greetings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteGreeting(id: string): Promise<{ deleted: boolean }> {
    return apiRequest<{ deleted: boolean }>(`/greetings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listMotivations(): Promise<MotivationMessageDTO[]> {
    return apiRequest<MotivationMessageDTO[]>('/motivation');
  },

  async saveMotivation(payload: Record<string, unknown>): Promise<MotivationMessageDTO> {
    return apiRequest<MotivationMessageDTO>('/motivation', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteMotivation(id: string): Promise<{ deleted: boolean }> {
    return apiRequest<{ deleted: boolean }>(`/motivation/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listAuditLogs(): Promise<EventAuditLogDTO[]> {
    return apiRequest<EventAuditLogDTO[]>('/admin/audit');
  },

  async listPublications(): Promise<EventPublicationDTO[]> {
    return apiRequest<EventPublicationDTO[]>('/admin/publications');
  },
};
