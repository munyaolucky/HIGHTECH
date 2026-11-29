import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (/\.(jpg|jpeg|png|svg|webp|gif)$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/stub-asset.jpg";',
      };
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

const { AuthProvider } = await import('../src/auth/AuthProvider.tsx');
const { getDb, saveDb } = await import('../server/data/store.ts');
const { createCertificationSeed } = await import(
  '../server/modules/certification/certification.seed.ts'
);
const { CertificationHttpError, certificationService } = await import(
  '../server/modules/certification/certification.service.ts'
);
const { multiBodyCertificationService } = await import(
  '../server/modules/certification/multiBodyCertification.service.ts'
);
const {
  awardingBodiesRoutes,
  certificationFrameworkRoutes,
  learningRoutes,
  qualificationsRoutes,
  studentQualificationsRoutes,
} = await import('../server/modules/certification/multiBodyCertification.routes.ts');
const { createSessionToken, SESSION_COOKIE_NAME } = await import(
  '../server/middleware/auth.ts'
);

const { default: PortalLoginPage } = await import(
  '../src/modules/auth/PortalLoginPage.tsx'
);
const { default: AdminCertificationWorkspace } = await import(
  '../src/modules/certification/AdminCertificationWorkspace.tsx'
);
const { default: MultiBodyCertificationWorkspace } = await import(
  '../src/modules/certification/MultiBodyCertificationWorkspace.tsx'
);
const { default: CandidateCertificationPortal } = await import(
  '../src/modules/student/pages/exams/CandidateCertificationPortal.tsx'
);
const { default: CandidateMultiBodyViews } = await import(
  '../src/modules/student/pages/exams/CandidateMultiBodyViews.tsx'
);

const adminActor = { id: 'usr-admin-001', name: 'Grace Nyambura', role: 'ADMIN' };
const registrarActor = { id: 'usr-reg-001', name: 'H. Oduor', role: 'REGISTRAR' };
const studentActor = {
  id: 'acc-stu-amina',
  name: 'Amina Wanjiku Kamau',
  role: 'STUDENT',
  isStudentOwnerRegNo: 'HCA/STU/2026/001',
};

function assertCleanMarkup(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
  assert.equal(html.includes('border-l-4'), false, `${context}: must not contain border-l-4`);
}

beforeEach(() => {
  const db = getDb();
  db.certificationState = createCertificationSeed();
  saveDb(db);
});

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Awarding Bodies CRUD, status transitions, and 409 referential delete guard', () => {
  const initialBodies = multiBodyCertificationService.listAwardingBodies();
  assert.ok(initialBodies.some((b) => b.code === 'HITECH'));
  assert.ok(initialBodies.some((b) => b.code === 'ICDL'));
  assert.ok(initialBodies.some((b) => b.code === 'KASNEB'));
  assert.ok(initialBodies.some((b) => b.code === 'TVET_CDACC'));
  assert.ok(initialBodies.some((b) => b.code === 'NITA'));

  // Referenced awarding body cannot be deleted (409)
  const icdl = initialBodies.find((b) => b.code === 'ICDL')!;
  assert.throws(
    () => multiBodyCertificationService.deleteAwardingBody(icdl.id, adminActor),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 409
  );

  // Create custom body, suspend/activate, and delete when unreferenced
  const created = multiBodyCertificationService.createAwardingBody(
    {
      code: 'CISCO_ACAD',
      name: 'Cisco Networking Academy',
      category: 'INDUSTRY',
      country: 'Global',
    },
    adminActor
  );
  assert.equal(created.status, 'ACTIVE');

  const suspended = multiBodyCertificationService.setAwardingBodyStatus(
    created.id,
    'SUSPENDED',
    adminActor
  );
  assert.equal(suspended.status, 'SUSPENDED');

  const deleted = multiBodyCertificationService.deleteAwardingBody(created.id, adminActor);
  assert.equal(deleted.deleted, true);
});

test('Qualifications & Requirements lifecycle enforces publish validation and optional vs mandatory eligibility separation', () => {
  const hitech = multiBodyCertificationService
    .listAwardingBodies()
    .find((b) => b.code === 'HITECH')!;

  const draftQual = multiBodyCertificationService.createQualification(
    {
      awardingBodyId: hitech.id,
      code: 'HTECH-CLOUD-26',
      title: 'Certificate in Cloud Operations',
      level: 'Certificate',
      minimumPassMark: 65,
      requiresHumanApproval: true,
    },
    adminActor
  );
  assert.equal(draftQual.status, 'DRAFT');

  // Cannot publish without at least 1 requirement (400)
  assert.throws(
    () => multiBodyCertificationService.publishQualification(draftQual.id, adminActor),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Cannot enroll candidate in DRAFT qualification (400)
  assert.throws(
    () =>
      multiBodyCertificationService.enrollStudentQualification(
        { studentRegNo: 'HCA/STU/2026/001', qualificationId: draftQual.id },
        adminActor
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  const reqMandatory = multiBodyCertificationService.addQualificationRequirement(
    draftQual.id,
    {
      code: 'CLD-PRACT',
      title: 'Cloud Deployment Lab Assessment',
      requirementType: 'PRACTICAL_ASSESSMENT',
      isMandatory: true,
      minimumScore: 70,
    },
    adminActor
  );
  const reqOptional = multiBodyCertificationService.addQualificationRequirement(
    draftQual.id,
    {
      code: 'CLD-BONUS',
      title: 'Optional Community Hackathon Essay',
      requirementType: 'PROJECT',
      isMandatory: false,
      minimumScore: null,
    },
    adminActor
  );
  assert.ok(reqOptional.id);

  const published = multiBodyCertificationService.publishQualification(draftQual.id, adminActor);
  assert.equal(published.status, 'ACTIVE');

  const sq = multiBodyCertificationService.enrollStudentQualification(
    {
      studentRegNo: 'HCA/STU/2026/001',
      studentName: 'Amina Wanjiku Kamau',
      qualificationId: draftQual.id,
    },
    adminActor
  );

  // Reject unsafe external fileUrl (400)
  assert.throws(
    () =>
      multiBodyCertificationService.submitQualificationEvidence(
        sq.id,
        {
          requirementId: reqMandatory.id,
          textValue: 'Lab repo submitted',
          fileUrl: 'https://evil.example.com/payload.pdf',
        },
        studentActor
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Submit valid internal evidence
  const ev = multiBodyCertificationService.submitQualificationEvidence(
    sq.id,
    {
      requirementId: reqMandatory.id,
      textValue: 'Deployed containerized portal to Cloud Run',
      fileUrl: '/api/documents/doc-seed-001/download',
    },
    studentActor
  );
  assert.equal(ev.status, 'SUBMITTED');

  // Unreviewed mandatory evidence puts eligibility into PENDING_REVIEW (eligible: false)
  const pendingEval = multiBodyCertificationService.evaluateStudentQualificationEligibility(
    sq.id,
    registrarActor
  );
  assert.equal(pendingEval.eligible, false);
  assert.equal(pendingEval.status, 'PENDING_REVIEW');

  // Student self-review & self-waiver blocked (403)
  assert.throws(
    () =>
      multiBodyCertificationService.reviewQualificationEvidence(
        ev.id,
        { decision: 'ACCEPTED', score: 92 },
        { ...studentActor, actorRegNo: 'HCA/STU/2026/001' }
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 403
  );
  assert.throws(
    () =>
      multiBodyCertificationService.waiveQualificationEvidence(
        ev.id,
        { reason: 'Self waiver attempt' },
        { ...studentActor, actorRegNo: 'HCA/STU/2026/001' }
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 403
  );

  // Waiver without minimum reason throws 400
  assert.throws(
    () =>
      multiBodyCertificationService.waiveQualificationEvidence(
        ev.id,
        { reason: 'no' },
        registrarActor
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Staff accepts mandatory evidence; optional requirement remains untouched -> ELIGIBLE!
  multiBodyCertificationService.reviewQualificationEvidence(
    ev.id,
    { decision: 'ACCEPTED', score: 86, reviewNotes: 'Verified live lab deployment' },
    registrarActor
  );

  const eligibleEval = multiBodyCertificationService.evaluateStudentQualificationEligibility(
    sq.id,
    registrarActor
  );
  assert.equal(eligibleEval.eligible, true);
  assert.equal(eligibleEval.status, 'ELIGIBLE');

  // Issue certificate via single source DigitalCertificateRecord store
  const issued = multiBodyCertificationService.approveAndOptionallyIssueCertificate(
    sq.id,
    { issueCertificate: true },
    registrarActor
  );
  assert.ok(issued.certificate?.serialNumber);
  assert.equal(issued.studentQualification.status, 'CERTIFIED');

  const publicVerified = certificationService.verifyCertificatePublic(
    issued.certificate!.serialNumber
  );
  assert.equal(publicVerified.verified, true);
  assert.equal(publicVerified.studentRegNo, 'HCA/STU/2026/001');
});

test('Learning Engine strips answerKey, enforces strict XP separation from official certification, and prevents double XP', () => {
  const pathways = multiBodyCertificationService.listLearningPathways({ includeDrafts: false });
  assert.ok(pathways.length >= 2);
  const pw = pathways[0];

  // Student pathway detail must NOT expose answerKey
  const studentPathDetail = multiBodyCertificationService.getLearningPathwayDetail(pw.id, {
    includeAnswerKey: false,
    includeDrafts: false,
  });
  const firstLesson = studentPathDetail.modules[0]?.lessons[0];
  assert.ok(firstLesson, 'Expected published lesson in seeded pathway');
  for (const ex of firstLesson.exercises) {
    assert.equal('answerKey' in ex, false, 'Student pathway view must strip answerKey');
  }

  const lessonView = multiBodyCertificationService.getStudentLessonDetail(
    firstLesson.id,
    'HCA/STU/2026/088'
  );
  for (const ex of lessonView.exercises) {
    assert.equal('answerKey' in ex, false, 'Student lesson view must strip answerKey');
  }

  // Cannot complete lesson before solving at least one exercise (400)
  assert.throws(
    () =>
      multiBodyCertificationService.completeLearningLesson(
        firstLesson.id,
        'HCA/STU/2026/088',
        'Dennis Mutua'
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Fetch the raw exercise answer key on the server side only to test grading & XP idempotency
  const serverLessonView = multiBodyCertificationService.getLearningPathwayDetail(pw.id, {
    includeAnswerKey: true,
    includeDrafts: true,
  });
  const serverEx = serverLessonView.modules[0].lessons[0].exercises[0] as any;

  // Submit wrong answer first -> 0 XP
  const wrongAttempt = multiBodyCertificationService.submitExerciseAttempt(
    serverEx.id,
    'HCA/STU/2026/088',
    'Dennis Mutua',
    { submittedAnswer: '__WRONG_OPTION__' }
  );
  assert.equal(wrongAttempt.isCorrect, false);
  assert.equal(wrongAttempt.xpEarned, 0);

  // Submit right answer -> awards XP once
  const rightAttempt1 = multiBodyCertificationService.submitExerciseAttempt(
    serverEx.id,
    'HCA/STU/2026/088',
    'Dennis Mutua',
    { submittedAnswer: serverEx.answerKey }
  );
  assert.equal(rightAttempt1.isCorrect, true);
  assert.equal(rightAttempt1.xpEarned, serverEx.xpValue);

  // Retrying the same exercise MUST NOT award duplicate XP
  const rightAttempt2 = multiBodyCertificationService.submitExerciseAttempt(
    serverEx.id,
    'HCA/STU/2026/088',
    'Dennis Mutua',
    { submittedAnswer: serverEx.answerKey }
  );
  assert.equal(rightAttempt2.isCorrect, true);
  assert.equal(rightAttempt2.xpEarned, 0);
  assert.equal(rightAttempt2.xpDeduplicated, true);

  // Completing lesson awards lesson XP once, never twice
  const comp1 = multiBodyCertificationService.completeLearningLesson(
    firstLesson.id,
    'HCA/STU/2026/088',
    'Dennis Mutua'
  );
  assert.equal(comp1.xpAwarded, firstLesson.xpReward);
  const xpAfterFirstComplete = comp1.enrollment.totalXp;

  const comp2 = multiBodyCertificationService.completeLearningLesson(
    firstLesson.id,
    'HCA/STU/2026/088',
    'Dennis Mutua'
  );
  assert.equal(comp2.xpAwarded, 0);
  assert.equal(comp2.enrollment.totalXp, xpAfterFirstComplete);

  // High XP MUST NOT qualify student for an official qualification without verified requirements
  const hitechQual = multiBodyCertificationService
    .listQualifications({ status: 'ACTIVE' })
    .find((q) => q.awardingBody?.code === 'TVET_CDACC')!;
  const newSq = multiBodyCertificationService.enrollStudentQualification(
    {
      studentRegNo: 'HCA/STU/2026/088',
      studentName: 'Dennis Mutua',
      qualificationId: hitechQual.id,
    },
    adminActor
  );
  const evalCheck = multiBodyCertificationService.evaluateStudentQualificationEligibility(newSq.id);
  assert.equal(evalCheck.eligible, false);
  assert.equal(evalCheck.status, 'NOT_ELIGIBLE');
});

test('HTTP Routers enforce auth, RBAC, and answer-key protection across all 5 endpoints', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/awarding-bodies', awardingBodiesRoutes);
  app.use('/api/qualifications', qualificationsRoutes);
  app.use('/api/student-qualifications', studentQualificationsRoutes);
  app.use('/api/learning', learningRoutes);
  app.use('/api/certification', certificationFrameworkRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl =
    typeof address === 'object' && address ? `http://127.0.0.1:${address.port}` : '';

  const librarianCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-lib-001',
    role: 'LIBRARIAN',
    iat: Date.now(),
  })}`;
  const adminCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-admin-001',
    role: 'ADMIN',
    iat: Date.now(),
  })}`;

  try {
    // 1. Unauthenticated request blocked (401)
    const unauthRes = await fetch(`${baseUrl}/api/awarding-bodies`);
    assert.equal(unauthRes.status, 401);

    // 2. Librarian without CERTIFICATION_BODIES_MANAGE cannot create awarding body (403)
    const libCreateBody = await fetch(`${baseUrl}/api/awarding-bodies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: librarianCookie,
      },
      body: JSON.stringify({ code: 'FAKE', name: 'Fake Body' }),
    });
    assert.equal(libCreateBody.status, 403);

    // 3. Librarian without CERTIFICATION_EVIDENCE_REVIEW cannot review evidence (403)
    const libReviewRes = await fetch(`${baseUrl}/api/student-qualifications/evidence/sqe-seed-001/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: librarianCookie,
      },
      body: JSON.stringify({ decision: 'ACCEPTED' }),
    });
    assert.equal(libReviewRes.status, 403);

    // 4. Non-pathway-manager requesting includeAnswerKey=true still gets answerKey stripped
    const pathwaysRes = await fetch(`${baseUrl}/api/learning/pathways`, {
      headers: { Cookie: librarianCookie },
    });
    assert.equal(pathwaysRes.status, 200);
    const pathwaysJson = (await pathwaysRes.json()) as any;
    const pwId = pathwaysJson.data[0].id;
    const pwDetailRes = await fetch(`${baseUrl}/api/learning/pathways/${pwId}?includeAnswerKey=true`, {
      headers: { Cookie: librarianCookie },
    });
    assert.equal(pwDetailRes.status, 200);
    const pwDetailJson = (await pwDetailRes.json()) as any;
    const ex0 = pwDetailJson.data.modules[0].lessons[0].exercises[0];
    assert.equal(
      'answerKey' in ex0,
      false,
      'Non-manager requesting includeAnswerKey=true must still not receive answerKey'
    );

    // 5. Staff Admin cookie succeeds on framework endpoints
    const staffBodiesRes = await fetch(`${baseUrl}/api/certification/bodies`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(staffBodiesRes.status, 200);
    const staffBodiesJson = (await staffBodiesRes.json()) as any;
    assert.ok(staffBodiesJson.data.length >= 5);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Unified Portal Login, Multi-Body Admin Workspace & Student Learning/Passport UI render cleanly via SSR', () => {
  const loginHtml = renderToStaticMarkup(
    React.createElement(AuthProvider, {
      children: React.createElement(PortalLoginPage, {
        onSuccessRedirect: () => {},
        onNavigateForgotPassword: () => {},
        onNavigateActivate: () => {},
        onNavigateHome: () => {},
      }),
    })
  );
  assert.ok(loginHtml.includes('Integrated Digital Portal'));
  assert.ok(loginHtml.includes('Email or Registration Number'));
  assert.ok(loginHtml.includes('Sign in with Google Workspace'));
  assertCleanMarkup(loginHtml, 'PortalLoginPage');

  const adminHtml = renderToStaticMarkup(
    React.createElement(AdminCertificationWorkspace, {
      initialTab: 'awarding-bodies',
      userRole: 'ADMIN',
      userName: 'Grace Nyambura',
    })
  );
  assertCleanMarkup(adminHtml, 'AdminCertificationWorkspace(awarding-bodies)');

  const multiBodyHtml = renderToStaticMarkup(
    React.createElement(MultiBodyCertificationWorkspace, {})
  );
  assertCleanMarkup(multiBodyHtml, 'MultiBodyCertificationWorkspace');

  const candHtml = renderToStaticMarkup(
    React.createElement(CandidateCertificationPortal, { initialTab: 'learning-paths' })
  );
  assertCleanMarkup(candHtml, 'CandidateCertificationPortal(learning-paths)');

  const learningViewHtml = renderToStaticMarkup(
    React.createElement(CandidateMultiBodyViews, { view: 'learning-paths' })
  );
  assertCleanMarkup(learningViewHtml, 'CandidateMultiBodyViews(learning-paths)');
});
