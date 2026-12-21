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

const { default: SeasonalBannerBar } = await import('../src/website/components/SeasonalBannerBar.tsx');
const { default: GraduationCountdownCard } = await import('../src/website/components/GraduationCountdownCard.tsx');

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
});
