import { useEffect } from 'react';

export interface PageSeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
}

const DEFAULT_META = {
  title: 'HI-TECH College – Accredited TVET, Computing & Business Education',
  description:
    'Explore TVETA-registered diplomas and certificates in Computing, AI, Engineering, and Business at HI-TECH College. Apply online and access the Smart Student Portal.',
};

const PAGE_SEO_MAP: Record<string, { title: string; description: string; path: string }> = {
  home: {
    title: DEFAULT_META.title,
    description: DEFAULT_META.description,
    path: '/',
  },
  about: {
    title: 'About Us | HI-TECH College',
    description:
      'Learn about HI-TECH College history, TVETA accreditation, mission, leadership, and modern campus facilities in Nairobi, Kenya.',
    path: '/about',
  },
  academics: {
    title: 'Academic Programmes & Courses | HI-TECH College',
    description:
      'Browse accredited diplomas, certificates, and short courses in Computing, Artificial Intelligence, Engineering, Business, and Applied Sciences.',
    path: '/academics',
  },
  'course-details': {
    title: 'Course Details | HI-TECH College',
    description:
      'Review entry requirements, duration, study modes, and career pathways for accredited programmes at HI-TECH College.',
    path: '/academics',
  },
  admissions: {
    title: 'Admissions & Entry Requirements | HI-TECH College',
    description:
      'Step-by-step admissions guidance, intake schedules, entry criteria, and digital onboarding for new HI-TECH College students.',
    path: '/admissions',
  },
  apply: {
    title: 'Apply Online | HI-TECH College',
    description:
      'Submit your online application to HI-TECH College for upcoming academic intakes across Computing, Engineering, and Business programmes.',
    path: '/apply',
  },
  refer: {
    title: 'Refer & Grow – Student Ambassador Programme | HI-TECH College',
    description:
      'Invite a friend to HI-TECH College, share your personal referral link and QR code, explore accredited courses, and track verified enrolments.',
    path: '/refer',
  },
  enquire: {
    title: 'Course Enquiry | HI-TECH College',
    description:
      'Request course details, intake dates, and admissions guidance from the HI-TECH College recruitment desk.',
    path: '/enquire',
  },
  departments: {
    title: 'Academic Departments | HI-TECH College',
    description:
      'Explore academic departments, laboratories, Heads of Department, and accredited training faculties at HI-TECH College.',
    path: '/departments',
  },
  'department-details': {
    title: 'Department Profile | HI-TECH College',
    description:
      'Discover faculty members, facilities, and accredited programmes within this HI-TECH College academic department.',
    path: '/departments',
  },
  'our-staff': {
    title: 'Our Staff & Faculty Directory | HI-TECH College',
    description:
      'Meet HI-TECH College executive leadership, academic faculty, trainers, and student support staff.',
    path: '/our-staff',
  },
  'staff-details': {
    title: 'Staff Profile | HI-TECH College',
    description:
      'View qualifications, academic department, and office information for a HI-TECH College staff member.',
    path: '/our-staff',
  },
  events: {
    title: 'College Events & Activities | HI-TECH College',
    description:
      'Discover upcoming academic summits, workshops, open days, webinars, and student events at HI-TECH College.',
    path: '/events',
  },
  'events-calendar': {
    title: 'Monthly Events Calendar | HI-TECH College',
    description:
      'Browse the official monthly calendar of HI-TECH College workshops, exams, cultural days, and campus events.',
    path: '/events/calendar',
  },
  'events-verify-ticket': {
    title: 'Verify Event Ticket | HI-TECH College',
    description:
      'Verify official HI-TECH College event registration passes and attendance certificates online.',
    path: '/events/verify-ticket',
  },
  graduation: {
    title: 'Graduation & Convocation | HI-TECH College',
    description:
      'Official graduation ceremony announcements, schedules, and convocation updates from HI-TECH College.',
    path: '/graduation',
  },
  news: {
    title: 'News & Bulletins | HI-TECH College',
    description:
      'Read the latest announcements, academic bulletins, campus highlights, and student achievements from HI-TECH College.',
    path: '/news',
  },
  resources: {
    title: 'Academic Resources & Circulars | HI-TECH College',
    description:
      'Access official college calendars, policy documents, academic circulars, and student resource downloads.',
    path: '/resources',
  },
  'campus-life': {
    title: 'Campus & Student Life | HI-TECH College',
    description:
      'Experience vibrant student clubs, welfare support, hostels, innovation labs, and modern digital campus life.',
    path: '/campus-life',
  },
  campus: {
    title: 'Our Campus & Facilities | HI-TECH College',
    description:
      'Tour HI-TECH College computing labs, digital library, engineering workshops, and connected learning centres.',
    path: '/campus',
  },
  'student-life': {
    title: 'Student Life & Support | HI-TECH College',
    description:
      'Explore student clubs, mentorship, hostels, welfare desks, and campus activities at HI-TECH College.',
    path: '/student-life',
  },
  fees: {
    title: 'Fees Structure & Payments | HI-TECH College',
    description:
      'View transparent tuition schedules, flexible instalment plans, and approved digital payment channels.',
    path: '/fees',
  },
  verify: {
    title: 'Verify Certificate | HI-TECH College',
    description:
      'Confirm the authenticity of official HI-TECH College certificates, diplomas, and academic credentials.',
    path: '/verify',
  },
  contact: {
    title: 'Contact Us | HI-TECH College',
    description:
      'Get in touch with HI-TECH College admissions, registrar, and campus support teams in Nairobi, Kenya.',
    path: '/contact',
  },
  'privacy-policy': {
    title: 'Privacy Policy | HI-TECH College',
    description: 'How HI-TECH College collects, safeguards, and processes personal information.',
    path: '/privacy-policy',
  },
  'cookie-policy': {
    title: 'Cookie Policy | HI-TECH College',
    description: 'Learn how HI-TECH College uses essential and preference browser storage.',
    path: '/cookie-policy',
  },
  terms: {
    title: 'Terms of Use | HI-TECH College',
    description: 'Terms and conditions governing use of HI-TECH College digital platforms.',
    path: '/terms',
  },
  accessibility: {
    title: 'Accessibility Statement | HI-TECH College',
    description: 'Our commitment to accessible, inclusive digital education services for every visitor.',
    path: '/accessibility',
  },
  sitemap: {
    title: 'Sitemap | HI-TECH College',
    description: 'Navigate all public pages, academic departments, and portals at HI-TECH College.',
    path: '/sitemap',
  },
  'not-found': {
    title: 'Page Not Found | HI-TECH College',
    description: 'The requested HI-TECH College page could not be found.',
    path: '/',
  },
};

function formatSlugLabel(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 6)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function getPageSeoMeta(
  page: string,
  contextTitle?: string,
  slug?: string
): PageSeoMeta {
  const entry = PAGE_SEO_MAP[page] ?? {
    title: DEFAULT_META.title,
    description: DEFAULT_META.description,
    path: page === 'home' ? '/' : `/${page}`,
  };

  if (page === 'course-details' && contextTitle) {
    return {
      title: `${contextTitle} | HI-TECH College`,
      description: `Apply and review entry requirements, study modes, and career outcomes for ${contextTitle} at HI-TECH College.`,
      canonicalPath: '/academics',
    };
  }

  if (slug && (page === 'department-details' || page === 'staff-details' || page === 'event-details')) {
    const label = contextTitle || formatSlugLabel(slug);
    const prefix =
      page === 'department-details'
        ? '/departments/'
        : page === 'staff-details'
        ? '/our-staff/'
        : '/events/';
    return {
      title: `${label} | HI-TECH College`,
      description: entry.description,
      canonicalPath: `${prefix}${encodeURIComponent(slug)}`,
    };
  }

  return {
    title: entry.title,
    description: entry.description,
    canonicalPath: entry.path,
  };
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string) {
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

export function usePageSeo(page: string, contextTitle?: string, slug?: string) {
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const meta = getPageSeoMeta(page, contextTitle, slug);
    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('property', 'og:title', meta.title);
    upsertMetaTag('property', 'og:description', meta.description);
    upsertMetaTag('name', 'twitter:title', meta.title);
    upsertMetaTag('name', 'twitter:description', meta.description);
    upsertCanonical(`${window.location.origin}${meta.canonicalPath}`);
  }, [page, contextTitle, slug]);
}
