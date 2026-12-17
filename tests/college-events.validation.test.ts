import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isDateKey,
  isSafeAssetOrHttpUrl,
  isValidHexColor,
  validateCreateAsset,
  validateCreateEvent,
  validateUpdateEvent,
  validateUpsertMotivation,
  validateUpsertTheme,
  validateUpsertWelcome,
} from '../server/modules/college-events/events.api.validation.ts';

test('validateCreateEvent accepts complete valid event payloads and rejects malformed dates or slugs', () => {
  const ok = validateCreateEvent({
    title: 'HIGHTECH Cultural Heritage Day',
    slug: 'hitech-cultural-heritage-day',
    description: 'Celebrating Kenyan culture and innovation.',
    category: 'CULTURAL',
    dateRule: 'FIXED',
    startDate: '2026-06-18',
    endDate: '2026-06-18',
    annual: true,
    priority: 75,
    status: 'DRAFT',
    audiences: ['ALL'],
    showOnWebsite: true,
    showOnStudentPortal: true,
    showOnStaffPortal: true,
    showOnMobile: true,
    showWelcome: true,
    showLoadingScreen: false,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.errors.length, 0);

  const bad = validateCreateEvent({
    title: 'Hi',
    slug: 'INVALID SLUG!',
    category: 'UNKNOWN',
    dateRule: 'FIXED',
    startDate: '2026-06-20',
    endDate: '2026-06-18',
    priority: 150,
    status: 'DRAFT',
    audiences: [],
    annual: true,
    showOnWebsite: true,
    showOnStudentPortal: true,
    showOnStaffPortal: true,
    showOnMobile: true,
    showWelcome: true,
    showLoadingScreen: false,
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 4);
});

test('validateUpdateEvent rejects unknown fields and empty patches', () => {
  const empty = validateUpdateEvent({});
  assert.equal(empty.valid, false);

  const unknown = validateUpdateEvent({ title: 'Updated Event Title', injectedSql: 'DROP' });
  assert.equal(unknown.valid, false);

  const valid = validateUpdateEvent({ priority: 88, showLoadingScreen: true });
  assert.equal(valid.valid, true);
});

test('validateUpsertTheme enforces valid hex colours and blocks unsafe URLs', () => {
  assert.equal(isValidHexColor('#102D50'), true);
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('red'), false);
  assert.equal(isValidHexColor('rgb(0,0,0)'), false);

  assert.equal(isDateKey('2026-12-25'), true);
  assert.equal(isDateKey('2026-02-30'), false);

  assert.equal(isSafeAssetOrHttpUrl('/assets/christmas.png'), true);
  assert.equal(isSafeAssetOrHttpUrl('https://cdn.hitech.ac.ke/banner.webp'), true);
  assert.equal(isSafeAssetOrHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAssetOrHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeAssetOrHttpUrl('//evil.example.com/steal'), false);

  const badTheme = validateUpsertTheme({
    eventId: 'ce-christmas-festive',
    name: 'Festive Theme',
    themeType: 'CHRISTMAS',
    primaryColor: '#991b1b',
    secondaryColor: '#14532d',
    accentColor: '#eab308',
    animation: 'SNOW',
    animationEnabled: true,
    snowEnabled: true,
    musicEnabled: false,
    bannerAsset: 'javascript:alert(1)',
  });
  assert.equal(badTheme.valid, false);

  const goodTheme = validateUpsertTheme({
    eventId: 'ce-christmas-festive',
    name: 'Festive Theme',
    themeType: 'CHRISTMAS',
    primaryColor: '#991b1b',
    secondaryColor: '#14532d',
    accentColor: '#eab308',
    logoOverlay: 'SANTA_HAT',
    animation: 'SNOW',
    animationEnabled: true,
    snowEnabled: true,
    musicEnabled: false,
    bannerAsset: '/assets/christmas-banner.jpg',
  });
  assert.equal(goodTheme.valid, true);
});

test('validateUpsertWelcome, validateUpsertMotivation, and validateCreateAsset validate inputs', () => {
  const welcomeOk = validateUpsertWelcome({
    title: 'Karibu Semester Two',
    message: 'Welcome back to HIGHTECH COLLEGE! Let us build practical skills together.',
    language: 'en',
    audienceRoles: ['STUDENT'],
    priority: 70,
  });
  assert.equal(welcomeOk.valid, true);

  const motivationBad = validateUpsertMotivation({
    title: 'Daily Focus',
    message: 'Consistent effort builds lasting mastery.',
    category: 'ACADEMIC',
    sourceUrl: 'javascript:void(0)',
    displayWeight: 10,
  });
  assert.equal(motivationBad.valid, false);

  const assetBad = validateCreateAsset({
    name: 'Snowflake Emblem',
    assetType: 'BADGE',
    storageKey: '//evil.site/x.png',
    mimeType: 'image/png',
    fileSize: 2048,
  });
  assert.equal(assetBad.valid, false);
});
