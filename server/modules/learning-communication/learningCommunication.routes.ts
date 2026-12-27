import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import {
  acknowledgeAlert,
  addAssessmentQuestion,
  addDiscussionReply,
  addLearningMaterial,
  assignPhysicalExamSeat,
  createAlert,
  createAssessment,
  createConversation,
  createCourse,
  createCourseLesson,
  createDiscussion,
  createPhysicalClassroom,
  createPhysicalExamVenue,
  createPhysicalSession,
  createVirtualSession,
  editOrDeleteMessage,
  getAssessmentDetail,
  getDiscussionReplies,
  getLearningCommunicationSummary,
  joinVirtualSession,
  listAlerts,
  listAssessments,
  listConversationMessages,
  listConversations,
  listCourses,
  listCourseWorkspace,
  listDiscussions,
  listPhysicalClassrooms,
  listPhysicalExamVenues,
  markAttemptByLecturer,
  markConversationRead,
  moderateAndPublishAssessment,
  moderateDiscussion,
  publishAlert,
  recordCourseAttendance,
  reportDiscussion,
  requestAttemptAppeal,
  resolvePortalActor,
  searchChatDirectory,
  sendChatMessage,
  startOrResumeAttempt,
  submitAssessmentAttempt,
  toggleDiscussionReaction,
  toggleMessageReaction,
  toggleVerifyReplyAnswer,
  updateConversationPrefs,
  voteDiscussionPoll,
} from './learningCommunication.service.ts';
import { buildUnifiedCourseWorkspace } from '../lms/course-workspace.service.ts';

const router = Router();
router.use(requirePortalAuth);

function handleError(res: Response, err: unknown): void {
  const pgCode =
    (err as { code?: unknown; cause?: { code?: unknown } } | null)?.code ??
    (err as { cause?: { code?: unknown } } | null)?.cause?.code;
  if (pgCode === '42P01' || (err as { code?: unknown } | null)?.code === 'SCHEMA_NOT_SYNCED') {
    res.status(503).json({
      success: false,
      code: 'SCHEMA_NOT_SYNCED',
      error: 'Learning & Communication database tables have not been provisioned yet.',
    });
    return;
  }
  const status =
    typeof (err as { statusCode?: number })?.statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : 500;
  const message = err instanceof Error ? err.message : 'Request failed.';
  res.status(status).json({ success: false, error: message });
}

function getActorOrFail(req: Request, res: Response) {
  const actor = resolvePortalActor(req);
  if (!actor) {
    res.status(401).json({ success: false, error: 'Authentication required.' });
    return null;
  }
  return actor;
}

// ---------------------------------------------------------------------------
// SUMMARY & DIRECTORY
// ---------------------------------------------------------------------------
router.get('/summary', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await getLearningCommunicationSummary(actor);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/directory', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await searchChatDirectory(actor, String(req.query.q ?? ''));
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

// ---------------------------------------------------------------------------
// 1. DISCUSSION CENTRE
// ---------------------------------------------------------------------------
router.get('/discussions', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listDiscussions(actor, {
      courseId: req.query.courseId ? String(req.query.courseId) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
      query: req.query.q ? String(req.query.q) : undefined,
    });
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/discussions', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createDiscussion(actor, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/discussions/:discussionId/replies', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await getDiscussionReplies(actor, req.params.discussionId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/discussions/:discussionId/replies', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await addDiscussionReply(
      actor,
      req.params.discussionId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/discussions/replies/:replyId/verify', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await toggleVerifyReplyAnswer(actor, req.params.replyId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/discussions/:discussionId/moderate', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await moderateDiscussion(
      actor,
      req.params.discussionId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/discussions/:discussionId/vote', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await voteDiscussionPoll(
      actor,
      req.params.discussionId,
      String((req.body as { optionId?: unknown })?.optionId ?? '')
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/discussions/:discussionId/react', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const data = await toggleDiscussionReaction(
      actor,
      req.params.discussionId,
      body.reactionType,
      body.replyId
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/discussions/:discussionId/report', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await reportDiscussion(
      actor,
      req.params.discussionId,
      (req.body as { reason?: unknown })?.reason
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

// ---------------------------------------------------------------------------
// 2. LEARNING CENTRE (ONLINE, PHYSICAL & HYBRID)
// ---------------------------------------------------------------------------
router.get('/learning/courses', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listCourses(actor);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/learning/courses', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createCourse(actor, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/learning/courses/:courseId', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listCourseWorkspace(actor, req.params.courseId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/learning/courses/:courseId/unified-workspace', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await buildUnifiedCourseWorkspace(actor, req.params.courseId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/learning/courses/:courseId/lessons', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createCourseLesson(
      actor,
      req.params.courseId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/learning/courses/:courseId/materials', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await addLearningMaterial(
      actor,
      req.params.courseId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/learning/courses/:courseId/virtual-sessions', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createVirtualSession(
      actor,
      req.params.courseId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/learning/virtual-sessions/:sessionId/join', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await joinVirtualSession(actor, req.params.sessionId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/learning/classrooms', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listPhysicalClassrooms(actor);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/learning/classrooms', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createPhysicalClassroom(actor, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/learning/courses/:courseId/physical-sessions', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createPhysicalSession(
      actor,
      req.params.courseId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/learning/courses/:courseId/attendance', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await recordCourseAttendance(
      actor,
      req.params.courseId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

// ---------------------------------------------------------------------------
// 3. EXAMINATION CENTRE (ONLINE, PHYSICAL & MANAGEMENT)
// ---------------------------------------------------------------------------
router.get('/exams', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listAssessments(
      actor,
      req.query.courseId ? String(req.query.courseId) : undefined
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createAssessment(actor, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/exams/venues', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listPhysicalExamVenues(actor);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/venues', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createPhysicalExamVenue(actor, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/exams/:assessmentId', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await getAssessmentDetail(actor, req.params.assessmentId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/:assessmentId/questions', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await addAssessmentQuestion(
      actor,
      req.params.assessmentId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/:assessmentId/start', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await startOrResumeAttempt(actor, req.params.assessmentId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/attempts/:attemptId/submit', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await submitAssessmentAttempt(
      actor,
      req.params.attemptId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/attempts/:attemptId/mark', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await markAttemptByLecturer(
      actor,
      req.params.attemptId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/attempts/:attemptId/appeal', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await requestAttemptAppeal(
      actor,
      req.params.attemptId,
      (req.body as { reason?: unknown })?.reason
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/:assessmentId/moderate', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await moderateAndPublishAssessment(actor, req.params.assessmentId, 'MODERATE');
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/:assessmentId/publish-results', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await moderateAndPublishAssessment(actor, req.params.assessmentId, 'PUBLISH_RESULTS');
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/exams/:assessmentId/seating', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await assignPhysicalExamSeat(
      actor,
      req.params.assessmentId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

// ---------------------------------------------------------------------------
// 4. CHAT CENTRE
// ---------------------------------------------------------------------------
router.get('/chat/conversations', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listConversations(actor);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/chat/conversations', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createConversation(actor, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.get('/chat/conversations/:conversationId/messages', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listConversationMessages(
      actor,
      req.params.conversationId,
      req.query.q ? String(req.query.q) : undefined
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/chat/conversations/:conversationId/messages', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await sendChatMessage(
      actor,
      req.params.conversationId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/chat/conversations/:conversationId/read', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await markConversationRead(actor, req.params.conversationId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.patch('/chat/conversations/:conversationId/preferences', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await updateConversationPrefs(
      actor,
      req.params.conversationId,
      (req.body ?? {}) as Record<string, unknown>
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.patch('/chat/messages/:messageId', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await editOrDeleteMessage(
      actor,
      req.params.messageId,
      'EDIT',
      (req.body as { content?: unknown })?.content
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.delete('/chat/messages/:messageId', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await editOrDeleteMessage(actor, req.params.messageId, 'DELETE');
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/chat/messages/:messageId/report', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await editOrDeleteMessage(actor, req.params.messageId, 'REPORT');
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/chat/messages/:messageId/react', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await toggleMessageReaction(
      actor,
      req.params.messageId,
      (req.body as { reaction?: unknown })?.reaction
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

// ---------------------------------------------------------------------------
// 5 & 6. ALERTS CENTRE
// ---------------------------------------------------------------------------
router.get('/alerts', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await listAlerts(actor);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/alerts', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await createAlert(actor, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/alerts/:alertId/publish', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await publishAlert(actor, req.params.alertId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

router.post('/alerts/:alertId/acknowledge', async (req, res) => {
  const actor = getActorOrFail(req, res);
  if (!actor) return;
  try {
    const data = await acknowledgeAlert(actor, req.params.alertId);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

export default router;
