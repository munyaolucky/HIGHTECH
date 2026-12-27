import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, before } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (/\.(css|jpg|jpeg|png|webp|svg|woff|woff2)$/i.test(url)) {
      return { format: 'module', shortCircuit: true, source: 'export default "/mock-asset.jpg";' };
    }
    return nextLoad(url, context);
  },
});

const savedEnv = {
  CLOUD_SQL_CONNECTION_NAME: process.env.CLOUD_SQL_CONNECTION_NAME,
  SQL_HOST: process.env.SQL_HOST,
  SQL_USER: process.env.SQL_USER,
  SQL_DB_NAME: process.env.SQL_DB_NAME,
};

// Force isolated local store testing so tests never write into production PostgreSQL.
delete process.env.CLOUD_SQL_CONNECTION_NAME;
delete process.env.SQL_HOST;

const dbFilePath = path.resolve(process.cwd(), '.data', 'hitech-portal-db.json');
let hadDbFileBefore = false;
let dbFileBackup = '';

before(() => {
  hadDbFileBefore = fs.existsSync(dbFilePath);
  if (hadDbFileBefore) {
    dbFileBackup = fs.readFileSync(dbFilePath, 'utf8');
  }
});

after(() => {
  if (hadDbFileBefore) {
    fs.writeFileSync(dbFilePath, dbFileBackup, 'utf8');
  } else if (fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
  if (savedEnv.CLOUD_SQL_CONNECTION_NAME !== undefined) {
    process.env.CLOUD_SQL_CONNECTION_NAME = savedEnv.CLOUD_SQL_CONNECTION_NAME;
  }
  if (savedEnv.SQL_HOST !== undefined) {
    process.env.SQL_HOST = savedEnv.SQL_HOST;
  }
  if (savedEnv.SQL_USER !== undefined) {
    process.env.SQL_USER = savedEnv.SQL_USER;
  }
  if (savedEnv.SQL_DB_NAME !== undefined) {
    process.env.SQL_DB_NAME = savedEnv.SQL_DB_NAME;
  }
});

const {
  LC_PERMISSIONS,
  hasLCPermission,
  LCConflictError,
  LCForbiddenError,
} = await import('../server/modules/learning-communication/learningCommunication.permissions.ts');
const {
  assertDateRange,
  requiredText,
  safeUrl,
} = await import('../server/modules/learning-communication/learningCommunication.validation.ts');
const { getDb, saveDb } = await import('../server/data/store.ts');
const {
  createCourse,
  createCourseLesson,
  createPhysicalClassroom,
  createPhysicalSession,
} = await import('../server/modules/learning-communication/learning.service.ts');
const {
  addDiscussionReply,
  createDiscussion,
  getDiscussionReplies,
  listDiscussions,
  toggleVerifyReplyAnswer,
} = await import('../server/modules/learning-communication/discussions.service.ts');
const {
  addAssessmentQuestion,
  createAssessment,
  getAssessmentDetail,
  moderateAndPublishAssessment,
  startOrResumeAttempt,
  submitAssessmentAttempt,
} = await import('../server/modules/learning-communication/examinations.service.ts');
const {
  createConversation,
  listConversationMessages,
} = await import('../server/modules/learning-communication/chat.service.ts');
const {
  acknowledgeAlert,
  createAlert,
  listAlerts,
  publishAlert,
} = await import('../server/modules/learning-communication/alerts.service.ts');
const { default: LearningCommunicationHub } = await import(
  '../src/modules/learning-communication/LearningCommunicationHub.tsx'
);

const LECTURER_ACTOR = {
  userId: 'lc-test-lecturer-1',
  uid: 'lc-test-lecturer-1',
  fullName: 'Dr. Test Lecturer',
  email: 'lecturer.lc.test@hitech.ac.ke',
  role: 'LECTURER',
  campusId: 'Nairobi Main Campus',
  departmentId: 'Computing & Informatics',
  registrationNumber: 'HCA/LEC/LC01',
};

const STUDENT_ACTOR = {
  userId: 'lc-test-student-1',
  uid: 'lc-test-student-1',
  fullName: 'Learner One',
  email: 'learner1.lc.test@students.hitech.ac.ke',
  role: 'STUDENT',
  campusId: 'Nairobi Main Campus',
  departmentId: 'Computing & Informatics',
  registrationNumber: 'HCA/STU/LC01',
};

const PEER_STUDENT_ACTOR = {
  userId: 'lc-test-student-2',
  uid: 'lc-test-student-2',
  fullName: 'Learner Two',
  email: 'learner2.lc.test@students.hitech.ac.ke',
  role: 'STUDENT',
  campusId: 'Nairobi Main Campus',
  departmentId: 'Computing & Informatics',
  registrationNumber: 'HCA/STU/LC02',
};

const OUTSIDER_ACTOR = {
  userId: 'lc-test-student-outsider',
  uid: 'lc-test-student-outsider',
  fullName: 'Outsider Student',
  email: 'outsider.lc.test@students.hitech.ac.ke',
  role: 'STUDENT',
  campusId: 'Nairobi Main Campus',
  departmentId: 'Business',
  registrationNumber: 'HCA/STU/LC99',
};

const PRINCIPAL_ACTOR = {
  userId: 'lc-test-principal-1',
  uid: 'lc-test-principal-1',
  fullName: 'College Principal',
  email: 'principal.lc.test@hitech.ac.ke',
  role: 'PRINCIPAL',
  campusId: 'Nairobi Main Campus',
  departmentId: 'Administration',
  registrationNumber: 'HCA/ADM/LC01',
};

function seedPortalTestUsers(): void {
  const db = getDb();
  const now = new Date().toISOString();

  if (!db.staffAccounts.some((s) => s.id === LECTURER_ACTOR.userId)) {
    db.staffAccounts.push({
      id: LECTURER_ACTOR.userId,
      employeeNumber: LECTURER_ACTOR.registrationNumber,
      fullName: LECTURER_ACTOR.fullName,
      email: LECTURER_ACTOR.email,
      phone: '+254700000001',
      officeLocation: 'Block B-204',
      bio: 'Senior Lecturer in Computer Science',
      role: 'LECTURER',
      roleTitle: 'Senior Lecturer',
      departmentId: 'dept-computing',
      department: 'Computing & Informatics',
      campusId: 'campus-main',
      campus: 'Nairobi Main Campus',
      allowedCampuses: ['Nairobi Main Campus'],
      permissions: [],
      documentPermissions: [],
      restrictedFrom: [],
      status: 'ACTIVE',
      updatedAt: now,
    });
  }

  for (const actor of [STUDENT_ACTOR, PEER_STUDENT_ACTOR]) {
    if (!db.studentAccounts.some((st) => st.id === actor.userId)) {
      const account = {
        id: actor.userId,
        admissionNumber: actor.registrationNumber,
        fullName: actor.fullName,
        email: actor.email,
        programme: 'Diploma in ICT',
        campusId: 'campus-main',
        campusName: 'Nairobi Main Campus',
        status: 'ACTIVE' as const,
        createdAt: now,
        createdById: LECTURER_ACTOR.userId,
        registeredUnits: ['CSC-399-MOD · Systems Moderation Check'],
      };
      db.studentAccounts.push(account as typeof db.studentAccounts[number]);
    }
  }
  saveDb(db);
}

test('LC role permissions enforce strict educational and administrative separation', () => {
  assert.equal(hasLCPermission('STUDENT', LC_PERMISSIONS.LEARNING_COURSE_MANAGE), false);
  assert.equal(hasLCPermission('STUDENT', LC_PERMISSIONS.EXAM_RESULTS_PUBLISH), false);
  assert.equal(hasLCPermission('STUDENT', LC_PERMISSIONS.ALERT_PUBLISH_EMERGENCY), false);
  assert.equal(hasLCPermission('STUDENT', LC_PERMISSIONS.DISCUSSION_CREATE), true);
  assert.equal(hasLCPermission('PARENT', LC_PERMISSIONS.CHAT_SEND), true);
  assert.equal(hasLCPermission('PARENT', LC_PERMISSIONS.EXAM_ATTEMPT), false);
  assert.equal(hasLCPermission('LECTURER', LC_PERMISSIONS.LEARNING_COURSE_MANAGE), true);
  assert.equal(hasLCPermission('LECTURER', LC_PERMISSIONS.DISCUSSION_VERIFY_ANSWER), true);
  assert.equal(hasLCPermission('PRINCIPAL', LC_PERMISSIONS.ALERT_PUBLISH_EMERGENCY), true);
});

test('LC validators reject unsafe URLs, empty text, and inverted date ranges', () => {
  assert.throws(() => safeUrl('javascript:alert(1)', 'Link'));
  assert.throws(() => safeUrl('data:text/html,<script>1</script>', 'Link'));
  assert.equal(safeUrl('https://meet.hitech.ac.ke/room-101', 'Link'), 'https://meet.hitech.ac.ke/room-101');
  assert.throws(() => requiredText('   ', 'Title'));
  assert.throws(() =>
    assertDateRange(new Date('2026-12-15T12:00:00Z'), new Date('2026-12-15T10:00:00Z'), 'Session')
  );
});

test('Learning Centre course creation, lessons, and physical room conflict detection', async () => {
  seedPortalTestUsers();

  const course = await createCourse(LECTURER_ACTOR, {
    code: 'CSC-305-TEST',
    title: 'Computer Networking & Protocols',
    programme: 'Diploma in ICT',
    department: 'Computing & Informatics',
    campus: 'Nairobi Main Campus',
    deliveryMode: 'HYBRID',
    lecturerUserId: LECTURER_ACTOR.userId,
    lecturerName: LECTURER_ACTOR.fullName,
  });

  assert.equal(course.code, 'CSC-305-TEST');

  const lesson = await createCourseLesson(LECTURER_ACTOR, String(course.id), {
    title: 'OSI Model & TCP/IP Framing',
    topicSummary: 'Covers physical links, MAC addressing, and IP routing',
    deliveryMode: 'HYBRID',
    durationMinutes: 90,
    isPublished: true,
  });
  assert.equal(lesson.isPublished, true);

  const room = await createPhysicalClassroom(LECTURER_ACTOR, {
    code: 'LAB-NET-A',
    name: 'Networking Lab A-LC',
    campusId: 'campus-main',
    roomType: 'COMPUTER_LAB',
    capacity: 40,
  });

  const firstSession = await createPhysicalSession(LECTURER_ACTOR, String(course.id), {
    classroomId: String(room.id),
    title: 'Packet Tracing Practical',
    sessionDate: '2026-12-20',
    startTime: '09:00',
    endTime: '11:00',
    topicCovered: 'Subnetting lab exercise',
  });
  assert.ok(firstSession.qrCheckinCode);

  await assert.rejects(
    () =>
      createPhysicalSession(LECTURER_ACTOR, String(course.id), {
        classroomId: String(room.id),
        title: 'Conflicting Class',
        sessionDate: '2026-12-20',
        startTime: '10:00',
        endTime: '12:00',
      }),
    (err: unknown) => err instanceof LCConflictError
  );
});

test('Discussion Centre masks anonymous authors for peers while preserving lecturer accountability & verification', async () => {
  seedPortalTestUsers();

  const discussion = await createDiscussion(STUDENT_ACTOR, {
    title: 'Subnetting broadcast address question',
    content: 'How do we calculate the broadcast address for /26 subnet masks?',
    category: 'QUESTION',
    isAnonymous: true,
  });

  const peerList = await listDiscussions(PEER_STUDENT_ACTOR, {});
  const peerView = peerList.find((d) => d.id === discussion.id);
  assert.ok(peerView);
  assert.equal(peerView.authorName, 'Anonymous Student');
  assert.equal(peerView.authorUserId, 'anonymous');

  const lecturerList = await listDiscussions(LECTURER_ACTOR, {});
  const lecturerView = lecturerList.find((d) => d.id === discussion.id);
  assert.ok(lecturerView);
  assert.equal(lecturerView.authorName, `${STUDENT_ACTOR.fullName} (Anonymous to peers)`);

  const reply = await addDiscussionReply(LECTURER_ACTOR, discussion.id, {
    content: 'Invert the host bits of the /26 mask and OR with the network address.',
  });

  await toggleVerifyReplyAnswer(LECTURER_ACTOR, reply.id);
  const replies = await getDiscussionReplies(PEER_STUDENT_ACTOR, discussion.id);
  assert.equal(replies.length, 1);
  assert.equal(replies[0].isVerifiedAnswer, true);
});

test('Examination Centre hides answers from students and enforces human moderation before publishing results', async () => {
  seedPortalTestUsers();

  const course = await createCourse(LECTURER_ACTOR, {
    code: 'CSC-399-MOD',
    title: 'Systems Moderation Check',
    programme: 'Diploma in ICT',
    department: 'Computing & Informatics',
    deliveryMode: 'ONLINE',
  });

  const assessment = await createAssessment(LECTURER_ACTOR, {
    courseId: String(course.id),
    title: 'Midterm CAT 1',
    assessmentType: 'CAT',
    deliveryMode: 'ONLINE',
    durationMinutes: 30,
    totalMarks: 10,
    passMarks: 5,
    startsAt: new Date(Date.now() - 60_000).toISOString(),
    endsAt: new Date(Date.now() + 3_600_000).toISOString(),
    status: 'PUBLISHED',
  });

  await addAssessmentQuestion(LECTURER_ACTOR, String(assessment.id), {
    questionType: 'MCQ',
    prompt: 'Which protocol operates at Layer 4 of the OSI model?',
    options: ['TCP', 'ARP', 'ICMP', 'Ethernet'],
    correctAnswer: 'TCP',
    marks: 10,
  });

  const studentDetail = await getAssessmentDetail(STUDENT_ACTOR, String(assessment.id));
  assert.equal(studentDetail.questions.length, 1);
  const firstQuestion = studentDetail.questions[0] as { id: string; correctAnswer?: unknown };
  assert.equal(firstQuestion.correctAnswer, undefined);

  const attemptState = await startOrResumeAttempt(STUDENT_ACTOR, String(assessment.id));
  const startedAttempt = attemptState.attempt as { id: string };
  const submission = await submitAssessmentAttempt(STUDENT_ACTOR, startedAttempt.id, {
    answers: [{ questionId: firstQuestion.id, responseText: 'TCP' }],
  });
  const submittedAttempt = submission as { totalScore?: number; objectiveScore?: number };
  assert.equal(submittedAttempt.objectiveScore, 10);

  // Attempting to publish before human moderation must fail!
  await assert.rejects(
    () => moderateAndPublishAssessment(LECTURER_ACTOR, String(assessment.id), 'PUBLISH_RESULTS'),
    (err: unknown) => err instanceof LCForbiddenError
  );

  await moderateAndPublishAssessment(LECTURER_ACTOR, String(assessment.id), 'MODERATE');
  const published = await moderateAndPublishAssessment(LECTURER_ACTOR, String(assessment.id), 'PUBLISH_RESULTS');
  assert.equal((published as { status: string }).status, 'RESULTS_RELEASED');

  // Unenrolled outsider student must be denied access to this unit's assessment
  await assert.rejects(
    () => getAssessmentDetail(OUTSIDER_ACTOR, String(assessment.id)),
    (err: unknown) => err instanceof LCForbiddenError
  );
});

test('Offline materials allowlist permits notes/PDFs/slides and strictly blocks exam papers & answer keys', async () => {
  const { isMaterialOfflineEligible } = await import('../server/modules/lms/course-workspace.service.ts');
  const { isOfflineEligibleMaterial } = await import('../src/modules/learning/services/offlineMaterials.ts');

  const cases = [
    { materialType: 'PDF', title: 'Week 1 Lecture Notes', fileUrl: 'https://cdn.college.ac.ke/notes/w1.pdf', expected: true },
    { materialType: 'SLIDES', title: 'OSI Model Slides', fileUrl: 'https://cdn.college.ac.ke/slides/osi.pptx', expected: true },
    { materialType: 'HANDOUT', title: 'Lab 2 Handout', fileUrl: 'https://cdn.college.ac.ke/handouts/lab2.pdf', expected: true },
    { materialType: 'VIDEO', title: 'Recorded Lecture', fileUrl: 'https://cdn.college.ac.ke/videos/l1.mp4', expected: false },
    { materialType: 'PDF', title: 'Final Exam Paper 2026', fileUrl: 'https://cdn.college.ac.ke/docs/final.pdf', expected: false },
    { materialType: 'PDF', title: 'CAT 1 Answer Key', fileUrl: 'https://cdn.college.ac.ke/docs/cat1.pdf', expected: false },
    { materialType: 'PDF', title: 'Marking Scheme', fileUrl: 'https://cdn.college.ac.ke/docs/scheme.pdf', expected: false },
    { materialType: 'PDF', title: 'Protected Exam', fileUrl: '/api/student/exam-pdfs/123', expected: false },
    { materialType: 'PDF', title: 'Bad Scheme', fileUrl: 'javascript:alert(1)', expected: false },
  ];

  for (const c of cases) {
    assert.equal(isOfflineEligibleMaterial(c), c.expected, `client check failed for ${c.title}`);
    if (!c.fileUrl.startsWith('javascript:')) {
      assert.equal(isMaterialOfflineEligible(c), c.expected, `server check failed for ${c.title}`);
    }
  }
});

test('Chat & Alerts enforce conversation membership and emergency broadcast roles', async () => {
  seedPortalTestUsers();

  const conv = await createConversation(LECTURER_ACTOR, {
    type: 'GROUP',
    title: 'Networking Project Group',
    participantUserIds: [STUDENT_ACTOR.userId],
  });
  const convId = String((conv as { id: string }).id);

  await assert.rejects(
    () => listConversationMessages(OUTSIDER_ACTOR, convId),
    (err: unknown) => err instanceof LCForbiddenError
  );

  await assert.rejects(
    () =>
      createAlert(STUDENT_ACTOR, {
        title: 'Unauthorized Alert',
        message: 'Students cannot issue institutional alerts',
        severity: 'CRITICAL',
      }),
    (err: unknown) => err instanceof LCForbiddenError
  );

  const alert = await createAlert(PRINCIPAL_ACTOR, {
    title: 'Scheduled Power Maintenance',
    message: 'Main campus West wing maintenance starts at 6:00 PM.',
    severity: 'HIGH',
    targetScope: 'ALL',
    status: 'DRAFT',
  });

  const published = await publishAlert(PRINCIPAL_ACTOR, String(alert.id));
  assert.equal(published.status, 'PUBLISHED');

  const ack = await acknowledgeAlert(STUDENT_ACTOR, String(alert.id));
  assert.equal(ack.acknowledged, true);

  const visibleAlerts = await listAlerts(STUDENT_ACTOR);
  const matched = visibleAlerts.find((a) => a.id === alert.id);
  assert.ok(matched);
  assert.equal(matched.acknowledgedByMe, true);
});

test('LearningCommunicationHub renders clean accessible markup without anti-patterns', () => {
  const html = renderToStaticMarkup(
    React.createElement(LearningCommunicationHub, { initialTab: 'discussions' })
  );
  assert.ok(html.length > 0);
  assert.ok(html.includes('Learning &amp; Communication'));
  assert.ok(!html.includes('animate-pulse'));
  assert.ok(!html.includes('border-l-4'));
  assert.ok(!/style="/i.test(html));
});
