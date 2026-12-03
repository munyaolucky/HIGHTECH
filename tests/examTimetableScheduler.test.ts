import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    return nextLoad(url, context);
  },
});

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { isTransientPostgresError, withPgRetry } = await import('../src/db/index.ts');
const { getDb } = await import('../server/data/store.ts');
const { ExamTimetableHttpError, examTimetableService } = await import(
  '../server/modules/exams/timetable/examTimetable.service.ts'
);
const { default: ExamTimetableScheduler } = await import(
  '../src/modules/examination/ExamTimetableScheduler.tsx'
);
const { default: StakeholderPortalWorkspace } = await import(
  '../src/modules/portal/StakeholderPortalWorkspace.tsx'
);

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('withPgRetry classifies Cloud SQL Connection terminated unexpectedly as transient and retries cleanly', async () => {
  assert.equal(
    isTransientPostgresError(new Error('Connection terminated unexpectedly')),
    true
  );
  assert.equal(isTransientPostgresError({ code: '57P01', message: 'terminating connection' }), true);
  assert.equal(isTransientPostgresError(new Error('duplicate key value violates unique constraint')), false);

  let attempts = 0;
  const result = await withPgRetry(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error('Connection terminated unexpectedly');
      }
      return 'pg-recovered';
    },
    4,
    5
  );
  assert.equal(attempts, 3);
  assert.equal(result, 'pg-recovered');
});

test('examTimetableService generates conflict-free timetables, blocks 409 clashes on reassignment, and scopes published student schedules', async () => {
  const actor = {
    id: 'usr-exam-001',
    name: 'Dr. Test Exam Officer',
    role: 'EXAMINATIONS_OFFICER',
  };

  // Register custom student in two units so co-registration conflict edge is guaranteed
  await examTimetableService.registerStudentUnit(
    {
      studentRegNo: 'HCA/STU/2026/001',
      studentName: 'Amina Wanjiku Kamau',
      campusId: 'cmp-nairobi',
      unitCode: 'CSC 301',
      unitTitle: 'Data Structures & Algorithms',
      deliveryMode: 'WRITTEN_HALL',
      examBody: 'HI-TECH INTERNAL',
    },
    actor
  );
  await examTimetableService.registerStudentUnit(
    {
      studentRegNo: 'HCA/STU/2026/001',
      studentName: 'Amina Wanjiku Kamau',
      campusId: 'cmp-nairobi',
      unitCode: 'CSC 302',
      unitTitle: 'Database Architecture',
      deliveryMode: 'WRITTEN_HALL',
      examBody: 'HI-TECH INTERNAL',
    },
    actor
  );

  const run = await examTimetableService.generateTimetableRun(
    {
      title: 'Automated Verification Run',
      startDate: '2026-07-06',
      endDate: '2026-07-17',
      campusId: 'cmp-nairobi',
      deliveryFilter: 'BOTH',
      maxExamsPerStudentPerDay: 1,
      excludeWeekends: true,
      allowRelaxDailyCap: true,
    },
    actor
  );

  assert.equal(run.status, 'DRAFT');
  assert.ok(run.sessions.length >= 2);
  assert.equal(run.audit.studentConflictsDetected, 0);
  assert.equal(run.audit.venueConflictsDetected, 0);
  assert.equal(run.audit.invigilatorConflictsDetected, 0);

  // Confirm all sessions satisfy venue capacity >= registered candidates and matching campus/mode
  const venues = examTimetableService.listVenues();
  for (const s of run.sessions) {
    const venue = venues.find((v) => v.id === s.venueId);
    assert.ok(venue, `Missing venue ${s.venueId}`);
    assert.equal(venue.campusId, s.campusId);
    assert.equal(venue.venueType, s.deliveryMode);
    assert.ok(venue.capacity >= s.registeredCount);
  }

  // Attempt colliding manual move of CSC 302 into CSC 301's exact date + slot -> must throw 409
  const csc301 = run.sessions.find((s) => s.unitCode === 'CSC 301');
  const csc302 = run.sessions.find((s) => s.unitCode === 'CSC 302');
  assert.ok(csc301 && csc302);

  assert.throws(
    () =>
      examTimetableService.reassignSession(
        run.id,
        csc302.id,
        {
          examDate: csc301.examDate,
          slotId: csc301.slotId,
        },
        actor
      ),
    (err: unknown) => err instanceof ExamTimetableHttpError && err.statusCode === 409
  );

  // Publish timetable and verify student-scoped lookup only sees registered papers
  const published = examTimetableService.publishTimetableRun(run.id, actor);
  assert.equal(published.status, 'PUBLISHED');

  const aminaSchedule = examTimetableService.getPublishedScheduleForStudent('HCA/STU/2026/001');
  assert.equal(aminaSchedule.publishedRun?.id, run.id);
  assert.ok(aminaSchedule.papers.some((p) => p.unitCode === 'CSC 301'));
  assert.ok(aminaSchedule.papers.some((p) => p.unitCode === 'CSC 302'));

  const unrelatedSchedule = examTimetableService.getPublishedScheduleForStudent('HCA/STU/9999/999');
  assert.equal(unrelatedSchedule.papers.length, 0);

  // Export CSV succeeds cleanly
  const exported = examTimetableService.exportRunCsv(run.id);
  assert.ok(exported.csv.includes('CSC 301'));
  assert.ok(exported.fileName.endsWith('.csv'));
});

test('SSR render of ExamTimetableScheduler and StakeholderPortalWorkspace is clean without anti-patterns', () => {
  const schedulerHtml = renderToStaticMarkup(React.createElement(ExamTimetableScheduler));
  assert.equal(schedulerHtml.includes('animate-pulse'), false);
  assert.equal(/\sstyle="/i.test(schedulerHtml), false);

  for (const role of ['parent', 'alumni', 'employer', 'contractor', 'partner'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(StakeholderPortalWorkspace, {
        role,
        onNavigate: () => {},
        onLogout: () => {},
      })
    );
    assert.ok(html.includes('HI-TECH College Stakeholder Portal'));
    assert.equal(html.includes('animate-pulse'), false);
    assert.equal(html.includes('rounded-full'), false);
    assert.equal(html.includes('border-l-4'), false);
    assert.equal(/\sstyle="/i.test(html), false);
  }

  // Ensure store state initialized cleanly
  const store = getDb();
  assert.ok(store.examTimetableState && store.examTimetableState.venues.length >= 9);
});
