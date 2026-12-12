import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (/\.(css|jpg|jpeg|png|webp|svg|woff|woff2)$/i.test(url)) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
        const cleanUrl = url.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(cleanUrl)) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (cleanUrl.startsWith('file://')) {
      const ext = cleanUrl.split('.').pop()?.toLowerCase() ?? '';
      if (ext === 'ts' || ext === 'tsx' || ext === 'mts' || ext === 'cts') {
        return nextLoad(url, context);
      }
      const source = fs.readFileSync(new URL(cleanUrl), 'utf8');
      const format =
        ext === 'json'
          ? 'json'
          : ext === 'cjs'
            ? 'commonjs'
            : ext === 'mjs' || ext === 'js'
              ? /^\s*(import|export)\s/m.test(source)
                ? 'module'
                : 'commonjs'
              : 'module';
      return { format, shortCircuit: true, source };
    }
    return nextLoad(url, context);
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

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { eq } = await import('drizzle-orm');
const { db: pgDb, isPostgresConfigured } = await import('../src/db/index.ts');
const { admissionsApplications } = await import('../src/db/schema.ts');
const { getDb, saveDb } = await import('../server/data/store.ts');
const createdTestAppIds: string[] = [];
const { SESSION_COOKIE_NAME, createSessionToken } = await import('../server/middleware/auth.ts');
const {
  default: admissionsRoutes,
  evaluateAdmissionsScreening,
  csvCell,
} = await import('../server/modules/admissions/admissions.routes.ts');
const { default: receptionRoutes } = await import('../server/modules/reception/reception.routes.ts');
const { default: AdmissionsPortal } = await import('../src/modules/admissions/AdmissionsPortal.tsx');
const { default: ReceptionOfficePortal } = await import(
  '../src/modules/reception/ReceptionOfficePortal.tsx'
);
const { default: AdmissionOfferLetterModal } = await import(
  '../src/components/AdmissionOfferLetterModal.tsx'
);

let server: http.Server;
let baseUrl = '';

function staffCookie(
  userId: string,
  role: Parameters<typeof createSessionToken>[0]['role']
): string {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

function assertCleanMarkup(label: string, html: string): void {
  assert.ok(!html.includes('animate-pulse'), `${label} must not contain animate-pulse`);
  assert.ok(!html.includes('border-l-4'), `${label} must not contain border-l-4`);
  assert.ok(!/\sstyle="/i.test(html), `${label} must not emit inline style="..." attributes`);
}

before(async () => {
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use('/api/admissions', admissionsRoutes);
  app.use('/api/reception', receptionRoutes);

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
  if (isPostgresConfigured()) {
    for (const id of createdTestAppIds) {
      await pgDb.delete(admissionsApplications).where(eq(admissionsApplications.id, id)).catch(() => undefined);
    }
  }
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Rule-based KCSE screening evaluates eligibility and conditional pathways accurately', () => {
  const eligible = evaluateAdmissionsScreening(
    {
      programmeName: 'Diploma in Software Engineering & Cybersecurity',
      meanGrade: 'B-',
      category: 'REGULAR_FULL_TIME',
    },
    'Admissions Officer'
  );
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.recommendedStatus, 'ELIGIBLE');
  assert.equal(eligible.minimumGradeRequired, 'C-');

  const shortCourse = evaluateAdmissionsScreening(
    {
      programmeName: 'Certificate in Computer Literacy',
      meanGrade: 'D-',
      category: 'SHORT_COURSE',
    },
    'Admissions Officer'
  );
  assert.equal(shortCourse.eligible, true);
  assert.equal(shortCourse.minimumGradeRequired, 'E');

  const matureConditional = evaluateAdmissionsScreening(
    {
      programmeName: 'Diploma in Business & Finance',
      meanGrade: 'D',
      category: 'MATURE_ENTRY',
    },
    'Admissions Officer'
  );
  assert.equal(matureConditional.recommendedStatus, 'CONDITIONAL');
});

test('Formula-safe csvCell escapes formula injection prefixes cleanly', () => {
  assert.equal(csvCell('=CMD|calc'), '"\'=CMD|calc"');
  assert.equal(csvCell('+SUM(1,2)'), '"\'+SUM(1,2)"');
  assert.equal(csvCell('-100'), '"\'-100"');
  assert.equal(csvCell('@evil'), '"\'@evil"');
  assert.equal(csvCell('Safe Name'), '"Safe Name"');
});

test('Admissions draft save/resume, public tracker, offer verifier, non-blocking fee verification, and CSV export work cleanly', async () => {
  const db = getDb();
  const suffix = Date.now();
  const email = `applicant.${suffix}@example.com`;

  // 1. Save Draft Application
  const draftRes = await fetch(`${baseUrl}/api/admissions/draft`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      applicantName: 'Grace Muthoni Test',
      email,
      phone: '+254711223344',
      nationalIdOrIndex: `ID-${suffix}`,
      programmeName: 'Diploma in Software Engineering & Cybersecurity',
      campusName: 'Kitengela Campus',
      intakeName: 'September 2026',
      studyMode: 'Full Time',
      meanGrade: 'B',
      category: 'TRANSFER_STUDENT',
    }),
  });
  assert.equal(draftRes.status, 201);
  const draftBody = (await draftRes.json()) as {
    success: boolean;
    data: { id: string; applicationNumber: string; draftToken: string; status: string };
  };
  createdTestAppIds.push(draftBody.data.id);
  assert.equal(draftBody.data.status, 'DRAFT');
  assert.ok(draftBody.data.applicationNumber);
  assert.ok(draftBody.data.draftToken);

  // 2. Resume Draft Application
  const resumeRes = await fetch(
    `${baseUrl}/api/admissions/draft?ref=${encodeURIComponent(
      draftBody.data.applicationNumber
    )}&token=${encodeURIComponent(draftBody.data.draftToken)}`
  );
  assert.equal(resumeRes.status, 200);
  const resumeBody = (await resumeRes.json()) as { data: { category: string } };
  assert.equal(resumeBody.data.category, 'TRANSFER_STUDENT');

  // 3. Public Tracker: wrong credentials -> 404; valid -> 200
  const trackMiss = await fetch(
    `${baseUrl}/api/admissions/public/track?ref=${encodeURIComponent(
      draftBody.data.applicationNumber
    )}&identifier=wrong@example.com`
  );
  assert.equal(trackMiss.status, 404);

  const trackHit = await fetch(
    `${baseUrl}/api/admissions/public/track?ref=${encodeURIComponent(
      draftBody.data.applicationNumber
    )}&identifier=${encodeURIComponent(email)}`
  );
  assert.equal(trackHit.status, 200);
  const trackBody = (await trackHit.json()) as {
    data: { applicationNumber: string; category: string; status: string };
  };
  assert.equal(trackBody.data.applicationNumber, draftBody.data.applicationNumber);
  assert.equal(trackBody.data.category, 'TRANSFER_STUDENT');

  // 4. Unauthenticated staff fee-verification must fail with 401
  const unauthFeeRes = await fetch(
    `${baseUrl}/api/admissions/${draftBody.data.id}/fee-verification`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'PAID', amountKes: 1500 }),
    }
  );
  assert.equal(unauthFeeRes.status, 401);

  // 5. Authorized admissions officer records non-blocking fee verification
  const admissionsAcc =
    db.staffAccounts.find((s) => s.role === 'ADMISSIONS_OFFICER') ??
    db.staffAccounts.find((s) => s.role === 'ADMIN')!;
  const adminCookie = staffCookie(admissionsAcc.id, admissionsAcc.role);
  const feeRes = await fetch(
    `${baseUrl}/api/admissions/${draftBody.data.id}/fee-verification`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        status: 'WAIVED',
        reference: 'WAIVE-2026-01',
        note: 'Non-blocking scholarship waiver',
      }),
    }
  );
  assert.equal(feeRes.status, 200);
  const feeBody = (await feeRes.json()) as {
    data: { feeVerification: { status: string; blocking: boolean } };
  };
  assert.equal(feeBody.data.feeVerification.status, 'WAIVED');
  assert.equal(feeBody.data.feeVerification.blocking, false);

  // 6. Seed an offer ref on the app and test public offer verifier
  const storedApp = db.admissionApplications.find((a) => a.id === draftBody.data.id);
  assert.ok(storedApp);
  storedApp.status = 'OFFER_SENT';
  storedApp.offerLetterRef = `OFR-TEST-${suffix}`;
  storedApp.offerIssuedAt = new Date().toISOString();
  storedApp.offerExpiresAt = new Date(Date.now() + 86_400_000).toISOString();
  saveDb(db);

  const verifyRes = await fetch(
    `${baseUrl}/api/admissions/public/verify-offer/${encodeURIComponent(storedApp.offerLetterRef)}`
  );
  assert.equal(verifyRes.status, 200);
  const verifyBody = (await verifyRes.json()) as { data: { valid: boolean; offerLetterRef: string } };
  assert.equal(verifyBody.data.valid, true);
  assert.equal(verifyBody.data.offerLetterRef, storedApp.offerLetterRef);

  // 7. RBAC isolation & formula injection safety in CSV export report
  storedApp.applicantName = '=HYPERLINK("http://evil.example","Click")';
  saveDb(db);

  const superAcc = db.staffAccounts.find((s) => s.role === 'ADMIN')!;
  const forbiddenCsv = await fetch(`${baseUrl}/api/admissions/reports/export.csv`, {
    headers: { Cookie: staffCookie(superAcc.id, superAcc.role) },
  });
  assert.equal(forbiddenCsv.status, 403, 'ADMIN without STUDENTS_VIEW must not download student admissions CSV');

  const csvRes = await fetch(`${baseUrl}/api/admissions/reports/export.csv`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.includes('Application Number'));
  assert.ok(csvText.includes("'=HYPERLINK"), 'Formula injection prefix must be neutralized');
});

test('AdmissionsPortal and AdmissionOfferLetterModal render clean enterprise markup without anti-patterns', () => {
  const portalHtml = renderToStaticMarkup(React.createElement(AdmissionsPortal));
  assertCleanMarkup('AdmissionsPortal', portalHtml);
  assert.ok(portalHtml.includes('Admissions'));

  const modalHtml = renderToStaticMarkup(
    React.createElement(AdmissionOfferLetterModal, {
      application: {
        id: 'app-test-1',
        applicationReference: 'HCA/APP/2026/9999',
        applicantName: 'Mercy Wambui',
        email: 'mercy@example.com',
        phoneNumber: '+254700123456',
        nationalIdOrIndex: '39112233',
        targetProgramme: 'Diploma in Software Engineering & Cybersecurity',
        targetCampus: 'Kitengela Campus',
        intake: 'September 2026',
        meanGrade: 'B+',
        submittedAt: '2026-07-20T10:00:00.000Z',
        applicationFeePaid: true,
        category: 'REGULAR_FULL_TIME',
        status: 'OFFER_MADE',
        offerLetterRef: 'OFR-HCA-2026-9999',
        offerExpiresAt: '2026-09-15T23:59:59.000Z',
      },
      onClose: () => undefined,
    })
  );
  assertCleanMarkup('AdmissionOfferLetterModal', modalHtml);
  assert.ok(modalHtml.includes('Mercy Wambui'));

  const receptionHtml = renderToStaticMarkup(React.createElement(ReceptionOfficePortal));
  assertCleanMarkup('ReceptionOfficePortal', receptionHtml);
  assert.ok(receptionHtml.includes('Reception Office'));
});

test('Reception Office RBAC, visitor badges, blacklist alert override, appointments, enquiries, and CSV report work cleanly', async () => {
  const db = getDb();
  const receptionistAcc =
    db.staffAccounts.find((s) => s.role === 'RECEPTIONIST') ??
    db.staffAccounts.find((s) => s.role === 'ADMIN')!;
  const transportAcc = db.staffAccounts.find((s) => s.role === 'TRANSPORT_OFFICER');
  const recCookie = staffCookie(receptionistAcc.id, receptionistAcc.role);

  // 1. Unauthenticated request must return 401
  const unauthRes = await fetch(`${baseUrl}/api/reception/overview`);
  assert.equal(unauthRes.status, 401);

  // 2. Unauthorized role must return 403
  if (transportAcc) {
    const trnCookie = staffCookie(transportAcc.id, transportAcc.role);
    const forbiddenRes = await fetch(`${baseUrl}/api/reception/overview`, {
      headers: { Cookie: trnCookie },
    });
    assert.equal(forbiddenRes.status, 403);
  }

  // 3. Authorized Receptionist fetches overview
  const overviewRes = await fetch(`${baseUrl}/api/reception/overview`, {
    headers: { Cookie: recCookie },
  });
  assert.equal(overviewRes.status, 200);
  const overviewBody = (await overviewRes.json()) as {
    data: { kpis: { todaysVisitorsCount: number; expectedAppointmentsCount: number } };
  };
  const initialTodaysVisitors = overviewBody.data.kpis.todaysVisitorsCount;
  assert.ok(initialTodaysVisitors >= 0);

  // 4. Add watchlist blacklist entry & verify automatic 409 block until override
  const blkRes = await fetch(`${baseUrl}/api/reception/blacklist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: recCookie },
    body: JSON.stringify({
      fullName: 'Restricted Visitor Test',
      phone: '+254799887766',
      idNumber: '88776655',
      severity: 'BLACKLISTED',
      reason: 'Security test restriction',
    }),
  });
  assert.equal(blkRes.status, 201);

  const blockedCheckIn = await fetch(`${baseUrl}/api/reception/visitors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: recCookie },
    body: JSON.stringify({
      visitorName: 'Restricted Visitor Test',
      phone: '+254799887766',
      idNumber: '88776655',
      purpose: 'Attempt entry without override',
      hostName: 'Registrar',
      hostDepartment: 'REGISTRAR',
    }),
  });
  assert.equal(blockedCheckIn.status, 409);
  const blockedBody = (await blockedCheckIn.json()) as { code: string };
  assert.equal(blockedBody.code, 'BLACKLIST_ALERT');

  const overrideCheckIn = await fetch(`${baseUrl}/api/reception/visitors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: recCookie },
    body: JSON.stringify({
      visitorName: 'Restricted Visitor Test',
      phone: '+254799887766',
      idNumber: '88776655',
      organization: '=CMD|calc',
      purpose: 'Escorted Principal inquiry',
      hostName: 'Principal',
      hostDepartment: 'PRINCIPALS_OFFICE',
      overrideConfirmed: true,
      overrideReason: 'Escorted by Sgt. Kilonzo',
    }),
  });
  assert.equal(overrideCheckIn.status, 201);
  const overrideBody = (await overrideCheckIn.json()) as {
    data: { id: string; badgeNumber: string; qrToken: string; blacklistAlertTriggered: boolean };
  };
  assert.ok(overrideBody.data.badgeNumber.startsWith('HCA-VIS-'));
  assert.ok(overrideBody.data.qrToken.startsWith('REC-QR-'));
  assert.equal(overrideBody.data.blacklistAlertTriggered, true);

  // 5. Check out visitor cleanly
  const checkoutRes = await fetch(
    `${baseUrl}/api/reception/visitors/${overrideBody.data.id}/checkout`,
    {
      method: 'PATCH',
      headers: { Cookie: recCookie },
    }
  );
  assert.equal(checkoutRes.status, 200);
  const checkoutBody = (await checkoutRes.json()) as { data: { status: string; checkedOutAt: string } };
  assert.equal(checkoutBody.data.status, 'CHECKED_OUT');
  assert.ok(checkoutBody.data.checkedOutAt);

  // 6. Book expected appointment and convert via 1-click Verify & Check-In
  const aptRes = await fetch(`${baseUrl}/api/reception/appointments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: recCookie },
    body: JSON.stringify({
      visitorName: 'Lucy Njeri Supplier',
      phone: '+254712345678',
      organization: 'Apex Lab Equipment Ltd',
      purpose: 'Laboratory equipment quotation review',
      hostName: 'D. Kiprop',
      hostDepartment: 'FINANCE',
      scheduledForIso: new Date().toISOString(),
    }),
  });
  assert.equal(aptRes.status, 201);
  const aptBody = (await aptRes.json()) as { data: { id: string; verificationCode: string } };
  assert.ok(aptBody.data.verificationCode.startsWith('APT-'));

  const aptCheckInRes = await fetch(
    `${baseUrl}/api/reception/appointments/${aptBody.data.id}/check-in`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: recCookie },
      body: JSON.stringify({ campus: 'Nairobi Main Campus' }),
    }
  );
  assert.equal(aptCheckInRes.status, 201);
  const aptCheckInBody = (await aptCheckInRes.json()) as {
    data: { appointment: { status: string }; visitor: { badgeNumber: string } };
  };
  assert.equal(aptCheckInBody.data.appointment.status, 'CHECKED_IN');
  assert.ok(aptCheckInBody.data.visitor.badgeNumber.startsWith('HCA-VIS-'));

  const afterCheckInOverviewRes = await fetch(`${baseUrl}/api/reception/overview`, {
    headers: { Cookie: recCookie },
  });
  assert.equal(afterCheckInOverviewRes.status, 200);
  const afterCheckInOverviewBody = (await afterCheckInOverviewRes.json()) as {
    data: { kpis: { todaysVisitorsCount: number } };
  };
  assert.ok(afterCheckInOverviewBody.data.kpis.todaysVisitorsCount >= initialTodaysVisitors + 2);

  // 7. Enquiry logging, routing, and resolution
  const enqRes = await fetch(`${baseUrl}/api/reception/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: recCookie },
    body: JSON.stringify({
      enquirerName: 'Samuel Kiprop Parent',
      enquirerType: 'PARENT',
      phone: '+254700998877',
      channel: 'WALK_IN',
      category: 'FEES_FINANCE',
      routedDepartment: 'FINANCE',
      priority: 'URGENT',
      subject: 'Fee statement balance check',
      details: 'Parent needs certified fee balance printout.',
      forwardNow: true,
    }),
  });
  assert.equal(enqRes.status, 201);
  const enqBody = (await enqRes.json()) as { data: { id: string; status: string } };
  assert.equal(enqBody.data.status, 'FORWARDED');

  const enqResolveRes = await fetch(`${baseUrl}/api/reception/enquiries/${enqBody.data.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: recCookie },
    body: JSON.stringify({
      status: 'RESOLVED',
      resolutionNote: 'Fee statement printed and verified by Finance desk.',
    }),
  });
  assert.equal(enqResolveRes.status, 200);
  const enqResolveBody = (await enqResolveRes.json()) as { data: { status: string } };
  assert.equal(enqResolveBody.data.status, 'RESOLVED');

  // 8. Formula-safe CSV export check
  const csvRes = await fetch(`${baseUrl}/api/reception/reports/daily.csv`, {
    headers: { Cookie: recCookie },
  });
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.includes('Badge Number'));
  assert.ok(csvText.includes("'=CMD|calc"), 'Visitor CSV must neutralize formula prefixes');
});
