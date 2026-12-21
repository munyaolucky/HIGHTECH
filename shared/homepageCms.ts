export type HomepageThemeKey =
  | 'default'
  | 'intake'
  | 'graduation'
  | 'christmas'
  | 'easter'
  | 'national';

export type HomepageContentStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED'
  | 'ARCHIVED';

export type HomepageImageKey =
  | 'computing-lab'
  | 'innovation-campus'
  | 'campus-banner'
  | 'digital-library'
  | 'business-finance'
  | 'engineering-lab';

export const ALLOWED_HOMEPAGE_IMAGE_KEYS: HomepageImageKey[] = [
  'computing-lab',
  'innovation-campus',
  'campus-banner',
  'digital-library',
  'business-finance',
  'engineering-lab',
];

export const ALLOWED_HOMEPAGE_ROUTES = [
  'home',
  'about',
  'academics',
  'admissions',
  'apply',
  'campus-life',
  'events',
  'events-calendar',
  'graduation',
  'news',
  'resources',
  'contact',
  'verify',
  'departments',
  'our-staff',
  'portal',
] as const;

export type HomepageCtaTarget = (typeof ALLOWED_HOMEPAGE_ROUTES)[number];

export interface HomepageHeroSlide {
  id: string;
  imageKey: HomepageImageKey;
  imageUrl?: string;
  alt: string;
  tag: string;
  title: string;
  caption: string;
  active: boolean;
}

export interface HomepageHeroConfig {
  kicker: string;
  headlineLine1: string;
  headlineHighlight: string;
  subheading: string;
  primaryCtaLabel: string;
  primaryCtaTarget: HomepageCtaTarget;
  secondaryCtaLabel: string;
  secondaryCtaTarget: HomepageCtaTarget;
  trustPoints: string[];
  slides: HomepageHeroSlide[];
}

export interface HomepageIntakeBanner {
  enabled: boolean;
  label: string;
  message: string;
  intakeCode: string;
  deadlineDate: string; // YYYY-MM-DD or ''
  ctaLabel: string;
  ctaTarget: HomepageCtaTarget;
  startDate: string; // YYYY-MM-DD or ''
  endDate: string; // YYYY-MM-DD or ''
}

export interface HomepageSeasonalBanner {
  id: string;
  enabled: boolean;
  title: string;
  message: string;
  theme: HomepageThemeKey;
  startDate: string; // YYYY-MM-DD or ''
  endDate: string; // YYYY-MM-DD or ''
  ctaLabel: string;
  ctaTarget: HomepageCtaTarget;
  status?: HomepageContentStatus;
  displayOrder?: number;
  updatedAt?: string;
  updatedByName?: string;
}

export interface HomepageGraduationConfig {
  enabled: boolean;
  title: string;
  ceremonyDate: string; // ISO datetime string or YYYY-MM-DDTHH:mm
  venue: string;
  subtitle: string;
  ctaLabel: string;
  ctaTarget: HomepageCtaTarget;
}

export interface HomepageTestimonial {
  id: string;
  name: string;
  roleOrProgramme: string;
  cohort: string;
  quote: string;
  approved: boolean;
  displayOrder: number;
  createdAt: string;
}

export interface HomepageGreetingConfig {
  autoHolidayEnabled: boolean;
  overrideEnabled: boolean;
  overrideTitle: string;
  overrideMessage: string;
}

export interface HomepageEventHighlightsConfig {
  enabled: boolean;
  featuredEventIds: string[];
  maxEvents: number;
  sectionTitle: string;
  sectionSubtitle: string;
}

export interface HomepageStatsConfig {
  showLiveCounts: boolean;
  fallbackStudentsLabel: string;
  fallbackProgrammesLabel: string;
  fallbackCampusesLabel: string;
  fallbackDepartmentsLabel: string;
}

export interface HomepageLiveStats {
  studentsEnrolled: number;
  academicProgrammes: number;
  activeCampuses: number;
  departmentsCount: number;
}

export interface HomepageCmsConfig {
  hero: HomepageHeroConfig;
  intakeBanner: HomepageIntakeBanner;
  seasonalBanners: HomepageSeasonalBanner[];
  greeting: HomepageGreetingConfig;
  eventHighlights: HomepageEventHighlightsConfig;
  graduation: HomepageGraduationConfig;
  testimonials: HomepageTestimonial[];
  stats: HomepageStatsConfig;
  updatedAt: string;
  updatedByName: string;
}

export interface PublicHomepagePayload {
  hero: HomepageHeroConfig;
  activeIntakeBanner: HomepageIntakeBanner | null;
  activeSeasonalBanners: HomepageSeasonalBanner[];
  greeting: HomepageGreetingConfig;
  eventHighlights: HomepageEventHighlightsConfig;
  graduation: HomepageGraduationConfig | null;
  approvedTestimonials: HomepageTestimonial[];
  stats: HomepageStatsConfig;
  liveStats: HomepageLiveStats;
  updatedAt: string;
}

export function sanitizeHomepageUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    // Allow same-origin relative paths, disallow protocol-relative //evil.com
    return trimmed.startsWith('//') ? '' : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isValidIsoDateOnly(value?: string | null): boolean {
  if (!value) return true;
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

export function isWithinSchedule(
  enabled: boolean,
  startDate?: string | null,
  endDate?: string | null,
  now: Date = new Date()
): boolean {
  if (!enabled) return false;
  const todayKey = now.toISOString().slice(0, 10);
  const start = (startDate ?? '').trim();
  const end = (endDate ?? '').trim();
  if (start && isValidIsoDateOnly(start) && todayKey < start) return false;
  if (end && isValidIsoDateOnly(end) && todayKey > end) return false;
  return true;
}

export function getScheduleStatus(
  enabled: boolean,
  startDate?: string | null,
  endDate?: string | null,
  now: Date = new Date()
): 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'DISABLED' {
  if (!enabled) return 'DISABLED';
  const todayKey = now.toISOString().slice(0, 10);
  const start = (startDate ?? '').trim();
  const end = (endDate ?? '').trim();
  if (start && isValidIsoDateOnly(start) && todayKey < start) return 'SCHEDULED';
  if (end && isValidIsoDateOnly(end) && todayKey > end) return 'EXPIRED';
  return 'ACTIVE';
}

export function isBannerPubliclyVisible(
  banner: HomepageSeasonalBanner,
  now: Date = new Date()
): boolean {
  const status: HomepageContentStatus = banner.status ?? 'PUBLISHED';
  if (status !== 'PUBLISHED') return false;
  return isWithinSchedule(banner.enabled, banner.startDate, banner.endDate, now);
}

export function isAllowedHomepageRoute(value: unknown): value is HomepageCtaTarget {
  return (
    typeof value === 'string' &&
    (ALLOWED_HOMEPAGE_ROUTES as readonly string[]).includes(value)
  );
}

export function createDefaultHomepageCmsConfig(): HomepageCmsConfig {
  return {
    hero: {
      kicker: 'Government Registered & TVETA Accredited College',
      headlineLine1: 'Shape the Future of',
      headlineHighlight: 'Technology & Innovation',
      subheading:
        'Equip yourself with industry-validated diplomas and certificates in Computing, Artificial Intelligence, Business Management, and Engineering on a modern digital campus.',
      primaryCtaLabel: 'Apply for Intake',
      primaryCtaTarget: 'apply',
      secondaryCtaLabel: 'Student Portal Login',
      secondaryCtaTarget: 'portal',
      trustPoints: [
        'TVET CDACC & KNEC Certified',
        'Flexible Day & Evening Classes',
        'Instant Reg No & Portal Access',
      ],
      slides: [
        {
          id: 'slide-ai-lab',
          imageKey: 'computing-lab',
          alt: 'HI-TECH College students collaborating at dual-monitor workstations in the AI and Computer Science Laboratory',
          tag: 'AI & COMPUTING LAB',
          title: 'Modern Practical Computing Labs',
          caption: 'Hands-on software engineering, cloud, and AI model training',
          active: true,
        },
        {
          id: 'slide-innovation-hub',
          imageKey: 'innovation-campus',
          alt: 'Students walking across the landscaped courtyard outside the HI-TECH College Innovation Hub',
          tag: 'INNOVATION HUB',
          title: 'Modern Digital Campus',
          caption: 'Connected learning centres with high-speed Wi-Fi and smart portals',
          active: true,
        },
        {
          id: 'slide-digital-library',
          imageKey: 'digital-library',
          alt: 'HI-TECH College students studying with laptops inside the digital library and resource centre',
          tag: 'DIGITAL LIBRARY',
          title: '24/7 E-Resources & Study Commons',
          caption: 'Technical texts, past examination papers, and research journals',
          active: true,
        },
        {
          id: 'slide-main-campus',
          imageKey: 'campus-banner',
          alt: 'Panoramic architectural view of the HI-TECH College main academic complex',
          tag: 'MAIN CAMPUS',
          title: 'TVETA & KNEC Accredited Excellence',
          caption: 'Industry-aligned diplomas and certificates since 2012',
          active: true,
        },
      ],
    },
    intakeBanner: {
      enabled: false,
      label: 'Admissions Open',
      message: 'Applications are open for the upcoming academic intake. Submit your details online to begin review.',
      intakeCode: '',
      deadlineDate: '',
      ctaLabel: 'Apply Online',
      ctaTarget: 'apply',
      startDate: '',
      endDate: '',
    },
    seasonalBanners: [],
    greeting: {
      autoHolidayEnabled: true,
      overrideEnabled: false,
      overrideTitle: '',
      overrideMessage: '',
    },
    eventHighlights: {
      enabled: true,
      featuredEventIds: [],
      maxEvents: 3,
      sectionTitle: 'Upcoming Events & Activities',
      sectionSubtitle:
        'Keep up with academic activities, workshops, student events, celebrations and important college dates.',
    },
    graduation: {
      enabled: false,
      title: 'Annual Graduation Ceremony',
      ceremonyDate: '',
      venue: 'Nairobi Main Campus Auditorium',
      subtitle: 'Join graduands, faculty, families, and industry partners as we celebrate academic excellence.',
      ctaLabel: 'Graduation Details',
      ctaTarget: 'graduation',
    },
    testimonials: [],
    stats: {
      showLiveCounts: true,
      fallbackStudentsLabel: 'Active',
      fallbackProgrammesLabel: 'TVETA',
      fallbackCampusesLabel: 'Multi-Campus',
      fallbackDepartmentsLabel: 'Core',
    },
    updatedAt: new Date(0).toISOString(),
    updatedByName: 'System Default',
  };
}
