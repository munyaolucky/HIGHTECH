import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createDefaultHomepageCmsConfig,
  getScheduleStatus,
  isWithinSchedule,
  sanitizeHomepageUrl,
} from '../shared/homepageCms.ts';
import { homepageCmsService } from '../server/modules/website/homepageCms.service.ts';
import type { AuthenticatedSessionUser } from '../server/middleware/auth.ts';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return { url: 'data:text/javascript,' + encodeURIComponent(`export default "/mock-asset.jpg";`), shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

import {
  buildNewsletterCsv,
  escapeCsvCell,
} from '../server/modules/website/newsletterAdmin.service.ts';
import { getPageSeoMeta } from '../src/website/lib/usePageSeo.ts';

const { default: SeasonalBannerBar } = await import('../src/website/components/SeasonalBannerBar.tsx');
const { default: GraduationCountdownCard } = await import('../src/website/components/GraduationCountdownCard.tsx');
const {
  default: HomepageMoments,
  getGraduationCountdown,
  resolveHomepageGreeting,
  selectHighlightedEvents,
} = await import('../src/website/components/HomepageMoments.tsx');
const { default: PublicSearchModal } = await import('../src/website/components/PublicSearchModal.tsx');
const { OfflineIndicator } = await import('../src/components/OfflineIndicator.tsx');
const { PWAInstallButton } = await import('../src/components/PWAInstallButton.tsx');
const { default: HomepagePublicationPreview } = await import(
  '../src/modules/staff/website-cms/HomepagePublicationPreview.tsx'
);

const MOCK_ADMIN: AuthenticatedSessionUser = {
  id: 'admin-cms-test',
  employeeNumber: 'HCA/STAFF/2026/TST',
  fullName: 'CMS Test Admin',
  email: 'cms-test@hitech.ac.ke',
  phone: '+254700000000',
  officeLocation: 'Admin Block',
  bio: '',
  role: 'ADMIN',
  roleTitle: 'Administrator',
  departmentId: 'dept-1',
  department: 'Administration',
  campusId: 'cmp-1',
  campus: 'Nairobi Main Campus',
  allowedCampuses: ['cmp-1'],
  permissions: ['*'],
  documentPermissions: ['*'],
  registrationPermissions: ['*'],
  restrictedFrom: [],
};

test('sanitizeHomepageUrl permits safe URLs and rejects javascript/data/protocol-relative schemes', () => {
  assert.equal(sanitizeHomepageUrl('/images/campus.jpg'), '/images/campus.jpg');
  assert.equal(sanitizeHomepageUrl('https://hitech.ac.ke/banner.jpg'), 'https://hitech.ac.ke/banner.jpg');
  assert.equal(sanitizeHomepageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeHomepageUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeHomepageUrl('//evil.example.com/x.png'), '');
});

test('schedule evaluation accurately distinguishes ACTIVE, SCHEDULED, EXPIRED, and DISABLED', () => {
  const now = new Date('2026-12-21T12:00:00Z');
  assert.equal(getScheduleStatus(false, '2026-12-01', '2026-12-31', now), 'DISABLED');
  assert.equal(getScheduleStatus(true, '2026-12-01', '2026-12-31', now), 'ACTIVE');
  assert.equal(getScheduleStatus(true, '2026-12-25', '2026-12-31', now), 'SCHEDULED');
  assert.equal(getScheduleStatus(true, '2026-11-01', '2026-12-20', now), 'EXPIRED');
  assert.equal(isWithinSchedule(true, '2026-12-21', '2026-12-21', now), true);
  assert.equal(isWithinSchedule(true, '2026-12-22', '2026-12-25', now), false);
});

test('homepageCmsService filters public output to scheduled banners and approved testimonials only', () => {
  const defaults = createDefaultHomepageCmsConfig();
  homepageCmsService.updateConfig(MOCK_ADMIN, {
    ...defaults,
    intakeBanner: {
      ...defaults.intakeBanner,
      enabled: true,
      label: 'January Intake Open',
      startDate: '2026-12-01',
      endDate: '2027-01-31',
    },
    seasonalBanners: [
      {
        id: 'b-active',
        enabled: true,
        title: 'Happy Holidays',
        message: 'Season greetings from HI-TECH College.',
        theme: 'christmas',
        startDate: '2026-12-15',
        endDate: '2026-12-31',
        ctaLabel: 'Updates',
        ctaTarget: 'news',
      },
      {
        id: 'b-future',
        enabled: true,
        title: 'Easter Wishes',
        message: 'Scheduled for next year.',
        theme: 'easter',
        startDate: '2027-04-01',
        endDate: '2027-04-15',
        ctaLabel: '',
        ctaTarget: 'home',
      },
    ],
    graduation: {
      enabled: true,
      title: '14th Graduation Ceremony',
      ceremonyDate: '2027-03-20T09:00',
      venue: 'Main Auditorium',
      subtitle: 'Celebrating our graduands.',
      ctaLabel: 'Details',
      ctaTarget: 'graduation',
    },
  });

  const pending = homepageCmsService.addTestimonial(MOCK_ADMIN, {
    name: 'Pending Student',
    roleOrProgramme: 'Diploma in ICT',
    cohort: '2026',
    quote: 'Should not appear yet.',
    approved: false,
  });
  const approved = homepageCmsService.addTestimonial(MOCK_ADMIN, {
    name: 'Approved Graduate',
    roleOrProgramme: 'Certificate in Business',
    cohort: '2025',
    quote: 'Great practical learning.',
    approved: true,
  });

  const pub = homepageCmsService.getPublicPayload(
    { studentsEnrolled: 0, academicProgrammes: 5, activeCampuses: 3, departmentsCount: 4 },
    new Date('2026-12-21T12:00:00Z')
  );
  assert.equal(pub.activeIntakeBanner?.label, 'January Intake Open');
  assert.equal(pub.activeSeasonalBanners.length, 1);
  assert.equal(pub.activeSeasonalBanners[0].id, 'b-active');
  assert.equal(pub.graduation?.title, '14th Graduation Ceremony');
  assert.deepEqual(pub.approvedTestimonials.map((t) => t.id), [approved.id]);
  assert.equal(pub.liveStats.academicProgrammes, 5);

  homepageCmsService.deleteTestimonial(MOCK_ADMIN, pending.id);
  homepageCmsService.deleteTestimonial(MOCK_ADMIN, approved.id);
});

test('SeasonalBannerBar and GraduationCountdownCard render clean SSR markup without anti-patterns', () => {
  const bannerHtml = renderToStaticMarkup(
    React.createElement(SeasonalBannerBar, {
      intakeBanner: {
        enabled: true,
        label: 'Admissions Open',
        message: 'Apply online today.',
        intakeCode: 'JAN27',
        deadlineDate: '2027-01-15',
        ctaLabel: 'Apply Now',
        ctaTarget: 'apply',
        startDate: '',
        endDate: '',
      },
      seasonalBanners: [
        {
          id: 'b-1',
          enabled: true,
          title: 'Happy Holidays',
          message: 'Warm wishes to all students.',
          theme: 'christmas',
          startDate: '',
          endDate: '',
          ctaLabel: 'Read More',
          ctaTarget: 'news',
        },
      ],
      onNavigate: () => {},
      onOpenPortalModal: () => {},
    })
  );
  assert.ok(bannerHtml.includes('Admissions Open'));
  assert.ok(bannerHtml.includes('Happy Holidays'));
  assert.ok(!bannerHtml.includes('animate-pulse'));
  assert.ok(!/style="/i.test(bannerHtml));

  const countdownHtml = renderToStaticMarkup(
    React.createElement(GraduationCountdownCard, {
      graduation: {
        enabled: true,
        title: '14th Graduation Ceremony',
        ceremonyDate: '2027-06-15T09:00',
        venue: 'Nairobi Main Campus',
        subtitle: 'Join us in celebrating excellence.',
        ctaLabel: 'View Details',
        ctaTarget: 'graduation',
      },
      onNavigate: () => {},
    })
  );
  assert.ok(countdownHtml.includes('14th Graduation Ceremony'));
  assert.ok(countdownHtml.includes('Nairobi Main Campus'));
  assert.ok(!countdownHtml.includes('animate-pulse'));
  assert.ok(!/style="/i.test(countdownHtml));

  // Verify impossible date rejection (e.g., Feb 31) and valid local countdown math
  const now = new Date(2026, 11, 21, 12, 0, 0, 0);
  assert.equal(getGraduationCountdown('2027-02-31', now), null);
  const cd = getGraduationCountdown('2027-01-01', now);
  assert.ok(cd && cd.days >= 10 && cd.hours <= 23 && cd.minutes <= 59 && cd.seconds <= 59);

  // Verify HomepageMoments renders cleanly with graduationDate={null} (no invented countdown)
  const momentsNoGradHtml = renderToStaticMarkup(
    React.createElement(HomepageMoments, {
      graduationDate: null,
      onViewEvents: () => {},
      onOpenEvent: () => {},
    })
  );
  assert.ok(momentsNoGradHtml.includes('Upcoming Events'));
  assert.ok(!momentsNoGradHtml.includes('HI-TECH College Graduation'));
  assert.ok(!momentsNoGradHtml.includes('animate-pulse'));
  assert.ok(!/style="/i.test(momentsNoGradHtml));

  // Verify HomepageMoments displays graduation countdown when approved date is supplied
  const momentsWithGradHtml = renderToStaticMarkup(
    React.createElement(HomepageMoments, {
      graduationDate: '2027-12-15',
      graduationTitle: '14th Graduation Ceremony',
      onViewEvents: () => {},
      onOpenEvent: () => {},
    })
  );
  assert.ok(momentsWithGradHtml.includes('14th Graduation Ceremony'));
  assert.ok(momentsWithGradHtml.includes('Graduation date:'));
  assert.ok(!momentsWithGradHtml.includes('animate-pulse'));
  assert.ok(!/style="/i.test(momentsWithGradHtml));
});

test('greeting CMS override switch cleanly prioritizes override, hides when disabled, or falls back to auto holidays', () => {
  const jamhuri = new Date(2026, 11, 12, 10, 0, 0);
  const autoRes = resolveHomepageGreeting(jamhuri, {
    autoHolidayEnabled: true,
    overrideEnabled: false,
    overrideTitle: '',
    overrideMessage: '',
  });
  assert.equal(autoRes?.title, 'Happy Jamhuri Day!');

  const disabledRes = resolveHomepageGreeting(jamhuri, {
    autoHolidayEnabled: false,
    overrideEnabled: false,
    overrideTitle: '',
    overrideMessage: '',
  });
  assert.equal(disabledRes, null);

  const overrideRes = resolveHomepageGreeting(jamhuri, {
    autoHolidayEnabled: false,
    overrideEnabled: true,
    overrideTitle: 'Special Convocation Week',
    overrideMessage: 'Welcome guests and graduands to Nairobi Main Campus.',
  });
  assert.equal(overrideRes?.title, 'Special Convocation Week');
});

test('newsletter CSV export neutralizes spreadsheet formula injection and escapes quotes', () => {
  assert.equal(escapeCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
  assert.equal(escapeCsvCell('+12345'), `"'+12345"`);
  assert.equal(escapeCsvCell('@SUM(A1)'), `"'@SUM(A1)"`);
  assert.equal(escapeCsvCell('student@hitech.ac.ke'), '"student@hitech.ac.ke"');

  const csv = buildNewsletterCsv([
    {
      id: 'sub-1',
      email: 'alice@example.com',
      source: 'website-footer',
      status: 'ACTIVE',
      subscribedAt: '2026-12-21T10:00:00.000Z',
    },
  ]);
  assert.ok(csv.startsWith('"ID","Email","Source","Status","Subscribed At"\r\n'));
  assert.ok(csv.includes('"alice@example.com"'));
});

test('getPageSeoMeta returns tailored titles and canonical paths per page', () => {
  const home = getPageSeoMeta('home');
  assert.equal(home.canonicalPath, '/');
  assert.ok(home.title.includes('HIGHTECH INTERNATIONAL COLLEGE'));

  const course = getPageSeoMeta('course-details', 'Diploma in Artificial Intelligence');
  assert.equal(course.title, 'Diploma in Artificial Intelligence | HIGHTECH INTERNATIONAL COLLEGE');
  assert.ok(course.description.includes('Diploma in Artificial Intelligence'));

  const dept = getPageSeoMeta('department-details', undefined, 'school-of-computing');
  assert.equal(dept.canonicalPath, '/departments/school-of-computing');
  assert.ok(dept.title.includes('School Of Computing'));
});

test('PublicSearchModal, OfflineIndicator, and PWAInstallButton render cleanly with no anti-patterns', () => {
  const searchHtml = renderToStaticMarkup(
    React.createElement(PublicSearchModal, {
      isOpen: true,
      onClose: () => {},
      courses: [],
      onSelectCourse: () => {},
      onNavigate: () => {},
    })
  );
  assert.ok(searchHtml.includes('Search programmes, events, departments, staff...'));
  assert.ok(!searchHtml.includes('animate-pulse'));
  assert.ok(!searchHtml.includes('border-l-4'));
  assert.ok(!/style="/i.test(searchHtml));

  const offlineHtml = renderToStaticMarkup(React.createElement(OfflineIndicator));
  assert.ok(!offlineHtml.includes('animate-pulse'));

  const pwaHtml = renderToStaticMarkup(React.createElement(PWAInstallButton));
  assert.ok(!pwaHtml.includes('animate-pulse'));
});

test('homepage banner workflow hides DRAFT/PENDING/ARCHIVED banners and exposes only PUBLISHED banners', () => {
  const draft = homepageCmsService.saveBanner(MOCK_ADMIN, {
    title: 'Workflow Test Banner',
    message: 'Verifying publication gating.',
    theme: 'national',
    ctaLabel: 'Learn more',
    ctaTarget: 'news',
    startDate: '',
    endDate: '',
  });
  assert.equal(draft.status, 'DRAFT');
  assert.ok(
    !homepageCmsService
      .getPublicPayload()
      .activeSeasonalBanners.some((b) => b.id === draft.id)
  );

  const pending = homepageCmsService.transitionBanner(MOCK_ADMIN, draft.id, 'submit');
  assert.equal(pending.status, 'PENDING_APPROVAL');
  assert.ok(
    !homepageCmsService
      .getPublicPayload()
      .activeSeasonalBanners.some((b) => b.id === draft.id)
  );

  const published = homepageCmsService.transitionBanner(MOCK_ADMIN, draft.id, 'approve');
  assert.equal(published.status, 'PUBLISHED');
  assert.ok(
    homepageCmsService
      .getPublicPayload()
      .activeSeasonalBanners.some((b) => b.id === draft.id)
  );

  const archived = homepageCmsService.transitionBanner(MOCK_ADMIN, draft.id, 'archive');
  assert.equal(archived.status, 'ARCHIVED');
  assert.ok(
    !homepageCmsService
      .getPublicPayload()
      .activeSeasonalBanners.some((b) => b.id === draft.id)
  );

  assert.throws(() => {
    homepageCmsService.transitionBanner(MOCK_ADMIN, draft.id, 'publish');
  });

  // Clean up test banner from config
  const current = homepageCmsService.getAdminConfig();
  homepageCmsService.updateConfig(MOCK_ADMIN, {
    seasonalBanners: current.seasonalBanners.filter((b) => b.id !== draft.id),
  });
});

test('selectHighlightedEvents pins configured events in order and caps at maxEvents', () => {
  const mkEvent = (id: string, date: string, status: 'PUBLISHED' | 'CANCELLED' = 'PUBLISHED') => ({
    id,
    slug: id,
    title: `Event ${id}`,
    shortDescription: 'Summary',
    category: 'Workshop',
    eventDate: date,
    startTime: '09:00',
    endTime: '12:00',
    venue: 'Main Hall',
    campus: 'Nairobi',
    mode: 'PHYSICAL' as const,
    status,
    isPaid: false,
    feeAmount: 0,
    feeCurrency: 'KES',
    isRegistrationOpen: true,
    isPast: false,
    seatsRemaining: 50,
    maxAttendees: 100,
    registeredCount: 50,
    bannerImageUrl: null,
  });

  const events = [
    mkEvent('soon', '2027-01-10'),
    mkEvent('later', '2027-03-01'),
    mkEvent('pinned-last', '2027-05-01'),
    mkEvent('cancelled', '2027-01-05', 'CANCELLED'),
  ];

  const picked = selectHighlightedEvents(events as never[], {
    enabled: true,
    featuredEventIds: ['pinned-last', 'cancelled'],
    maxEvents: 2,
    sectionTitle: 'Highlights',
    sectionSubtitle: 'Subtitle',
  });

  assert.deepEqual(
    picked.map((e) => e.id),
    ['pinned-last', 'soon']
  );
});

test('HomepagePublicationPreview renders workflow counts and hides draft banners in Live Published view', () => {
  const defaults = createDefaultHomepageCmsConfig();
  const html = renderToStaticMarkup(
    React.createElement(HomepagePublicationPreview, {
      config: {
        ...defaults,
        seasonalBanners: [
          {
            id: 'draft-1',
            enabled: true,
            title: 'SECRET DRAFT BANNER',
            message: 'Should not appear in Live Published mode.',
            theme: 'default',
            startDate: '',
            endDate: '',
            ctaLabel: '',
            ctaTarget: 'news',
            status: 'DRAFT',
          },
          {
            id: 'pub-1',
            enabled: true,
            title: 'VISIBLE PUBLISHED BANNER',
            message: 'Should appear in Live Published mode.',
            theme: 'national',
            startDate: '',
            endDate: '',
            ctaLabel: 'Read',
            ctaTarget: 'news',
            status: 'PUBLISHED',
          },
        ],
      },
      availableEvents: [],
    })
  );

  assert.ok(html.includes('Publication Workflow Preview'));
  assert.ok(html.includes('VISIBLE PUBLISHED BANNER'));
  assert.ok(!html.includes('SECRET DRAFT BANNER'));
  assert.ok(!html.includes('animate-pulse'));
  assert.ok(!html.includes('border-l-4'));
  assert.ok(!/style="/i.test(html));
});
