import assert from 'node:assert/strict';
import http from 'node:http';
import { registerHooks } from 'node:module';
import test, { after, before } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { eq } from 'drizzle-orm';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return {
        url: 'data:text/javascript,' + encodeURIComponent(`export default "/mock-asset.jpg";`),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const {
  celebrationAuditLogs,
  celebrationPublications,
  collegeCelebrations,
} = await import('../src/db/schema.ts');
const { SESSION_COOKIE_NAME, createSessionToken } = await import('../server/middleware/auth.ts');
const { collegeEventsRouter } = await import(
  '../server/modules/college-events/events.api.routes.ts'
);
const { eventApiErrorHandler } = await import(
  '../server/modules/college-events/events.api.errors.ts'
);

const {
  CollegeEventProvider,
  FestiveLogo,
  EventBanner,
  CelebrationEffects,
  EventLoadingScreen,
  WelcomeWindow,
  DailyMotivation,
  EventCountdown,
  EventNotification,
  EventManagementPage,
  EventCalendarPage,
  EventThemesPage,
  GreetingsManagementPage,
  MotivationManagementPage,
} = await import('../src/modules/college-events/index.ts');

let server: http.Server;
let baseUrl = '';
const createdEventIds: string[] = [];

function staffCookie(userId: string, role: 'ADMIN' | 'LECTURER'): string {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

function assertCleanMarkup(label: string, html: string): void {
  assert.ok(html.length > 0, `${label}: rendered empty HTML`);
  assert.ok(!html.includes('animate-pulse'), `${label}: found animate-pulse in rendered markup`);
  assert.ok(!html.includes('border-l-4'), `${label}: found border-l-4 in rendered markup`);
  assert.ok(!/style="/i.test(html), `${label}: found inline style="..." attribute in rendered markup`);
}

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/college-events', collegeEventsRouter);
  app.use('/api/college-events', eventApiErrorHandler);

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));

  if (isPostgresConfigured() && createdEventIds.length > 0) {
    for (const id of createdEventIds) {
      await db.delete(celebrationAuditLogs).where(eq(celebrationAuditLogs.eventId, id));
      await db.delete(celebrationPublications).where(eq(celebrationPublications.eventId, id));
      await db.delete(collegeCelebrations).where(eq(collegeCelebrations.id, id));
    }
  }
});

test('GET /active, /calendar, /countdowns, and /motivation/daily return authentic seasonal data', async () => {
  const christmasRes = await fetch(
    `${baseUrl}/api/college-events/active?surface=website&previewDate=2026-12-25`
  );
  assert.equal(christmasRes.status, 200);
  const christmasJson = (await christmasRes.json()) as {
    success: boolean;
    data: {
      primaryEvent: { slug: string } | null;
      theme: { logoOverlay: string; snowEnabled: boolean } | null;
    };
  };
  assert.equal(christmasJson.success, true);
  assert.equal(christmasJson.data.primaryEvent?.slug, 'christmas-celebration');
  assert.equal(christmasJson.data.theme?.logoOverlay, 'SANTA_HAT');
  assert.equal(christmasJson.data.theme?.snowEnabled, true);

  const examRes = await fetch(
    `${baseUrl}/api/college-events/active?surface=student&previewDate=2026-12-01`
  );
  assert.equal(examRes.status, 200);
  const examJson = (await examRes.json()) as {
    data: { quietMode: boolean; theme: { animation: string; snowEnabled: boolean } | null };
  };
  assert.equal(examJson.data.quietMode, true);
  assert.equal(examJson.data.theme?.animation, 'NONE');
  assert.equal(examJson.data.theme?.snowEnabled, false);

  const calRes = await fetch(`${baseUrl}/api/college-events/calendar?year=2026`);
  assert.equal(calRes.status, 200);
  const calJson = (await calRes.json()) as { data: Array<{ slug: string }> };
  assert.ok(calJson.data.length >= 10);
  assert.ok(calJson.data.some((e) => e.slug === 'jamhuri-day-kenya'));

  const countdownRes = await fetch(`${baseUrl}/api/college-events/countdowns?limit=4`);
  assert.equal(countdownRes.status, 200);
  const countdownJson = (await countdownRes.json()) as { data: unknown[] };
  assert.ok(Array.isArray(countdownJson.data));

  const motRes = await fetch(`${baseUrl}/api/college-events/motivation/daily?lang=sw`);
  assert.equal(motRes.status, 200);
  const motJson = (await motRes.json()) as { data: { language: string; message: string } | null };
  assert.ok(motJson.data?.message);
});

test('GET /welcome fails closed when unauthenticated and personalises greetings when authenticated', async () => {
  const unauthRes = await fetch(`${baseUrl}/api/college-events/welcome`);
  assert.equal(unauthRes.status, 401);

  const adminCookie = staffCookie('usr-admin-001', 'ADMIN');
  const authRes = await fetch(
    `${baseUrl}/api/college-events/welcome?previewDate=2026-12-25`,
    { headers: { Cookie: adminCookie } }
  );
  assert.equal(authRes.status, 200);
  const body = (await authRes.json()) as {
    success: boolean;
    data: {
      displayName: string;
      greeting: string;
      greetingSw: string;
      event?: { slug: string } | null;
    };
  };
  assert.equal(body.success, true);
  assert.ok(body.data.displayName.length > 0);
  assert.ok(body.data.greeting.length > 0);
  assert.ok(body.data.greetingSw.length > 0);
  assert.equal(body.data.event?.slug, 'christmas-celebration');
});

test('Admin lifecycle create -> approve -> publish -> pause -> resume -> cancel enforces RBAC and persists state', async () => {
  const lecturerCookie = staffCookie('usr-lecturer-kamau', 'LECTURER');
  const adminCookie = staffCookie('usr-admin-001', 'ADMIN');
  const uniqueSlug = `test-college-hackathon-${Date.now()}`;

  const { getDateKeyInTimezone } = await import('../server/modules/college-events/events.dates.ts');
  const todayKey = getDateKeyInTimezone(new Date(), 'Africa/Nairobi');
  const tomorrowKey = getDateKeyInTimezone(new Date(Date.now() + 86_400_000), 'Africa/Nairobi');

  const payload = {
    title: 'HIGHTECH National TVET Hackathon',
    slug: uniqueSlug,
    description: 'Automated test celebration entry',
    category: 'COLLEGE',
    dateRule: 'MANUAL',
    startDate: todayKey,
    endDate: tomorrowKey,
    annual: false,
    priority: 68,
    status: 'DRAFT',
    audiences: ['ALL'],
    showOnWebsite: true,
    showOnStudentPortal: true,
    showOnStaffPortal: true,
    showOnMobile: true,
    showWelcome: true,
    showLoadingScreen: false,
  };

  // Lecturer lacks events.create -> must return 403
  const deniedCreate = await fetch(`${baseUrl}/api/college-events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: lecturerCookie },
    body: JSON.stringify(payload),
  });
  assert.equal(deniedCreate.status, 403);

  // Admin creates DRAFT
  const createRes = await fetch(`${baseUrl}/api/college-events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify(payload),
  });
  assert.equal(createRes.status, 201);
  const createdJson = (await createRes.json()) as { data: { id: string; status: string } };
  const eventId = createdJson.data.id;
  createdEventIds.push(eventId);
  assert.equal(createdJson.data.status, 'DRAFT');

  // Approve -> SCHEDULED
  const approveRes = await fetch(`${baseUrl}/api/college-events/${eventId}/approve`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(approveRes.status, 200);
  assert.equal(((await approveRes.json()) as { data: { status: string } }).data.status, 'SCHEDULED');

  // Publish -> ACTIVE
  const publishRes = await fetch(`${baseUrl}/api/college-events/${eventId}/publish`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(publishRes.status, 200);
  assert.equal(((await publishRes.json()) as { data: { status: string } }).data.status, 'ACTIVE');

  // Pause -> PAUSED
  const pauseRes = await fetch(`${baseUrl}/api/college-events/${eventId}/pause`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(pauseRes.status, 200);
  assert.equal(((await pauseRes.json()) as { data: { status: string } }).data.status, 'PAUSED');

  // Resume -> ACTIVE
  const resumeRes = await fetch(`${baseUrl}/api/college-events/${eventId}/resume`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(resumeRes.status, 200);
  assert.equal(((await resumeRes.json()) as { data: { status: string } }).data.status, 'ACTIVE');

  // Cancel -> CANCELLED
  const cancelRes = await fetch(`${baseUrl}/api/college-events/${eventId}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(((await cancelRes.json()) as { data: { status: string } }).data.status, 'CANCELLED');
});

test('All college-events SSR components and admin pages render clean markup without inline styles or banned utilities', () => {
  const overlays = [
    'NONE',
    'SANTA_HAT',
    'GRADUATION_CAP',
    'KENYA_RIBBON',
    'ANNIVERSARY_LAUREL',
    'CRESCENT_STARS',
    'ECO_LEAF',
    'HEART_BADGE',
    'FLAME_TORCH',
  ] as const;

  for (const overlay of overlays) {
    const html = renderToStaticMarkup(
      React.createElement(FestiveLogo, { variant: 'website', size: 'lg', overlayOverride: overlay })
    );
    assertCleanMarkup(`FestiveLogo(${overlay})`, html);
  }

  const providerHtml = renderToStaticMarkup(
    React.createElement(CollegeEventProvider, {
      surface: 'website',
      children: React.createElement(
        React.Fragment,
        null,
        React.createElement(EventBanner, { surface: 'website' }),
        React.createElement(CelebrationEffects),
        React.createElement(EventLoadingScreen),
        React.createElement(WelcomeWindow),
        React.createElement(DailyMotivation),
        React.createElement(EventCountdown, { surface: 'website', limit: 4 }),
        React.createElement(EventNotification)
      ),
    })
  );
  // Empty string or clean wrapper are both valid when inactive on initial SSR pass; check string only if non-empty
  if (providerHtml.length > 0) {
    assertCleanMarkup('CollegeEventProvider+Widgets', providerHtml);
  }

  const pages = [
    { name: 'EventManagementPage', element: React.createElement(EventManagementPage) },
    { name: 'EventCalendarPage', element: React.createElement(EventCalendarPage) },
    { name: 'EventThemesPage', element: React.createElement(EventThemesPage) },
    { name: 'GreetingsManagementPage', element: React.createElement(GreetingsManagementPage) },
    { name: 'MotivationManagementPage', element: React.createElement(MotivationManagementPage) },
  ];

  for (const p of pages) {
    const html = renderToStaticMarkup(p.element);
    assertCleanMarkup(p.name, html);
  }
});
