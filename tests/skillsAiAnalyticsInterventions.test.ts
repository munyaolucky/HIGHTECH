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

const { getDb, saveDb } = await import('../server/data/store.ts');
const { createCertificationSeed } = await import(
  '../server/modules/certification/certification.seed.ts'
);
const { createSessionToken, SESSION_COOKIE_NAME } = await import(
  '../server/middleware/auth.ts'
);

const { SkillsServiceError, skillsMasteryService } = await import(
  '../server/modules/certification/skillsMastery.service.ts'
);
const { skillsRoutes } = await import(
  '../server/modules/certification/skillsMastery.routes.ts'
);

const { ExamEngineError, examEngineExtensionsService, markObjectiveAnswer } = await import(
  '../server/modules/certification/examEngineExtensions.service.ts'
);
const { examEngineExtensionsRoutes } = await import(
  '../server/modules/certification/examEngineExtensions.routes.ts'
);

const {
  aiAssessmentService,
  resetAIAssessmentProvider,
  setAIAssessmentProviderForTesting,
} = await import('../server/modules/certification/aiAssessment.service.ts');
const { aiAssessmentRoutes } = await import(
  '../server/modules/certification/aiAssessment.routes.ts'
);

const {
  academicAnalyticsService,
  computeExamOverviewMetrics,
  computeItemDiscriminationIndex,
  computeMarkingTurnaroundHours,
  computeQuestionDifficultyIndex,
  csvFormulaSafeCell,
} = await import('../server/modules/analytics/academicAnalytics.service.ts');
const { analyticsRoutes } = await import(
  '../server/modules/analytics/academicAnalytics.routes.ts'
);

const { InterventionError, academicInterventionsService } = await import(
  '../server/modules/interventions/academicInterventions.service.ts'
);
const { interventionsRoutes } = await import(
  '../server/modules/interventions/academicInterventions.routes.ts'
);

const { default: SkillsAndMarkingExtensionsPanel } = await import(
  '../src/modules/certification/SkillsAndMarkingExtensionsPanel.tsx'
);
const { default: AcademicAnalyticsWorkspace } = await import(
  '../src/modules/analytics/AcademicAnalyticsWorkspace.tsx'
);
const { default: AcademicInterventionWorkspace } = await import(
  '../src/modules/interventions/AcademicInterventionWorkspace.tsx'
);
const { default: AdminCertificationWorkspace } = await import(
  '../src/modules/certification/AdminCertificationWorkspace.tsx'
);
const { default: InvigilatorPortalWorkspace } = await import(
  '../src/modules/examination/InvigilatorPortalWorkspace.tsx'
);
const { default: CandidateCertificationPortal } = await import(
  '../src/modules/student/pages/exams/CandidateCertificationPortal.tsx'
);
const { default: CandidateMultiBodyViews } = await import(
  '../src/modules/student/pages/exams/CandidateMultiBodyViews.tsx'
);

const adminActor = { id: 'usr-admin-001', fullName: 'Grace Nyambura', role: 'ADMIN' };
const lecturerActor = { id: 'usr-lecturer-kamau', fullName: 'Eng. Peter Kamau Njoroge', role: 'LECTURER' };
const hodActor = { id: 'usr-hod-001', fullName: 'Dr. Margaret Wambui', role: 'HOD' };
const examOfficerActor = { id: 'usr-exam-001', fullName: 'F. Kipkemoi', role: 'EXAMINATIONS_OFFICER' };
const studentAmina = {
  id: 'acc-stu-amina',
  fullName: 'Amina Wanjiku Kamau',
  role: 'STUDENT',
  registrationNumber: 'HCA/STU/2026/001',
};
const studentBrian = {
  id: 'acc-stu-brian',
  fullName: 'Brian Kipkorir',
  role: 'STUDENT',
  registrationNumber: 'HCA/STU/2026/014',
};

function assertCleanMarkup(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
  assert.equal(html.includes('border-l-4'), false, `${context}: must not contain border-l-4`);
}

function resetTestStore(): void {
  const db = getDb();
  db.certificationState = createCertificationSeed();
  // Ensure test-specific documents start clean
  db.documents = db.documents.filter((d) => !d.id.startsWith('doc-test-'));
  saveDb(db);
}

beforeEach(() => {
  resetAIAssessmentProvider();
  resetTestStore();
});

after(() => {
  resetAIAssessmentProvider();
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('1. Skills & Competency Mastery Engine enforces ACCEPTED-only scoring, idempotency, validation, and self-review blocks', () => {
  const cat = skillsMasteryService.getCatalogue(false);
  assert.ok(cat.categories.length >= 6);
  assert.ok(cat.skills.length >= 12);

  // Reject invalid score / weight
  assert.throws(
    () =>
      skillsMasteryService.recordSkillEvidence(studentAmina, {
        studentRegNo: 'HCA/STU/2026/001',
        skillId: 'skill-comp-001',
        evidenceType: 'PORTFOLIO',
        sourceType: 'LAB',
        sourceId: 'bad-score-1',
        title: 'Invalid Score Evidence',
        score: 120,
        maxScore: 100,
      }),
    (err: unknown) => err instanceof SkillsServiceError && err.statusCode === 400
  );

  assert.throws(
    () =>
      skillsMasteryService.recordSkillEvidence(studentAmina, {
        studentRegNo: 'HCA/STU/2026/001',
        skillId: 'skill-comp-001',
        evidenceType: 'PORTFOLIO',
        sourceType: 'LAB',
        sourceId: 'bad-weight-1',
        title: 'Invalid Weight Evidence',
        score: 80,
        maxScore: 100,
        weight: 0,
      }),
    (err: unknown) => err instanceof SkillsServiceError && err.statusCode === 400
  );

  // Deactivate skill -> rejects new evidence (400)
  skillsMasteryService.toggleSkillActive('skill-comp-002', false);
  assert.throws(
    () =>
      skillsMasteryService.recordSkillEvidence(studentAmina, {
        studentRegNo: 'HCA/STU/2026/001',
        skillId: 'skill-comp-002',
        evidenceType: 'PORTFOLIO',
        sourceType: 'LAB',
        sourceId: 'inactive-1',
        title: 'Inactive Skill Attempt',
        score: 80,
        maxScore: 100,
      }),
    (err: unknown) => err instanceof SkillsServiceError && err.statusCode === 400
  );
  skillsMasteryService.toggleSkillActive('skill-comp-002', true);

  // Student submits evidence -> status SUBMITTED, NOT_ASSESSED mastery until ACCEPTED
  const firstSubmit = skillsMasteryService.recordSkillEvidence(studentAmina, {
    studentRegNo: 'HCA/STU/2026/001',
    skillId: 'skill-comp-001',
    evidenceType: 'PROJECT',
    sourceType: 'CAPSTONE_LAB',
    sourceId: 'lab-comp-01',
    title: 'Linux Permissions & Backup Tree',
    score: 90,
    maxScore: 100,
    weight: 3,
  });
  assert.equal(firstSubmit.deduplicated, false);
  assert.equal(firstSubmit.evidence.status, 'SUBMITTED');
  assert.equal(firstSubmit.studentSkill?.level, 'NOT_ASSESSED');
  assert.equal(firstSubmit.studentSkill?.masteryScore, 0);

  // Source-based idempotency returns same record without duplicating
  const dupSubmit = skillsMasteryService.recordSkillEvidence(studentAmina, {
    studentRegNo: 'HCA/STU/2026/001',
    skillId: 'skill-comp-001',
    evidenceType: 'PROJECT',
    sourceType: 'CAPSTONE_LAB',
    sourceId: 'lab-comp-01',
    title: 'Linux Permissions & Backup Tree',
    score: 90,
    maxScore: 100,
  });
  assert.equal(dupSubmit.deduplicated, true);
  assert.equal(dupSubmit.evidence.id, firstSubmit.evidence.id);

  // Student self-review blocked (403)
  assert.throws(
    () =>
      skillsMasteryService.reviewSkillEvidence(studentAmina, firstSubmit.evidence.id, {
        decision: 'ACCEPTED',
      }),
    (err: unknown) => err instanceof SkillsServiceError && err.statusCode === 403
  );

  // Staff submitting evidence cannot review their own submission (403)
  const staffSubmitted = skillsMasteryService.recordSkillEvidence(lecturerActor, {
    studentRegNo: 'HCA/STU/2026/001',
    skillId: 'skill-comp-001',
    evidenceType: 'LECTURER_REVIEW',
    sourceType: 'OBS',
    sourceId: 'obs-01',
    title: 'Lab Observation',
    score: 60,
    maxScore: 100,
    autoAccept: false,
  });
  assert.throws(
    () =>
      skillsMasteryService.reviewSkillEvidence(lecturerActor, staffSubmitted.evidence.id, {
        decision: 'ACCEPTED',
      }),
    (err: unknown) => err instanceof SkillsServiceError && err.statusCode === 403
  );

  // Independent staff reviews: one ACCEPTED (90, w=3), one REJECTED (60, w=1) -> only ACCEPTED counts (90 -> EXPERT)
  const acceptedRes = skillsMasteryService.reviewSkillEvidence(hodActor, firstSubmit.evidence.id, {
    decision: 'ACCEPTED',
    reviewNote: 'Verified clean backup tree and permissions.',
  });
  assert.equal(acceptedRes.studentSkill.masteryScore, 90);
  assert.equal(acceptedRes.studentSkill.level, 'EXPERT');
  assert.equal(acceptedRes.studentSkill.acceptedEvidenceCount, 1);

  const rejectedRes = skillsMasteryService.reviewSkillEvidence(hodActor, staffSubmitted.evidence.id, {
    decision: 'REJECTED',
    reviewNote: 'Missing signed lab log attachment.',
  });
  assert.equal(rejectedRes.studentSkill.masteryScore, 90);
  assert.equal(rejectedRes.studentSkill.acceptedEvidenceCount, 1);

  // Student cannot view another student's Skills Passport (403)
  assert.throws(
    () => skillsMasteryService.getStudentSkillsPassport(studentAmina, 'HCA/STU/2026/014'),
    (err: unknown) => err instanceof SkillsServiceError && err.statusCode === 403
  );

  const passport = skillsMasteryService.getStudentSkillsPassport(studentAmina, 'HCA/STU/2026/001');
  assert.equal(passport.studentRegNo, 'HCA/STU/2026/001');
  assert.ok(passport.summary.acceptedEvidenceCount >= 3);
  assert.ok(passport.auditLogs.length >= 2);
});

test('2. Objective Marking, Deterministic Paper Snapshots, Practical DMS Validation & Supervisor Termination', () => {
  // Objective marking types
  assert.equal(
    markObjectiveAnswer(
      { id: 'q1', questionType: 'SINGLE_CHOICE_MCQ', marks: 5, correctAnswerKey: 'SUM' },
      'sum'
    ).score,
    5
  );
  assert.equal(
    markObjectiveAnswer(
      { id: 'q2', questionType: 'TRUE_FALSE', marks: 2, correctAnswerKey: 'True' },
      'TRUE'
    ).score,
    2
  );
  // Multiple response partial + negative marking: 2 expected (4 marks -> 2 each), 1 correct + 1 wrong with penalty 1 -> 1 mark
  const multiPartial = markObjectiveAnswer(
    {
      id: 'q3',
      questionType: 'MULTIPLE_RESPONSE_MCQ',
      marks: 4,
      correctAnswerKey: '',
      correctAnswers: ['TCP', 'HTTP'],
    },
    ['TCP', 'UDP'],
    { partialMarking: true, negativePenaltyPerWrong: 1 }
  );
  assert.equal(multiPartial.score, 1);
  assert.equal(multiPartial.isCorrect, false);

  assert.equal(
    markObjectiveAnswer(
      {
        id: 'q4',
        questionType: 'SPELLING_LANGUAGE',
        marks: 3,
        correctAnswerKey: 'Colour',
        acceptedSpellings: ['Color'],
      },
      'color'
    ).score,
    3
  );
  assert.equal(
    markObjectiveAnswer(
      { id: 'q5', questionType: 'SHORT_ANSWER', marks: 4, correctAnswerKey: '', correctAnswers: ['DHCP', 'Dynamic Host Configuration Protocol'] },
      'DHCP'
    ).score,
    4
  );
  assert.equal(
    markObjectiveAnswer(
      { id: 'q6', questionType: 'FILL_IN_BLANKS', marks: 2, correctAnswerKey: '443' },
      '443'
    ).score,
    2
  );
  assert.equal(
    markObjectiveAnswer(
      { id: 'q7', questionType: 'NUMERICAL', marks: 5, correctAnswerKey: '3.14', numericalTolerance: 0.02 },
      3.15
    ).score,
    5
  );
  assert.equal(
    markObjectiveAnswer(
      { id: 'q7b', questionType: 'NUMERICAL', marks: 5, correctAnswerKey: '3.14', numericalTolerance: 0.02 },
      3.5
    ).score,
    0
  );
  assert.equal(
    markObjectiveAnswer(
      {
        id: 'q8',
        questionType: 'MATCHING',
        marks: 4,
        correctAnswerKey: '',
        matchingPairs: [
          { left: 'HTTP', right: '80' },
          { left: 'SSH', right: '22' },
        ],
      },
      { HTTP: '80', SSH: '22' }
    ).score,
    4
  );
  assert.equal(
    markObjectiveAnswer(
      { id: 'q9', questionType: 'ORDERING', marks: 3, correctAnswerKey: '', orderingItems: ['Plan', 'Build', 'Test'] },
      ['Plan', 'Build', 'Test']
    ).score,
    3
  );

  // Subjective types NEVER auto-graded
  for (const subjType of ['ESSAY', 'PRACTICAL_TASK', 'PROGRAMMING_CODE', 'PRONUNCIATION_AUDIO'] as const) {
    const res = markObjectiveAnswer({ id: `sub-${subjType}`, questionType: subjType, marks: 20, correctAnswerKey: '' }, 'some text');
    assert.equal(res.autoGraded, false);
    assert.equal(res.requiresHumanMarking, true);
    assert.equal(res.score, null);
  }

  // Deterministic paper snapshot strips answer keys
  const snap1 = examEngineExtensionsService.buildCandidatePaper(studentAmina, {
    paperId: 'paper-icdl-m04',
    attemptKey: 'ATT-SNAP-001',
  });
  const snap2 = examEngineExtensionsService.buildCandidatePaper(studentAmina, {
    paperId: 'paper-icdl-m04',
    attemptKey: 'ATT-SNAP-001',
  });
  assert.deepEqual(
    snap1.questions.map((q) => ({ id: q.id, options: q.options })),
    snap2.questions.map((q) => ({ id: q.id, options: q.options }))
  );
  for (const q of snap1.questions) {
    const raw = q as Record<string, unknown>;
    assert.equal('correctAnswerKey' in raw, false);
    assert.equal('correctAnswers' in raw, false);
    assert.equal('acceptedSpellings' in raw, false);
    assert.equal('matchingPairs' in raw, false);
  }

  // Practical DMS submission checks
  const db = getDb();
  const baseDoc = db.documents[0];
  db.documents.push(
    {
      ...baseDoc,
      id: 'doc-test-amina-xlsx',
      referenceNumber: 'HCA/DOC/TEST/001',
      title: 'Amina Spreadsheet Deliverable',
      originalFileName: 'amina_workbook.xlsx',
      fileSizeBytes: 512000,
      scanStatus: 'VERIFIED_CLEAN',
      ownerId: studentAmina.id,
      createdById: studentAmina.id,
      relatedStudentOrStaffId: studentAmina.registrationNumber,
    },
    {
      ...baseDoc,
      id: 'doc-test-quarantined',
      referenceNumber: 'HCA/DOC/TEST/002',
      title: 'Quarantined File',
      originalFileName: 'bad_macro.xlsx',
      fileSizeBytes: 1024,
      scanStatus: 'QUARANTINED',
      ownerId: studentAmina.id,
      createdById: studentAmina.id,
      relatedStudentOrStaffId: studentAmina.registrationNumber,
    },
    {
      ...baseDoc,
      id: 'doc-test-brian-exe',
      referenceNumber: 'HCA/DOC/TEST/003',
      title: 'Brian Executable',
      originalFileName: 'payload.exe',
      fileSizeBytes: 2048,
      scanStatus: 'VERIFIED_CLEAN',
      ownerId: studentBrian.id,
      createdById: studentBrian.id,
      relatedStudentOrStaffId: studentBrian.registrationNumber,
    }
  );
  saveDb(db);

  // Ownership violation -> 403
  assert.throws(
    () =>
      examEngineExtensionsService.submitPracticalTask(studentAmina, {
        examSessionId: 'isess-001',
        questionId: 'prac-q1',
        documentId: 'doc-test-brian-exe',
      }),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 403
  );

  // Quarantined file -> 400
  assert.throws(
    () =>
      examEngineExtensionsService.submitPracticalTask(studentAmina, {
        examSessionId: 'isess-001',
        questionId: 'prac-q1',
        documentId: 'doc-test-quarantined',
      }),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 400
  );

  // Disallowed extension -> 400
  assert.throws(
    () =>
      examEngineExtensionsService.submitPracticalTask(studentBrian, {
        examSessionId: 'isess-001',
        questionId: 'prac-q1',
        documentId: 'doc-test-brian-exe',
      }),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 400
  );

  // Oversized check -> 400
  assert.throws(
    () =>
      examEngineExtensionsService.submitPracticalTask(studentAmina, {
        examSessionId: 'isess-001',
        questionId: 'prac-q1',
        documentId: 'doc-test-amina-xlsx',
        maxFileSizeBytes: 1000,
      }),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 400
  );

  // Valid submission + cap -> 409 on 2nd attempt
  const pracSub = examEngineExtensionsService.submitPracticalTask(studentAmina, {
    examSessionId: 'isess-001',
    questionId: 'prac-q1',
    documentId: 'doc-test-amina-xlsx',
  });
  assert.equal(pracSub.status, 'SUBMITTED');

  assert.throws(
    () =>
      examEngineExtensionsService.submitPracticalTask(studentAmina, {
        examSessionId: 'isess-001',
        questionId: 'prac-q1',
        documentId: 'doc-test-amina-xlsx',
      }),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 409
  );

  // Supervisor monitor & controlled termination
  const monitorBefore = examEngineExtensionsService.getSupervisorSessionMonitor('isess-001');
  assert.equal(monitorBefore.counts.REGISTERED, 3);
  assert.equal(monitorBefore.counts.ACTIVE, 2);

  assert.throws(
    () =>
      examEngineExtensionsService.terminateCandidateSessionControlled(
        examOfficerActor,
        'isess-001',
        'HCA/STU/2026/014',
        'short'
      ),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 400
  );

  const termRes = examEngineExtensionsService.terminateCandidateSessionControlled(
    examOfficerActor,
    'isess-001',
    'HCA/STU/2026/014',
    'Candidate persisted in opening prohibited terminal window after two warnings.'
  );
  assert.equal(termRes.status, 'TERMINATED');
  const monitorAfter = examEngineExtensionsService.getSupervisorSessionMonitor('isess-001');
  assert.equal(monitorAfter.counts.TERMINATED, 1);
  assert.ok(
    getDb().secureExamIncidents.some(
      (inc) => inc.id === termRes.incidentId && inc.status === 'CONFIRMED'
    )
  );
});

test('3. Rubrics, Multi-Round Marking, Moderation & Separation-of-Duties Result Release', () => {
  const rubric = examEngineExtensionsService.createMarkingRubric(examOfficerActor, {
    examId: 'ICT 204',
    title: 'ICT 204 Practical Rubric',
    criteria: [
      { label: 'Subnet Design', maxMarks: 30 },
      { label: 'ACL Security Rules', maxMarks: 28 },
    ],
  });
  assert.equal(rubric.maxMarks, 58);

  // Round 1 by lecturer (mrk-002 has objectiveScore=42, totalMarks=100, passMark=50)
  const r1 = examEngineExtensionsService.saveExamMark(lecturerActor, {
    markingSubmissionId: 'mrk-002',
    round: 'FIRST',
    manualScore: 30,
    feedback: 'Accurate CIDR calculations; ACL lacks explicit deny.',
    submitForApproval: true,
  });
  // Round 2 by HOD with > 5 variance
  const r2 = examEngineExtensionsService.saveExamMark(hodActor, {
    markingSubmissionId: 'mrk-002',
    round: 'SECOND',
    manualScore: 38,
    feedback: 'Re-evaluated partial credit on router interface summary.',
    submitForApproval: true,
  });
  assert.ok(r2.totalScore > r1.totalScore);

  const cmp = examEngineExtensionsService.compareMarkingRounds('mrk-002');
  assert.equal(cmp.variance, 8);
  assert.equal(cmp.requiresModeration, true);

  // Moderation requires >= 10 char reason
  assert.throws(
    () =>
      examEngineExtensionsService.moderateExamMark(hodActor, {
        markingRecordId: r1.id,
        outcome: 'ADJUSTED',
        adjustedTotalScore: 78,
        reason: 'too short',
      }),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 400
  );

  const mod = examEngineExtensionsService.moderateExamMark(hodActor, {
    markingRecordId: r1.id,
    outcome: 'ADJUSTED',
    adjustedTotalScore: 78,
    reason: 'Aligned first marking score with second marker consensus after script review.',
  });
  assert.equal(mod.record.totalScore, 78);

  // Separation of duties: lecturer cannot approve their own mark (403)
  assert.throws(
    () => examEngineExtensionsService.approveExamMark(lecturerActor, r1.id),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 403
  );

  // Result release blocked until approved (409)
  assert.throws(
    () => examEngineExtensionsService.releaseExamResult(examOfficerActor, 'mrk-002'),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 409
  );

  // Independent approver approves mark and result
  examEngineExtensionsService.approveExamMark(examOfficerActor, r1.id);
  const approvedDecision = examEngineExtensionsService.approveExamResult(examOfficerActor, 'mrk-002');
  assert.equal(approvedDecision.status, 'APPROVED');
  assert.equal(approvedDecision.finalScore, 78);

  // Separation of duties: marker (lecturer or HOD who marked r1/r2) CANNOT release their own marked result (403)
  assert.throws(
    () => examEngineExtensionsService.releaseExamResult(lecturerActor, 'mrk-002'),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 403
  );
  assert.throws(
    () => examEngineExtensionsService.releaseExamResult(hodActor, 'mrk-002'),
    (err: unknown) => err instanceof ExamEngineError && err.statusCode === 403
  );

  // Independent admin releases official result
  const released = examEngineExtensionsService.releaseExamResult(adminActor, 'mrk-002');
  assert.equal(released.status, 'RELEASED');
});

test('4. AI Assessment Studio enforces DRAFT-only questions, non-mutating marking suggestions, lecturer overrides, and resilient failure logging', async () => {
  setAIAssessmentProviderForTesting({
    providerName: 'MockGeminiTest',
    modelName: 'gemini-4-hydrogen-mock',
    async generateQuestionDrafts() {
      return [
        {
          title: 'XLOOKUP Range Lookup Behavior',
          prompt: 'Which XLOOKUP match mode performs an exact match by default?',
          questionType: 'SINGLE_CHOICE_MCQ',
          difficulty: 'MEDIUM',
          marks: 4,
          options: ['0 (Exact)', '-1 (Exact or smaller)', '1 (Exact or larger)', '2 (Wildcard)'],
          correctAnswerKey: '0 (Exact)',
          explanation: 'XLOOKUP defaults to match_mode 0 (exact match).',
        },
      ];
    },
    async suggestMarking() {
      return {
        suggestedScore: 36,
        suggestedFeedback: 'Good subnet masks; minor omission on default gateway.',
        confidenceScore: 88,
      };
    },
  });

  const genRes = await aiAssessmentService.generateQuestionDrafts(lecturerActor, {
    examBody: 'ICDL',
    moduleCode: 'ICDL-M04',
    topic: 'Lookup Functions',
    count: 1,
  });
  assert.equal(genRes.job.status, 'COMPLETED');
  assert.equal(genRes.questions[0].status, 'DRAFT');
  assert.equal(genRes.reviews[0].humanDecision, 'PENDING');

  // Suggest marking on mrk-002 -> updates aiDraftScore ONLY; manualScore remains 0
  const sugRes = await aiAssessmentService.suggestExamMark(lecturerActor, {
    markingSubmissionId: 'mrk-002',
    studentResponseText: 'Configured 192.168.10.0/26 and ACL permit rules.',
  });
  assert.equal(sugRes.job.status, 'COMPLETED');
  assert.equal(sugRes.review?.humanDecision, 'PENDING');
  const subAfterAi = getDb().certificationState.markingSubmissions.find((m) => m.id === 'mrk-002')!;
  assert.equal(subAfterAi.aiDraftScore, 36);
  assert.equal(subAfterAi.manualScore, 0);

  // Lecturer overrides AI suggestion via EDITED decision -> preserves override separately
  const editedReview = aiAssessmentService.decideAiReview(lecturerActor, sugRes.review!.id, {
    decision: 'EDITED',
    overrideScore: 31,
    overrideFeedback: 'Adjusted to 31 after verifying ACL syntax details.',
    reviewNote: 'Overrode AI draft by -5 marks.',
  });
  assert.equal(editedReview.humanDecision, 'EDITED');
  assert.equal(editedReview.suggestedScore, 36);
  assert.equal(editedReview.lecturerOverrideScore, 31);
  assert.equal(editedReview.lecturerOverrideFeedback, 'Adjusted to 31 after verifying ACL syntax details.');

  // Failing AI provider records FAILED job cleanly without crashing suggestExamMark
  setAIAssessmentProviderForTesting({
    providerName: 'FailingProvider',
    modelName: 'mock-fail',
    async generateQuestionDrafts() {
      throw new Error('Upstream rate limit');
    },
    async suggestMarking() {
      throw new Error('Upstream timeout');
    },
  });

  const failedSuggest = await aiAssessmentService.suggestExamMark(lecturerActor, {
    markingSubmissionId: 'mrk-002',
  });
  assert.equal(failedSuggest.job.status, 'FAILED');
  assert.equal(failedSuggest.review, null);
  assert.match(failedSuggest.job.errorMessage || '', /timeout/i);
});

test('5. Examination Analytics computes official-only metrics, difficulty, discrimination, turnaround & formula-safe CSV', () => {
  const overview = computeExamOverviewMetrics(
    [
      { attemptId: '1', studentRegNo: 'S1', examCode: 'M1', examTitle: 'M1', score: 80, maxScore: 100, passMark: 50, status: 'RELEASED' },
      { attemptId: '2', studentRegNo: 'S2', examCode: 'M1', examTitle: 'M1', score: 40, maxScore: 100, passMark: 50, status: 'APPROVED' },
      { attemptId: '3', studentRegNo: 'S3', examCode: 'M1', examTitle: 'M1', score: 10, maxScore: 100, passMark: 50, status: 'DRAFT' },
      { attemptId: '4', studentRegNo: 'S4', examCode: 'M1', examTitle: 'M1', score: 95, maxScore: 100, passMark: 50, status: 'AI_SUGGESTED' },
    ],
    4
  );
  assert.equal(overview.officialResultCount, 2);
  assert.equal(overview.excludedDraftCount, 2);
  assert.equal(overview.participationPct, 50);
  assert.equal(overview.passRatePct, 50);
  assert.equal(overview.averagePct, 60);

  // Difficulty index excludes unanswered by default
  const itemPool = [
    { questionId: 'q1', studentRegNo: 'S1', totalExamScore: 90, answered: true, isCorrect: true },
    { questionId: 'q1', studentRegNo: 'S2', totalExamScore: 80, answered: true, isCorrect: true },
    { questionId: 'q1', studentRegNo: 'S3', totalExamScore: 40, answered: true, isCorrect: false },
    { questionId: 'q1', studentRegNo: 'S4', totalExamScore: 30, answered: true, isCorrect: false },
    { questionId: 'q1', studentRegNo: 'S5', totalExamScore: 0, answered: false, isCorrect: false },
  ];
  const diffDefault = computeQuestionDifficultyIndex(itemPool, false);
  const diffWithUnanswered = computeQuestionDifficultyIndex(itemPool, true);
  assert.equal(diffDefault.sampleSize, 4);
  assert.equal(diffDefault.difficultyIndex, 0.5);
  assert.equal(diffWithUnanswered.sampleSize, 5);
  assert.equal(diffWithUnanswered.difficultyIndex, 0.4);

  // Discrimination upper 27% vs lower 27%
  const disc = computeItemDiscriminationIndex(itemPool);
  assert.equal(disc.groupSize, 1);
  assert.equal(disc.upperPct, 1);
  assert.equal(disc.lowerPct, 0);
  assert.equal(disc.discriminationIndex, 1);
  assert.equal(disc.quality, 'GOOD_DISCRIMINATION');

  // Marking turnaround hours
  const turn = computeMarkingTurnaroundHours([
    { submittedAt: '2026-11-18T10:00:00.000Z', approvedAt: '2026-11-18T16:00:00.000Z' },
    { submittedAt: '2026-11-18T10:00:00.000Z', approvedAt: '2026-11-19T10:00:00.000Z' },
  ]);
  assert.equal(turn.averageHours, 15);
  assert.equal(turn.maxHours, 24);

  // Formula-safe CSV cell sanitization
  assert.equal(csvFormulaSafeCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(csvFormulaSafeCell('+1+1'), `"'+1+1"`);
  assert.equal(csvFormulaSafeCell('-SUM(A1:A2)'), `"'-SUM(A1:A2)"`);
  assert.equal(csvFormulaSafeCell('@HYPERLINK'), `"'@HYPERLINK"`);

  // Student readiness + analytics store summary
  const stuPerf = academicAnalyticsService.getStudentPerformanceSummary('HCA/STU/2026/001');
  assert.equal(stuPerf.officialExamsTaken, 1);
  assert.equal(stuPerf.averagePercentage, 84);
  assert.ok(stuPerf.strengths.length === 1);

  const csvExport = academicAnalyticsService.exportAnalyticsReport(adminActor, 'csv');
  assert.match(csvExport.contentType, /text\/csv/);
  assert.ok(csvExport.body.includes('ICDL-M03'));
});

test('6. Academic Interventions & Privacy Boundary enforce deduplication, ownership, guardian consent & counselling isolation', async () => {
  // Seed low attendance to trigger warning & verify deduplication
  const db = getDb();
  db.attendanceSessions.push({
    id: 'attsess-warn-test',
    sessionCode: 'ATT-TEST-01',
    unitCode: 'ICDL-M04',
    unitTitle: 'Spreadsheets',
    programmeName: 'ICDL',
    campusName: 'Nairobi Main Campus',
    room: 'Lab 01',
    lecturerId: lecturerActor.id,
    lecturerName: lecturerActor.fullName,
    date: '2026-11-20',
    startTime: '08:00',
    endTime: '10:00',
    status: 'CLOSED',
    qrToken: 'qr-test',
    qrExpiresAt: '2026-11-20T10:00:00.000Z',
    records: [
      {
        id: 'attrec-1',
        studentRegNo: 'HCA/STU/2026/014',
        studentName: 'Brian Kipkorir',
        status: 'ABSENT',
        markedAt: '2026-11-20T08:15:00.000Z',
        markedByName: lecturerActor.fullName,
      },
    ],
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  } as any);
  saveDb(db);

  const eval1 = academicInterventionsService.evaluateEarlyWarnings({ periodKey: '2026-T3' });
  assert.ok(eval1.createdCount >= 1);
  const eval2 = academicInterventionsService.evaluateEarlyWarnings({ periodKey: '2026-T3' });
  assert.equal(eval2.createdCount, 0);
  assert.ok(eval2.deduplicatedSkippedCount >= 1);

  // Confidential counselling payload rejected (403)
  assert.throws(
    () =>
      academicInterventionsService.createReferral(lecturerActor, {
        studentRegNo: 'HCA/STU/2026/014',
        unitCode: 'ICDL-M04',
        reasonCategory: 'ATTENDANCE',
        summary: 'Missed multiple practical spreadsheet labs.',
        counsellingNotes: 'Private health counseling note should never enter here.',
      }),
    (err: unknown) => err instanceof InterventionError && err.statusCode === 403
  );

  // Referral -> HOD review -> Plan + Activity -> Student completion -> Review
  const referral = academicInterventionsService.createReferral(lecturerActor, {
    studentRegNo: 'HCA/STU/2026/014',
    unitCode: 'ICDL-M04',
    reasonCategory: 'ATTENDANCE',
    summary: 'Missed practical lab workshops and requires structured spreadsheet catch-up.',
  });
  academicInterventionsService.reviewReferral(hodActor, referral.id, {
    status: 'ASSIGNED',
    assignedAdvisorId: lecturerActor.id,
    assignedAdvisorName: lecturerActor.fullName,
    decisionNote: 'Approved for weekly lab remedial check-in.',
  });
  const planRes = academicInterventionsService.createInterventionPlan(hodActor, {
    referralId: referral.id,
    title: 'ICDL-M04 Catch-Up Plan',
    academicGoal: 'Complete practical workbook and attend next 4 sessions.',
    targetDate: '2026-12-10',
    activities: [
      {
        title: 'Submit Catch-Up Pivot Workbook',
        instructions: 'Upload via DMS and mark complete.',
        dueDate: '2026-12-05',
      },
    ],
  });
  const actId = planRes.activities[0].id;

  // Another student cannot complete Brian's activity (403)
  assert.throws(
    () =>
      academicInterventionsService.completeInterventionActivity(studentAmina, actId, {
        studentCompletionNote: 'Wrong student',
      }),
    (err: unknown) => err instanceof InterventionError && err.statusCode === 403
  );

  // Student cannot attach another student's DMS document (403)
  const docDb = getDb();
  docDb.documents.push({
    ...docDb.documents[0],
    id: 'doc-test-amina-only',
    title: 'Amina Private Note',
    ownerId: studentAmina.id,
    createdById: studentAmina.id,
    relatedStudentOrStaffId: studentAmina.registrationNumber,
  });
  saveDb(docDb);

  assert.throws(
    () =>
      academicInterventionsService.completeInterventionActivity(studentBrian, actId, {
        documentId: 'doc-test-amina-only',
        studentCompletionNote: 'Attempted unauthorized doc',
      }),
    (err: unknown) => err instanceof InterventionError && err.statusCode === 403
  );

  const completedAct = academicInterventionsService.completeInterventionActivity(studentBrian, actId, {
    studentCompletionNote: 'Completed all pivot tasks in Lab 01.',
  });
  assert.equal(completedAct.status, 'COMPLETED');

  // Guardian summary requires verified link + consent (403 without consent)
  assert.throws(
    () =>
      academicInterventionsService.getParentInterventionSummary(
        {
          id: 'par-001',
          fullName: 'Parent Guardian',
          role: 'PARENT',
          guardianStudentRegNos: ['HCA/STU/2026/014'],
          guardianConsentVerified: false,
        },
        'HCA/STU/2026/014'
      ),
    (err: unknown) => err instanceof InterventionError && err.statusCode === 403
  );

  const parentSummary = academicInterventionsService.getParentInterventionSummary(
    {
      id: 'par-001',
      fullName: 'Parent Guardian',
      role: 'PARENT',
      guardianStudentRegNos: ['HCA/STU/2026/014'],
      guardianConsentVerified: true,
    },
    'HCA/STU/2026/014'
  );
  assert.equal(parentSummary.studentRegNo, 'HCA/STU/2026/014');
  assert.ok(parentSummary.completedActivitiesCount >= 1);

  // HTTP Router integration tests across all 5 modules
  const app = express();
  app.use(express.json());
  app.use('/api/skills', skillsRoutes);
  app.use('/api/exam-engine', examEngineExtensionsRoutes);
  app.use('/api/ai-assessment', aiAssessmentRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/interventions', interventionsRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = typeof addr === 'object' && addr ? `http://127.0.0.1:${addr.port}` : '';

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
  const lecturerCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-lecturer-kamau',
    role: 'LECTURER',
    iat: Date.now(),
  })}`;

  try {
    // Unauthenticated blocked (401)
    assert.equal((await fetch(`${baseUrl}/api/skills/catalogue`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/analytics/students/me`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/interventions/me`)).status, 401);

    // Librarian lacks analytics/skills-review/ai permissions -> 403
    assert.equal(
      (await fetch(`${baseUrl}/api/analytics/exams/overview`, { headers: { Cookie: librarianCookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/skills/evidence`, { headers: { Cookie: librarianCookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/ai-assessment/jobs`, { headers: { Cookie: librarianCookie } })).status,
      403
    );

    // Counselling endpoint strictly isolated -> 403 even for ADMIN
    const counselRes = await fetch(`${baseUrl}/api/interventions/counselling/notes`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(counselRes.status, 403);

    // Lecturer cannot release exam results -> 403
    const lecReleaseRes = await fetch(`${baseUrl}/api/exam-engine/results/mrk-001/release`, {
      method: 'POST',
      headers: { Cookie: lecturerCookie },
    });
    assert.equal(lecReleaseRes.status, 403);

    // Admin analytics overview & CSV export succeed -> 200
    const ovRes = await fetch(`${baseUrl}/api/analytics/exams/overview`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(ovRes.status, 200);

    const exportRes = await fetch(`${baseUrl}/api/analytics/export?format=csv`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(exportRes.status, 200);
    const csvText = await exportRes.text();
    assert.ok(csvText.includes('Exam Code'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('7. New & Updated Staff and Student UI Workspaces render cleanly via SSR without design violations', () => {
  const studioPanelHtml = renderToStaticMarkup(
    React.createElement(SkillsAndMarkingExtensionsPanel, {
      userRole: 'ADMIN',
      userName: 'Grace Nyambura',
      markings: [{ id: 'mrk-001', studentRegNo: 'HCA/STU/2026/001', examTitle: 'ICDL Word Processing' }],
    })
  );
  assertCleanMarkup(studioPanelHtml, 'SkillsAndMarkingExtensionsPanel');

  const analyticsHtml = renderToStaticMarkup(React.createElement(AcademicAnalyticsWorkspace, {}));
  assertCleanMarkup(analyticsHtml, 'AcademicAnalyticsWorkspace');

  const interventionsHtml = renderToStaticMarkup(React.createElement(AcademicInterventionWorkspace, {}));
  assertCleanMarkup(interventionsHtml, 'AcademicInterventionWorkspace');

  const adminSkillsHtml = renderToStaticMarkup(
    React.createElement(AdminCertificationWorkspace, {
      initialTab: 'skills-studio',
      userRole: 'ADMIN',
      userName: 'Grace Nyambura',
    })
  );
  assertCleanMarkup(adminSkillsHtml, 'AdminCertificationWorkspace(skills-studio)');

  const invigHtml = renderToStaticMarkup(React.createElement(InvigilatorPortalWorkspace, {}));
  assertCleanMarkup(invigHtml, 'InvigilatorPortalWorkspace');

  const candSuccessHtml = renderToStaticMarkup(
    React.createElement(CandidateCertificationPortal, { initialTab: 'success-plan' })
  );
  assertCleanMarkup(candSuccessHtml, 'CandidateCertificationPortal(success-plan)');

  const candExamsHtml = renderToStaticMarkup(
    React.createElement(CandidateCertificationPortal, { initialTab: 'examinations' })
  );
  assertCleanMarkup(candExamsHtml, 'CandidateCertificationPortal(examinations)');

  const passportHtml = renderToStaticMarkup(
    React.createElement(CandidateMultiBodyViews, { view: 'skills-passport' })
  );
  assertCleanMarkup(passportHtml, 'CandidateMultiBodyViews(skills-passport)');
});
