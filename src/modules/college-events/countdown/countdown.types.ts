export type CountdownCategory =
  | 'GRADUATION'
  | 'ADMISSION'
  | 'EXAMINATION'
  | 'REGISTRATION'
  | 'COLLEGE_EVENT'
  | 'NATIONAL_EVENT'
  | 'CHRISTMAS'
  | 'NEW_YEAR'
  | 'CUSTOM';

export type CountdownLifecycleStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED';

export interface CollegeCountdown {
  id: string;
  eventId?: string;
  slug?: string;
  title: string;
  description?: string | null;
  category: CountdownCategory;
  targetDate: string;
  endDate?: string | null;
  timezone: string;
  location?: string | null;
  isPublished: boolean;
  isFeatured?: boolean;
  showOnWebsite: boolean;
  showOnPortal: boolean;
  showOnMobile: boolean;
  showOnDashboard: boolean;
  priority: number;
  imageUrl?: string | null;
  registrationUrl?: string | null;
  accentColor?: string;
  daysRemaining?: number;
  isOngoing?: boolean;
  source?: 'COUNTDOWN' | 'CELEBRATION' | 'GRADUATION';
  createdAt: string;
  updatedAt?: string;
}

export interface CountdownRemaining {
  completed: boolean;
  totalMilliseconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export const DEFAULT_COLLEGE_TIMEZONE = 'Africa/Nairobi';
export const DEFAULT_LIVE_WINDOW_MS = 6 * 60 * 60 * 1000;

export const COUNTDOWN_CATEGORY_LABELS: Record<CountdownCategory, string> = {
  GRADUATION: 'Graduation',
  ADMISSION: 'Admissions',
  EXAMINATION: 'Examinations',
  REGISTRATION: 'Registration',
  COLLEGE_EVENT: 'College Event',
  NATIONAL_EVENT: 'National Event',
  CHRISTMAS: 'Christmas',
  NEW_YEAR: 'New Year',
  CUSTOM: 'Campus Event',
};

export const VALID_COUNTDOWN_CATEGORIES: readonly CountdownCategory[] = [
  'GRADUATION',
  'ADMISSION',
  'EXAMINATION',
  'REGISTRATION',
  'COLLEGE_EVENT',
  'NATIONAL_EVENT',
  'CHRISTMAS',
  'NEW_YEAR',
  'CUSTOM',
];
