import { useEffect } from 'react';

export interface PageSeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
}

const DEFAULT_META = {
  title: 'HIGHTECH INTERNATIONAL COLLEGE – Accredited TVET, Computing & Business Education',
  description:
    'Explore TVETA-registered diplomas and certificates in Computing, AI, Engineering, and Business at HIGHTECH INTERNATIONAL COLLEGE. Apply online and access the Smart Student Portal.',
};

const PAGE_SEO_MAP: Record<string, { title: string; description: string; path: string }> = {
  home: {
    title: DEFAULT_META.title,
    description: DEFAULT_META.description,
    path: '/',
  },
  about: {
    title: 'About Us | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Learn about HIGHTECH INTERNATIONAL COLLEGE history, TVETA accreditation, mission, leadership, and modern campus facilities in Nairobi, Kenya.',
    path: '/about',
  },
  academics: {
    title: 'Academic Programmes & Courses | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Browse accredited diplomas, certificates, and short courses in Computing, Artificial Intelligence, Engineering, Business, and Applied Sciences.',
    path: '/academics',
  },
  'course-details': {
    title: 'Course Details | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Review entry requirements, duration, study modes, and career pathways for accredited programmes at HIGHTECH INTERNATIONAL COLLEGE.',
    path: '/academics',
  },
  admissions: {
    title: 'Admissions & Entry Requirements | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Step-by-step admissions guidance, intake schedules, entry criteria, and digital onboarding for new HIGHTECH INTERNATIONAL COLLEGE students.',
    path: '/admissions',
  },
  apply: {
    title: 'Apply Online | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Submit your online application to HIGHTECH INTERNATIONAL COLLEGE for upcoming academic intakes across Computing, Engineering, and Business programmes.',
    path: '/apply',
  },
  refer: {
    title: 'Refer & Grow – Student Ambassador Programme | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Invite a friend to HIGHTECH INTERNATIONAL COLLEGE, share your personal referral link and QR code, explore accredited courses, and track verified enrolments.',
    path: '/refer',
  },
  enquire: {
    title: 'Course Enquiry | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Request course details, intake dates, and admissions guidance from the HIGHTECH INTERNATIONAL COLLEGE recruitment desk.',
    path: '/enquire',
  },
  departments: {
    title: 'Academic Departments | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Explore academic departments, laboratories, Heads of Department, and accredited training faculties at HIGHTECH INTERNATIONAL COLLEGE.',
    path: '/departments',
  },
  'department-details': {
    title: 'Department Profile | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Discover faculty members, facilities, and accredited programmes within this HIGHTECH INTERNATIONAL COLLEGE academic department.',
    path: '/departments',
  },
  'our-staff': {
    title: 'Our Staff & Faculty Directory | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Meet HIGHTECH INTERNATIONAL COLLEGE executive leadership, academic faculty, trainers, and student support staff.',
    path: '/our-staff',
  },
  'staff-details': {
    title: 'Staff Profile | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'View qualifications, academic department, and office information for a HIGHTECH INTERNATIONAL COLLEGE staff member.',
    path: '/our-staff',
  },
  events: {
    title: 'College Events & Activities | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Discover upcoming academic summits, workshops, open days, webinars, and student events at HIGHTECH INTERNATIONAL COLLEGE.',
    path: '/events',
  },
  'events-calendar': {
    title: 'Monthly Events Calendar | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Browse the official monthly calendar of HIGHTECH INTERNATIONAL COLLEGE workshops, exams, cultural days, and campus events.',
    path: '/events/calendar',
  },
  'events-verify-ticket': {
    title: 'Verify Event Ticket | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Verify official HIGHTECH INTERNATIONAL COLLEGE event registration passes and attendance certificates online.',
    path: '/events/verify-ticket',
  },
  graduation: {
    title: 'Graduation & Convocation | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Official graduation ceremony announcements, schedules, and convocation updates from HIGHTECH INTERNATIONAL COLLEGE.',
    path: '/graduation',
  },
  news: {
    title: 'News & Bulletins | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Read the latest announcements, academic bulletins, campus highlights, and student achievements from HIGHTECH INTERNATIONAL COLLEGE.',
    path: '/news',
  },
  resources: {
    title: 'Academic Resources & Circulars | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Access official college calendars, policy documents, academic circulars, and student resource downloads.',
    path: '/resources',
  },
  'campus-life': {
    title: 'Campus & Student Life | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Experience vibrant student clubs, welfare support, hostels, innovation labs, and modern digital campus life.',
    path: '/campus-life',
  },
  campus: {
    title: 'Our Campus & Facilities | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Tour HIGHTECH INTERNATIONAL COLLEGE computing labs, digital library, engineering workshops, and connected learning centres.',
    path: '/campus',
  },
  'student-life': {
    title: 'Student Life & Support | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Explore student clubs, mentorship, hostels, welfare desks, and campus activities at HIGHTECH INTERNATIONAL COLLEGE.',
    path: '/student-life',
  },
  fees: {
    title: 'Fees Structure & Payments | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'View transparent tuition schedules, flexible instalment plans, and approved digital payment channels.',
    path: '/fees',
  },
  verify: {
    title: 'Verify Certificate | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Confirm the authenticity of official HIGHTECH INTERNATIONAL COLLEGE certificates, diplomas, and academic credentials.',
    path: '/verify',
  },
  contact: {
    title: 'Contact Us | HIGHTECH INTERNATIONAL COLLEGE',
    description:
      'Get in touch with HIGHTECH INTERNATIONAL COLLEGE admissions, registrar, and campus support teams in Nairobi, Kenya.',
    path: '/contact',
  },
  'privacy-policy': {
    title: 'Privacy Policy | HIGHTECH INTERNATIONAL COLLEGE',
    description: 'How HIGHTECH INTERNATIONAL COLLEGE collects, safeguards, and processes personal information.',
    path: '/privacy-policy',
  },
  'cookie-policy': {
    title: 'Cookie Policy | HIGHTECH INTERNATIONAL COLLEGE',
    description: 'Learn how HIGHTECH INTERNATIONAL COLLEGE uses essential and preference browser storage.',
    path: '/cookie-policy',
  },
  terms: {
    title: 'Terms of Use | HIGHTECH INTERNATIONAL COLLEGE',
    description: 'Terms and conditions governing use of HIGHTECH INTERNATIONAL COLLEGE digital platforms.',
    path: '/terms',
  },
  accessibility: {
    title: 'Accessibility Statement | HIGHTECH INTERNATIONAL COLLEGE',
    description: 'Our commitment to accessible, inclusive digital education services for every visitor.',
    path: '/accessibility',
  },
  sitemap: {
    title: 'Sitemap | HIGHTECH INTERNATIONAL COLLEGE',
    description: 'Navigate all public pages, academic departments, and portals at HIGHTECH INTERNATIONAL COLLEGE.',
    path: '/sitemap',
  },
  'not-found': {
    title: 'Page Not Found | HIGHTECH INTERNATIONAL COLLEGE',
    description: 'The requested HIGHTECH INTERNATIONAL COLLEGE page could not be found.',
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
      title: `${contextTitle} | HIGHTECH INTERNATIONAL COLLEGE`,
      description: `Apply and review entry requirements, study modes, and career outcomes for ${contextTitle} at HIGHTECH INTERNATIONAL COLLEGE.`,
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
      title: `${label} | HIGHTECH INTERNATIONAL COLLEGE`,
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
