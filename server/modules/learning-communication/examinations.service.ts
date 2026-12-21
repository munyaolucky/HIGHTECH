import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  learningAssessmentAnswers,
  learningAssessmentAttempts,
  learningAssessmentQuestions,
  learningAssessments,
  learningCourses,
  physicalExamSeating,
  physicalExamVenues,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { recordLCAudit } from './learningCommunication.audit.ts';
import { ensureLearningCommunicationTables, getLCStoreSlice } from './learningCommunication.bootstrap.ts';
import {
  assertCourseMemberOrLecturer,
  isUserEnrolledOrAssignedCourse,
  resolveCourseParticipantUserIds,
} from './learningCommunication.enrolment.adapter.ts';
import { dispatchLCNotifications } from './learningCommunication.notifications.ts';
import {
  assertLCPermission,
  LCConflictError,
  LCForbiddenError,
  LCNotFoundError,
  LC_PERMISSIONS,
  type LCActor,
} from './learningCommunication.permissions.ts';
import {
  assertDateRange,
  enumValue,
  nonNegativeInteger,
  optionalId,
  optionalText,
  positiveInteger,
  requiredId,
  requiredText,
  safeUrl,
  validDate,
} from './learningCommunication.validation.ts';

const ASSESSMENT_TYPES = [
  'CAT',
  'ASSIGNMENT',
  'END_TERM',
  'SUPPLEMENTARY',
  'SPECIAL',
  'PRACTICAL',
  'EXTERNAL',
] as const;

const DELIVERY_MODES = ['ONLINE', 'PHYSICAL', 'HYBRID'] as const;

const QUESTION_TYPES = [
  'MCQ',
  'TRUE_FALSE',
  'SHORT_ANSWER',
  'LONG_ANSWER',
  'ESSAY',
  'MATCHING',
  'FILL_BLANK',
  'PRACTICAL',
  'PROGRAMMING',
  'IMAGE_BASED',
  'AUDIO_VIDEO',
] as const;

const OBJECTIVE_TYPES = new Set(['MCQ', 'TRUE_FALSE', 'FILL_BLANK']);

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export async function listAssessments(actor: LCActor, courseId?: string) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_VIEW);
  const rows = isPostgresConfigured()
    ? await (async () => {
        await ensureLearningCommunicationTables();
        return db.select().from(learningAssessments).orderBy(desc(learningAssessments.startsAt));
      })()
    : getLCStoreSlice().assessments;

  const visible = [];
  for (const a of rows) {
    const cId = String(a.courseId);
    if (courseId && cId !== courseId) continue;
    if (actor.role === 'STUDENT' && a.status === 'DRAFT') continue;
    const allowed = await isUserEnrolledOrAssignedCourse(actor, cId);
    if (allowed) visible.push(a);
  }
  return visible;
}

export async function createAssessment(actor: LCActor, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_CREATE);
  const courseId = requiredId(body.courseId, 'courseId');
  await assertCourseMemberOrLecturer(actor, courseId);

  const title = requiredText(body.title, 'Assessment title', 220);
  const description = optionalText(body.description, 2000) ?? '';
  const assessmentType = enumValue(body.assessmentType ?? 'CAT', ASSESSMENT_TYPES, 'Assessment type');
  const deliveryMode = enumValue(body.deliveryMode ?? 'ONLINE', DELIVERY_MODES, 'Delivery mode');
  const durationMinutes = positiveInteger(body.durationMinutes ?? 60, 'Duration minutes', 480);
  const totalMarks = positiveInteger(body.totalMarks ?? 30, 'Total marks', 500);
  const passMarks = nonNegativeInteger(body.passMarks ?? Math.ceil(totalMarks / 2), 'Pass marks', totalMarks);
  const startsAt = validDate(body.startsAt ?? new Date(), 'Assessment start time');
  const endsAt = validDate(body.endsAt ?? new Date(startsAt.getTime() + durationMinutes * 60000), 'Assessment end time');
  assertDateRange(startsAt, endsAt, 'Assessment window');

  const venueName = optionalText(body.venueName, 160);
  const invigilatorNames = optionalText(body.invigilatorNames, 300);
  const status = enumValue(body.status ?? 'PUBLISHED', ['DRAFT', 'PUBLISHED'] as const, 'Status');

  const id = `exm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  let record;
  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [inserted] = await db
      .insert(learningAssessments)
      .values({
        id,
        courseId,
        title,
        description,
        assessmentType,
        deliveryMode,
        durationMinutes,
        totalMarks,
        passMarks,
        randomizeQuestions: body.randomizeQuestions === undefined ? true : Boolean(body.randomizeQuestions),
        randomizeOptions: body.randomizeOptions === undefined ? true : Boolean(body.randomizeOptions),
        startsAt,
        endsAt,
        venueName,
        invigilatorNames,
        status,
        requireHumanApproval: true,
        createdByUserId: actor.userId,
        createdByName: actor.fullName,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    record = inserted;
  } else {
    const slice = getLCStoreSlice();
    record = {
      id,
      courseId,
      title,
      description,
      assessmentType,
      deliveryMode,
      durationMinutes,
      totalMarks,
      passMarks,
      randomizeQuestions: body.randomizeQuestions === undefined ? true : Boolean(body.randomizeQuestions),
      randomizeOptions: body.randomizeOptions === undefined ? true : Boolean(body.randomizeOptions),
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      venueName,
      invigilatorNames,
      status,
      requireHumanApproval: true,
      moderatedByUserId: null,
      moderatedByName: null,
      moderatedAt: null,
      createdByUserId: actor.userId,
      createdByName: actor.fullName,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    slice.assessments.unshift(record);
    saveDb(getDb());
  }

  await recordLCAudit({
    actor,
    module: 'EXAMINATION',
    action: 'ASSESSMENT_CREATED',
    entityType: 'learning_assessment',
    entityId: id,
    details: { courseId, assessmentType, deliveryMode, status },
  });

  if (status === 'PUBLISHED') {
    const participants = (await resolveCourseParticipantUserIds(courseId)).filter((u) => u !== actor.userId);
    if (participants.length > 0) {
      await dispatchLCNotifications({
        recipientUserIds: participants,
        category: 'ACADEMIC',
        priority: 'HIGH',
        title: `New ${assessmentType}: ${title}`,
        message: `${deliveryMode} assessment scheduled (${durationMinutes} mins, ${totalMarks} marks).`,
        senderName: actor.fullName,
      });
    }
  }
  return record;
}

export async function addAssessmentQuestion(actor: LCActor, assessmentId: string, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_CREATE);
  const questionType = enumValue(body.questionType ?? 'MCQ', QUESTION_TYPES, 'Question type');
  const prompt = requiredText(body.prompt, 'Question prompt', 4000);
  const options = Array.isArray(body.options)
    ? body.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 10)
    : [];
  const correctAnswer = optionalText(body.correctAnswer, 1000);
  const mediaUrl = safeUrl(body.mediaUrl, 'Media URL');
  const marks = positiveInteger(body.marks ?? 1, 'Marks', 200);
  const sortOrder = positiveInteger(body.sortOrder ?? 1, 'Sort order', 500);
  const id = `qst-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [assessment] = await db
      .select()
      .from(learningAssessments)
      .where(eq(learningAssessments.id, assessmentId))
      .limit(1);
    if (!assessment) throw new LCNotFoundError('Assessment not found.');
    await assertCourseMemberOrLecturer(actor, assessment.courseId);

    const [inserted] = await db
      .insert(learningAssessmentQuestions)
      .values({
        id,
        assessmentId,
        questionType,
        prompt,
        options,
        correctAnswer,
        mediaUrl,
        marks,
        sortOrder,
      })
      .returning();
    return inserted;
  }

  const slice = getLCStoreSlice();
  const assessment = slice.assessments.find((a) => a.id === assessmentId);
  if (!assessment) throw new LCNotFoundError('Assessment not found.');
  await assertCourseMemberOrLecturer(actor, String(assessment.courseId));

  const record = {
    id,
    assessmentId,
    questionType,
    prompt,
    options,
    correctAnswer,
    mediaUrl,
    marks,
    sortOrder,
    createdAt: new Date().toISOString(),
  };
  slice.assessmentQuestions.push(record);
  saveDb(getDb());
  return record;
}

export async function getAssessmentDetail(actor: LCActor, assessmentId: string) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_VIEW);

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [assessment] = await db
      .select()
      .from(learningAssessments)
      .where(eq(learningAssessments.id, assessmentId))
      .limit(1);
    if (!assessment) throw new LCNotFoundError('Assessment not found.');
    await assertCourseMemberOrLecturer(actor, assessment.courseId);

    let questions = await db
      .select()
      .from(learningAssessmentQuestions)
      .where(eq(learningAssessmentQuestions.assessmentId, assessmentId));

    const isStudent = actor.role === 'STUDENT';
    if (isStudent && assessment.randomizeQuestions) {
      questions = shuffleArray(questions);
    } else {
      questions = questions.sort((a, b) => a.sortOrder - b.sortOrder);
    }

    const sanitizedQuestions = questions.map((q) => {
      const opts = Array.isArray(q.options) ? [...(q.options as string[])] : [];
      const finalOpts = isStudent && assessment.randomizeOptions ? shuffleArray(opts) : opts;
      return {
        ...q,
        options: finalOpts,
        correctAnswer: !isStudent || assessment.status === 'RESULTS_RELEASED' ? q.correctAnswer : undefined,
      };
    });

    const attempts = (
      await db
        .select()
        .from(learningAssessmentAttempts)
        .where(eq(learningAssessmentAttempts.assessmentId, assessmentId))
    )
      .filter((att) => !isStudent || att.studentUserId === actor.userId)
      .map((att) => ({
        ...att,
        totalScore: !isStudent || att.status === 'PUBLISHED' ? att.totalScore : null,
        objectiveScore: !isStudent || att.status === 'PUBLISHED' ? att.objectiveScore : null,
        manualScore: !isStudent || att.status === 'PUBLISHED' ? att.manualScore : null,
      }));

    const seating = (
      await db
        .select()
        .from(physicalExamSeating)
        .where(eq(physicalExamSeating.assessmentId, assessmentId))
    ).filter((s) => !isStudent || s.studentUserId === actor.userId);

    return { assessment, questions: sanitizedQuestions, attempts, seating };
  }

  const slice = getLCStoreSlice();
  const assessment = slice.assessments.find((a) => a.id === assessmentId);
  if (!assessment) throw new LCNotFoundError('Assessment not found.');
  await assertCourseMemberOrLecturer(actor, String(assessment.courseId));
  const isStudent = actor.role === 'STUDENT';

  let questions = slice.assessmentQuestions.filter((q) => q.assessmentId === assessmentId);
  if (isStudent && assessment.randomizeQuestions) {
    questions = shuffleArray(questions);
  }
  const sanitizedQuestions = questions.map((q) => {
    const opts = Array.isArray(q.options) ? [...(q.options as string[])] : [];
    const finalOpts = isStudent && assessment.randomizeOptions ? shuffleArray(opts) : opts;
    return {
      ...q,
      options: finalOpts,
      correctAnswer: !isStudent || assessment.status === 'RESULTS_RELEASED' ? q.correctAnswer : undefined,
    };
  });
  const attempts = slice.assessmentAttempts
    .filter((att) => att.assessmentId === assessmentId && (!isStudent || att.studentUserId === actor.userId))
    .map((att) => ({
      ...att,
      totalScore: !isStudent || att.status === 'PUBLISHED' ? att.totalScore : null,
    }));
  const seating = slice.physicalExamSeating.filter(
    (s) => s.assessmentId === assessmentId && (!isStudent || s.studentUserId === actor.userId)
  );

  return { assessment, questions: sanitizedQuestions, attempts, seating };
}

export async function startOrResumeAttempt(actor: LCActor, assessmentId: string) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_ATTEMPT, 'Only registered students can sit assessments.');

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [assessment] = await db
      .select()
      .from(learningAssessments)
      .where(eq(learningAssessments.id, assessmentId))
      .limit(1);
    if (!assessment) throw new LCNotFoundError('Assessment not found.');
    if (assessment.status === 'DRAFT') {
      throw new LCForbiddenError('This assessment has not been published.');
    }
    await assertCourseMemberOrLecturer(actor, assessment.courseId);

    const existingAttempts = await db
      .select()
      .from(learningAssessmentAttempts)
      .where(eq(learningAssessmentAttempts.assessmentId, assessmentId));
    const existing = existingAttempts.find((a) => a.studentUserId === actor.userId);
    if (existing) {
      if (existing.status === 'IN_PROGRESS') {
        const nextCount = existing.recoveryCount + 1;
        await db
          .update(learningAssessmentAttempts)
          .set({ lastHeartbeatAt: new Date(), recoveryCount: nextCount })
          .where(eq(learningAssessmentAttempts.id, existing.id));
        const savedAnswers = await db
          .select()
          .from(learningAssessmentAnswers)
          .where(eq(learningAssessmentAnswers.attemptId, existing.id));
        return { attempt: { ...existing, recoveryCount: nextCount }, savedAnswers };
      }
      return { attempt: existing, savedAnswers: [] };
    }

    const id = `attm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const [inserted] = await db
      .insert(learningAssessmentAttempts)
      .values({
        id,
        assessmentId,
        studentUserId: actor.userId,
        studentName: actor.fullName,
        studentRegNo: actor.registrationNumber ?? '',
        activityLogs: [{ event: 'ATTEMPT_STARTED', at: new Date().toISOString() }],
      })
      .returning();
    return { attempt: inserted, savedAnswers: [] };
  }

  const slice = getLCStoreSlice();
  const assessment = slice.assessments.find((a) => a.id === assessmentId);
  if (!assessment) throw new LCNotFoundError('Assessment not found.');
  await assertCourseMemberOrLecturer(actor, String(assessment.courseId));

  const existing = slice.assessmentAttempts.find(
    (a) => a.assessmentId === assessmentId && a.studentUserId === actor.userId
  );
  if (existing) {
    if (existing.status === 'IN_PROGRESS') {
      existing.recoveryCount = Number(existing.recoveryCount ?? 0) + 1;
      existing.lastHeartbeatAt = new Date().toISOString();
      saveDb(getDb());
    }
    const savedAnswers = slice.assessmentAnswers.filter((ans) => ans.attemptId === existing.id);
    return { attempt: existing, savedAnswers };
  }

  const record = {
    id: `attm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    assessmentId,
    studentUserId: actor.userId,
    studentName: actor.fullName,
    studentRegNo: actor.registrationNumber ?? '',
    startedAt: new Date().toISOString(),
    submittedAt: null,
    autoSubmitted: false,
    lastHeartbeatAt: new Date().toISOString(),
    recoveryCount: 0,
    activityLogs: [{ event: 'ATTEMPT_STARTED', at: new Date().toISOString() }],
    objectiveScore: null,
    manualScore: null,
    totalScore: null,
    status: 'IN_PROGRESS',
    markedByUserId: null,
    approvedByUserId: null,
    appealStatus: 'NONE',
    appealReason: null,
    createdAt: new Date().toISOString(),
  };
  slice.assessmentAttempts.push(record);
  saveDb(getDb());
  return { attempt: record, savedAnswers: [] };
}

export async function submitAssessmentAttempt(
  actor: LCActor,
  attemptId: string,
  body: Record<string, unknown>
) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_ATTEMPT);
  const autoSubmitted = Boolean(body.autoSubmitted);
  const rawAnswers = Array.isArray(body.answers) ? body.answers : [];

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [attempt] = await db
      .select()
      .from(learningAssessmentAttempts)
      .where(eq(learningAssessmentAttempts.id, attemptId))
      .limit(1);
    if (!attempt) throw new LCNotFoundError('Attempt not found.');
    if (attempt.studentUserId !== actor.userId) {
      throw new LCForbiddenError('You can only submit your own assessment attempt.');
    }
    if (attempt.status !== 'IN_PROGRESS') {
      throw new LCConflictError('Attempt has already been submitted.');
    }

    const questions = await db
      .select()
      .from(learningAssessmentQuestions)
      .where(eq(learningAssessmentQuestions.assessmentId, attempt.assessmentId));
    const questionMap = new Map(questions.map((q) => [q.id, q]));

    let objectiveScore = 0;
    let needsManual = false;

    for (const q of questions) {
      if (!OBJECTIVE_TYPES.has(q.questionType)) {
        needsManual = true;
      }
    }

    await db.delete(learningAssessmentAnswers).where(eq(learningAssessmentAnswers.attemptId, attemptId));

    for (const ans of rawAnswers) {
      if (!ans || typeof ans !== 'object') continue;
      const rec = ans as Record<string, unknown>;
      const qId = requiredId(rec.questionId, 'questionId');
      const question = questionMap.get(qId);
      if (!question) continue;

      const selectedOption = optionalText(rec.selectedOption, 500);
      const responseText = optionalText(rec.responseText, 12000);
      let marksAwarded: number | null = null;
      let humanReviewed = false;

      if (OBJECTIVE_TYPES.has(question.questionType) && question.correctAnswer) {
        const candidate = (selectedOption ?? responseText ?? '').trim().toLowerCase();
        const expected = question.correctAnswer.trim().toLowerCase();
        marksAwarded = candidate === expected ? question.marks : 0;
        objectiveScore += marksAwarded;
        humanReviewed = true;
      }

      await db.insert(learningAssessmentAnswers).values({
        id: `ans-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        attemptId,
        questionId: qId,
        responseText,
        selectedOption,
        marksAwarded,
        humanReviewed,
      });
    }

    const nextStatus = needsManual ? 'SUBMITTED' : 'MARKED';
    const [updated] = await db
      .update(learningAssessmentAttempts)
      .set({
        submittedAt: new Date(),
        autoSubmitted,
        objectiveScore,
        manualScore: needsManual ? null : 0,
        totalScore: needsManual ? null : objectiveScore,
        status: nextStatus,
      })
      .where(eq(learningAssessmentAttempts.id, attemptId))
      .returning();

    return updated;
  }

  const slice = getLCStoreSlice();
  const attempt = slice.assessmentAttempts.find((a) => a.id === attemptId);
  if (!attempt) throw new LCNotFoundError('Attempt not found.');
  if (attempt.studentUserId !== actor.userId) {
    throw new LCForbiddenError('You can only submit your own assessment attempt.');
  }
  if (attempt.status !== 'IN_PROGRESS') {
    throw new LCConflictError('Attempt has already been submitted.');
  }

  const questions = slice.assessmentQuestions.filter((q) => q.assessmentId === attempt.assessmentId);
  const questionMap = new Map(questions.map((q) => [String(q.id), q]));
  let objectiveScore = 0;
  let needsManual = false;
  for (const q of questions) {
    if (!OBJECTIVE_TYPES.has(String(q.questionType))) needsManual = true;
  }

  slice.assessmentAnswers = slice.assessmentAnswers.filter((a) => a.attemptId !== attemptId);
  for (const ans of rawAnswers) {
    if (!ans || typeof ans !== 'object') continue;
    const rec = ans as Record<string, unknown>;
    const qId = requiredId(rec.questionId, 'questionId');
    const question = questionMap.get(qId);
    if (!question) continue;

    const selectedOption = optionalText(rec.selectedOption, 500);
    const responseText = optionalText(rec.responseText, 12000);
    let marksAwarded: number | null = null;
    let humanReviewed = false;
    if (OBJECTIVE_TYPES.has(String(question.questionType)) && question.correctAnswer) {
      const candidate = (selectedOption ?? responseText ?? '').trim().toLowerCase();
      const expected = String(question.correctAnswer).trim().toLowerCase();
      marksAwarded = candidate === expected ? Number(question.marks ?? 1) : 0;
      objectiveScore += marksAwarded;
      humanReviewed = true;
    }
    slice.assessmentAnswers.push({
      id: `ans-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      attemptId,
      questionId: qId,
      responseText,
      selectedOption,
      marksAwarded,
      lecturerFeedback: null,
      aiSuggestedMarks: null,
      aiDraftFeedback: null,
      humanReviewed,
    });
  }

  attempt.submittedAt = new Date().toISOString();
  attempt.autoSubmitted = autoSubmitted;
  attempt.objectiveScore = objectiveScore;
  attempt.manualScore = needsManual ? null : 0;
  attempt.totalScore = needsManual ? null : objectiveScore;
  attempt.status = needsManual ? 'SUBMITTED' : 'MARKED';
  saveDb(getDb());
  return attempt;
}

export async function markAttemptByLecturer(
  actor: LCActor,
  attemptId: string,
  body: Record<string, unknown>
) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_MARK);
  const grades = Array.isArray(body.grades) ? body.grades : [];

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [attempt] = await db
      .select()
      .from(learningAssessmentAttempts)
      .where(eq(learningAssessmentAttempts.id, attemptId))
      .limit(1);
    if (!attempt) throw new LCNotFoundError('Attempt not found.');

    const answers = await db
      .select()
      .from(learningAssessmentAnswers)
      .where(eq(learningAssessmentAnswers.attemptId, attemptId));
    const questions = await db
      .select()
      .from(learningAssessmentQuestions)
      .where(eq(learningAssessmentQuestions.assessmentId, attempt.assessmentId));
    const qMap = new Map(questions.map((q) => [q.id, q]));

    for (const item of grades) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const answerId = requiredId(rec.answerId, 'answerId');
      const existingAns = answers.find((a) => a.id === answerId);
      if (!existingAns) continue;
      const q = qMap.get(existingAns.questionId);
      const maxMarks = q ? q.marks : 100;
      const marksAwarded = nonNegativeInteger(rec.marksAwarded ?? 0, 'Marks awarded', maxMarks);
      const lecturerFeedback = optionalText(rec.lecturerFeedback, 2000);
      await db
        .update(learningAssessmentAnswers)
        .set({
          marksAwarded,
          lecturerFeedback,
          humanReviewed: true,
        })
        .where(eq(learningAssessmentAnswers.id, answerId));
    }

    const updatedAnswers = await db
      .select()
      .from(learningAssessmentAnswers)
      .where(eq(learningAssessmentAnswers.attemptId, attemptId));
    const totalScore = updatedAnswers.reduce((sum, a) => sum + (a.marksAwarded ?? 0), 0);

    const [updated] = await db
      .update(learningAssessmentAttempts)
      .set({
        totalScore,
        manualScore: Math.max(0, totalScore - (attempt.objectiveScore ?? 0)),
        status: 'MARKED',
        markedByUserId: actor.userId,
      })
      .where(eq(learningAssessmentAttempts.id, attemptId))
      .returning();

    await recordLCAudit({
      actor,
      module: 'EXAMINATION',
      action: 'ATTEMPT_MARKED',
      entityType: 'learning_assessment_attempt',
      entityId: attemptId,
      details: { totalScore },
    });
    return updated;
  }

  const slice = getLCStoreSlice();
  const attempt = slice.assessmentAttempts.find((a) => a.id === attemptId);
  if (!attempt) throw new LCNotFoundError('Attempt not found.');
  for (const item of grades) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const ans = slice.assessmentAnswers.find((a) => a.id === rec.answerId && a.attemptId === attemptId);
    if (ans) {
      ans.marksAwarded = nonNegativeInteger(rec.marksAwarded ?? 0, 'Marks awarded', 200);
      ans.lecturerFeedback = optionalText(rec.lecturerFeedback, 2000);
      ans.humanReviewed = true;
    }
  }
  const ansList = slice.assessmentAnswers.filter((a) => a.attemptId === attemptId);
  const totalScore = ansList.reduce((sum, a) => sum + Number(a.marksAwarded ?? 0), 0);
  attempt.totalScore = totalScore;
  attempt.manualScore = Math.max(0, totalScore - Number(attempt.objectiveScore ?? 0));
  attempt.status = 'MARKED';
  attempt.markedByUserId = actor.userId;
  saveDb(getDb());
  return attempt;
}

export async function moderateAndPublishAssessment(
  actor: LCActor,
  assessmentId: string,
  action: 'MODERATE' | 'PUBLISH_RESULTS'
) {
  if (action === 'MODERATE') {
    assertLCPermission(actor, LC_PERMISSIONS.EXAM_MODERATE);
  } else {
    assertLCPermission(actor, LC_PERMISSIONS.EXAM_RESULTS_PUBLISH);
  }

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [assessment] = await db
      .select()
      .from(learningAssessments)
      .where(eq(learningAssessments.id, assessmentId))
      .limit(1);
    if (!assessment) throw new LCNotFoundError('Assessment not found.');

    if (action === 'MODERATE') {
      const [updated] = await db
        .update(learningAssessments)
        .set({
          status: 'MODERATION_PENDING',
          moderatedByUserId: actor.userId,
          moderatedByName: actor.fullName,
          moderatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(learningAssessments.id, assessmentId))
        .returning();
      return updated;
    }

    if (assessment.requireHumanApproval && !assessment.moderatedByUserId) {
      throw new LCForbiddenError('Human moderation and lecturer approval are required before results can be published.');
    }

    const attempts = await db
      .select()
      .from(learningAssessmentAttempts)
      .where(eq(learningAssessmentAttempts.assessmentId, assessmentId));

    for (const att of attempts) {
      if (att.status === 'SUBMITTED') {
        throw new LCForbiddenError('All submitted scripts must be reviewed and marked before publishing results.');
      }
      await db
        .update(learningAssessmentAttempts)
        .set({ status: 'PUBLISHED', approvedByUserId: actor.userId })
        .where(eq(learningAssessmentAttempts.id, att.id));
    }

    const [updated] = await db
      .update(learningAssessments)
      .set({ status: 'RESULTS_RELEASED', updatedAt: new Date() })
      .where(eq(learningAssessments.id, assessmentId))
      .returning();

    const studentIds = attempts.map((a) => a.studentUserId);
    if (studentIds.length > 0) {
      await dispatchLCNotifications({
        recipientUserIds: studentIds,
        category: 'ACADEMIC',
        priority: 'HIGH',
        title: `Results published: ${assessment.title}`,
        message: 'Your moderated assessment results are now available in the Examination Centre.',
        senderName: actor.fullName,
      });
    }
    return updated;
  }

  const slice = getLCStoreSlice();
  const assessment = slice.assessments.find((a) => a.id === assessmentId);
  if (!assessment) throw new LCNotFoundError('Assessment not found.');
  if (action === 'MODERATE') {
    assessment.status = 'MODERATION_PENDING';
    assessment.moderatedByUserId = actor.userId;
    assessment.moderatedByName = actor.fullName;
    assessment.moderatedAt = new Date().toISOString();
    saveDb(getDb());
    return assessment;
  }
  if (assessment.requireHumanApproval && !assessment.moderatedByUserId) {
    throw new LCForbiddenError('Human moderation and approval are required before results can be published.');
  }
  for (const att of slice.assessmentAttempts.filter((a) => a.assessmentId === assessmentId)) {
    att.status = 'PUBLISHED';
    att.approvedByUserId = actor.userId;
  }
  assessment.status = 'RESULTS_RELEASED';
  saveDb(getDb());
  return assessment;
}

export async function listPhysicalExamVenues(actor: LCActor) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_VIEW);
  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    return db.select().from(physicalExamVenues);
  }
  return getLCStoreSlice().physicalExamVenues;
}

export async function createPhysicalExamVenue(actor: LCActor, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_VENUE_MANAGE);
  const code = requiredText(body.code, 'Venue code', 40).toUpperCase();
  const name = requiredText(body.name, 'Venue name', 140);
  const campusId = optionalId(body.campusId) ?? actor.campusId ?? 'cmp-nairobi';
  const capacity = positiveInteger(body.capacity ?? 60, 'Capacity', 2000);
  const invigilatorName = optionalText(body.invigilatorName, 140);
  const paperTrackingCode = optionalText(body.paperTrackingCode, 80);
  const id = `evn-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [inserted] = await db
      .insert(physicalExamVenues)
      .values({
        id,
        code,
        name,
        campusId,
        capacity,
        invigilatorUserId: optionalId(body.invigilatorUserId),
        invigilatorName,
        paperTrackingCode,
      })
      .returning();
    return inserted;
  }

  const slice = getLCStoreSlice();
  const record = {
    id,
    code,
    name,
    campusId,
    capacity,
    invigilatorUserId: optionalId(body.invigilatorUserId),
    invigilatorName,
    paperTrackingCode,
    bookletCountIssued: 0,
    bookletCountReturned: 0,
  };
  slice.physicalExamVenues.push(record);
  saveDb(getDb());
  return record;
}

export async function assignPhysicalExamSeat(actor: LCActor, assessmentId: string, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_VENUE_MANAGE);
  const venueId = requiredId(body.venueId, 'venueId');
  const studentUserId = requiredId(body.studentUserId, 'studentUserId');
  const studentName = requiredText(body.studentName, 'Student name', 140);
  const studentRegNo = optionalText(body.studentRegNo, 60) ?? '';
  const seatNumber = requiredText(body.seatNumber, 'Seat number', 30);
  const specialArrangementNote = optionalText(body.specialArrangementNote, 400);
  const bookletSerial = optionalText(body.bookletSerial, 60);
  const attendanceStatus = enumValue(
    body.attendanceStatus ?? 'REGISTERED',
    ['REGISTERED', 'PRESENT', 'ABSENT', 'SPECIAL_ARRANGEMENT'] as const,
    'Attendance status'
  );
  const id = `seat-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [inserted] = await db
      .insert(physicalExamSeating)
      .values({
        id,
        assessmentId,
        venueId,
        studentUserId,
        studentName,
        studentRegNo,
        seatNumber,
        attendanceStatus,
        bookletSerial,
        specialArrangementNote,
        incidentNote: optionalText(body.incidentNote, 600),
      })
      .returning();
    return inserted;
  }

  const slice = getLCStoreSlice();
  const record = {
    id,
    assessmentId,
    venueId,
    studentUserId,
    studentName,
    studentRegNo,
    seatNumber,
    attendanceStatus,
    bookletSerial,
    specialArrangementNote,
    incidentNote: optionalText(body.incidentNote, 600),
  };
  slice.physicalExamSeating.push(record);
  saveDb(getDb());
  return record;
}

export async function requestAttemptAppeal(actor: LCActor, attemptId: string, reason: unknown) {
  assertLCPermission(actor, LC_PERMISSIONS.EXAM_ATTEMPT);
  const cleanReason = requiredText(reason, 'Appeal reason', 1000);

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [attempt] = await db
      .select()
      .from(learningAssessmentAttempts)
      .where(eq(learningAssessmentAttempts.id, attemptId))
      .limit(1);
    if (!attempt) throw new LCNotFoundError('Attempt not found.');
    if (attempt.studentUserId !== actor.userId) {
      throw new LCForbiddenError('You can only appeal your own assessment attempt.');
    }
    const [updated] = await db
      .update(learningAssessmentAttempts)
      .set({ appealStatus: 'REQUESTED', appealReason: cleanReason })
      .where(eq(learningAssessmentAttempts.id, attemptId))
      .returning();
    return updated;
  }

  const slice = getLCStoreSlice();
  const attempt = slice.assessmentAttempts.find((a) => a.id === attemptId);
  if (!attempt) throw new LCNotFoundError('Attempt not found.');
  if (attempt.studentUserId !== actor.userId) {
    throw new LCForbiddenError('You can only appeal your own assessment attempt.');
  }
  attempt.appealStatus = 'REQUESTED';
  attempt.appealReason = cleanReason;
  saveDb(getDb());
  return attempt;
}
