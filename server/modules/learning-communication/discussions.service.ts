import crypto from 'node:crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  academicDiscussionPollVotes,
  academicDiscussionReactions,
  academicDiscussionReplies,
  academicDiscussions,
  learningCourses,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { recordLCAudit } from './learningCommunication.audit.ts';
import { ensureLearningCommunicationTables, getLCStoreSlice } from './learningCommunication.bootstrap.ts';
import {
  assertCourseMemberOrLecturer,
  resolveCourseParticipantUserIds,
} from './learningCommunication.enrolment.adapter.ts';
import { dispatchLCNotifications } from './learningCommunication.notifications.ts';
import {
  assertLCPermission,
  LCForbiddenError,
  LCNotFoundError,
  LC_PERMISSIONS,
  hasLCPermission,
  type LCActor,
} from './learningCommunication.permissions.ts';
import { lcSocketHub } from './learningCommunication.socket.ts';
import {
  enumValue,
  optionalId,
  optionalText,
  requiredId,
  requiredText,
  sanitizeAttachments,
} from './learningCommunication.validation.ts';

const DISCUSSION_CATEGORIES = ['COURSE', 'CLASS', 'GENERAL', 'QUESTION', 'PROJECT', 'GROUP'] as const;
const REACTION_TYPES = ['LIKE', 'HELPFUL', 'INSIGHTFUL', 'SUPPORT'] as const;

export interface PollOptionItem {
  id: string;
  label: string;
  votes: number;
}

export interface DiscussionView {
  id: string;
  courseId: string | null;
  courseCode?: string | null;
  departmentId: string | null;
  authorUserId: string;
  authorName: string;
  authorRole: string;
  title: string;
  content: string;
  category: string;
  isAnonymous: boolean;
  isPinned: boolean;
  isClosed: boolean;
  isHidden: boolean;
  isReported: boolean;
  reportCount: number;
  pollQuestion: string | null;
  pollOptions: PollOptionItem[];
  myPollVoteOptionId: string | null;
  attachments: Array<{ name: string; url: string; mimeType: string; sizeBytes?: number }>;
  participationMarks: number;
  repliesCount: number;
  reactionCounts: Record<string, number>;
  myReactions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ReplyView {
  id: string;
  discussionId: string;
  parentReplyId: string | null;
  authorUserId: string;
  authorName: string;
  authorRole: string;
  content: string;
  isAnonymous: boolean;
  isVerifiedAnswer: boolean;
  verifiedByName: string | null;
  attachments: Array<{ name: string; url: string; mimeType: string; sizeBytes?: number }>;
  isHidden: boolean;
  isReported: boolean;
  reactionCounts: Record<string, number>;
  createdAt: string;
}

function maskAuthorName(authorName: string, authorUserId: string, isAnonymous: boolean, actor: LCActor): string {
  if (!isAnonymous) return authorName;
  if (authorUserId === actor.userId || hasLCPermission(actor.role, LC_PERMISSIONS.DISCUSSION_MODERATE)) {
    return `${authorName} (Anonymous to peers)`;
  }
  return 'Anonymous Student';
}

export async function listDiscussions(
  actor: LCActor,
  filters?: { courseId?: string; category?: string; query?: string }
): Promise<DiscussionView[]> {
  assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_VIEW);
  const q = String(filters?.query ?? '').trim().toLowerCase();
  const canModerate = hasLCPermission(actor.role, LC_PERMISSIONS.DISCUSSION_MODERATE);

  if (filters?.courseId) {
    await assertCourseMemberOrLecturer(actor, filters.courseId);
  }

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const rows = await db
      .select()
      .from(academicDiscussions)
      .orderBy(desc(academicDiscussions.isPinned), desc(academicDiscussions.createdAt))
      .limit(120);

    const courses = await db.select().from(learningCourses);
    const courseMap = new Map(courses.map((c) => [c.id, c.code]));

    const visibleRows = [];
    for (const row of rows) {
      if (row.isHidden && !canModerate && row.authorUserId !== actor.userId) continue;
      if (filters?.courseId && row.courseId !== filters.courseId) continue;
      if (filters?.category && filters.category !== 'ALL' && row.category !== filters.category) continue;
      if (q && !row.title.toLowerCase().includes(q) && !row.content.toLowerCase().includes(q)) continue;
      if (row.courseId) {
        try {
          await assertCourseMemberOrLecturer(actor, row.courseId);
        } catch {
          continue;
        }
      }
      visibleRows.push(row);
    }

    const ids = visibleRows.map((r) => r.id);
    const replies =
      ids.length > 0
        ? await db
            .select()
            .from(academicDiscussionReplies)
            .where(inArray(academicDiscussionReplies.discussionId, ids))
        : [];
    const reactions =
      ids.length > 0
        ? await db
            .select()
            .from(academicDiscussionReactions)
            .where(inArray(academicDiscussionReactions.discussionId, ids))
        : [];
    const votes =
      ids.length > 0
        ? await db
            .select()
            .from(academicDiscussionPollVotes)
            .where(inArray(academicDiscussionPollVotes.discussionId, ids))
        : [];

    return visibleRows.map((row) => {
      const discReplies = replies.filter((rp) => rp.discussionId === row.id && !rp.isHidden);
      const discReactions = reactions.filter((rc) => rc.discussionId === row.id && !rc.replyId);
      const discVotes = votes.filter((v) => v.discussionId === row.id);
      const rawOptions = Array.isArray(row.pollOptions) ? (row.pollOptions as PollOptionItem[]) : [];
      const pollOptions = rawOptions.map((opt) => ({
        id: opt.id,
        label: opt.label,
        votes: discVotes.filter((v) => v.optionId === opt.id).length,
      }));
      const myVote = discVotes.find((v) => v.userId === actor.userId)?.optionId ?? null;
      const reactionCounts: Record<string, number> = {};
      const myReactions: string[] = [];
      for (const rc of discReactions) {
        reactionCounts[rc.reactionType] = (reactionCounts[rc.reactionType] ?? 0) + 1;
        if (rc.userId === actor.userId) myReactions.push(rc.reactionType);
      }
      return {
        id: row.id,
        courseId: row.courseId,
        courseCode: row.courseId ? courseMap.get(row.courseId) ?? null : null,
        departmentId: row.departmentId,
        authorUserId: row.isAnonymous && !canModerate && row.authorUserId !== actor.userId ? 'anonymous' : row.authorUserId,
        authorName: maskAuthorName(row.authorName, row.authorUserId, row.isAnonymous, actor),
        authorRole: row.isAnonymous && !canModerate && row.authorUserId !== actor.userId ? 'STUDENT' : row.authorRole,
        title: row.title,
        content: row.content,
        category: row.category,
        isAnonymous: row.isAnonymous,
        isPinned: row.isPinned,
        isClosed: row.isClosed,
        isHidden: row.isHidden,
        isReported: row.isReported,
        reportCount: row.reportCount,
        pollQuestion: row.pollQuestion,
        pollOptions,
        myPollVoteOptionId: myVote,
        attachments: Array.isArray(row.attachments)
          ? (row.attachments as DiscussionView['attachments'])
          : [],
        participationMarks: row.participationMarks,
        repliesCount: discReplies.length,
        reactionCounts,
        myReactions,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    });
  }

  const slice = getLCStoreSlice();
  const courseMap = new Map(slice.courses.map((c) => [String(c.id), String(c.code)]));
  const results: DiscussionView[] = [];
  for (const raw of slice.discussions) {
    const isHidden = Boolean(raw.isHidden);
    const authorUserId = String(raw.authorUserId);
    if (isHidden && !canModerate && authorUserId !== actor.userId) continue;
    const courseId = (raw.courseId as string | null) ?? null;
    if (filters?.courseId && courseId !== filters.courseId) continue;
    if (filters?.category && filters.category !== 'ALL' && raw.category !== filters.category) continue;
    const title = String(raw.title ?? '');
    const content = String(raw.content ?? '');
    if (q && !title.toLowerCase().includes(q) && !content.toLowerCase().includes(q)) continue;
    if (courseId) {
      try {
        await assertCourseMemberOrLecturer(actor, courseId);
      } catch {
        continue;
      }
    }
    const id = String(raw.id);
    const discReplies = slice.discussionReplies.filter((r) => r.discussionId === id && !r.isHidden);
    const discReactions = slice.discussionReactions.filter((r) => r.discussionId === id && !r.replyId);
    const discVotes = slice.discussionPollVotes.filter((v) => v.discussionId === id);
    const rawOptions = Array.isArray(raw.pollOptions) ? (raw.pollOptions as PollOptionItem[]) : [];
    const pollOptions = rawOptions.map((opt) => ({
      id: opt.id,
      label: opt.label,
      votes: discVotes.filter((v) => v.optionId === opt.id).length,
    }));
    const myVote = (discVotes.find((v) => v.userId === actor.userId)?.optionId as string | undefined) ?? null;
    const reactionCounts: Record<string, number> = {};
    const myReactions: string[] = [];
    for (const rc of discReactions) {
      const rt = String(rc.reactionType);
      reactionCounts[rt] = (reactionCounts[rt] ?? 0) + 1;
      if (rc.userId === actor.userId) myReactions.push(rt);
    }
    const isAnon = Boolean(raw.isAnonymous);
    results.push({
      id,
      courseId,
      courseCode: courseId ? courseMap.get(courseId) ?? null : null,
      departmentId: (raw.departmentId as string | null) ?? null,
      authorUserId: isAnon && !canModerate && authorUserId !== actor.userId ? 'anonymous' : authorUserId,
      authorName: maskAuthorName(String(raw.authorName), authorUserId, isAnon, actor),
      authorRole: isAnon && !canModerate && authorUserId !== actor.userId ? 'STUDENT' : String(raw.authorRole),
      title,
      content,
      category: String(raw.category ?? 'COURSE'),
      isAnonymous: isAnon,
      isPinned: Boolean(raw.isPinned),
      isClosed: Boolean(raw.isClosed),
      isHidden,
      isReported: Boolean(raw.isReported),
      reportCount: Number(raw.reportCount ?? 0),
      pollQuestion: (raw.pollQuestion as string | null) ?? null,
      pollOptions,
      myPollVoteOptionId: myVote,
      attachments: Array.isArray(raw.attachments) ? (raw.attachments as DiscussionView['attachments']) : [],
      participationMarks: Number(raw.participationMarks ?? 0),
      repliesCount: discReplies.length,
      reactionCounts,
      myReactions,
      createdAt: String(raw.createdAt),
      updatedAt: String(raw.updatedAt),
    });
  }
  return results.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.createdAt.localeCompare(a.createdAt));
}

export async function createDiscussion(actor: LCActor, body: Record<string, unknown>): Promise<DiscussionView> {
  assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_CREATE);
  const title = requiredText(body.title, 'Discussion title', 240);
  const content = requiredText(body.content, 'Discussion content', 8000);
  const category = enumValue(body.category ?? 'COURSE', DISCUSSION_CATEGORIES, 'Category');
  const courseId = optionalId(body.courseId);
  const departmentId = optionalId(body.departmentId) ?? actor.departmentId;
  const isAnonymous = Boolean(body.isAnonymous) && (category === 'QUESTION' || category === 'COURSE' || category === 'CLASS');
  const pollQuestion = optionalText(body.pollQuestion, 300);
  const rawPollOptions = Array.isArray(body.pollOptions)
    ? body.pollOptions
        .map((opt, idx) => {
          const label = typeof opt === 'string' ? opt.trim() : typeof (opt as { label?: unknown })?.label === 'string' ? (opt as { label: string }).label.trim() : '';
          return label ? { id: `opt-${idx + 1}`, label: label.slice(0, 140), votes: 0 } : null;
        })
        .filter((x): x is PollOptionItem => Boolean(x))
        .slice(0, 8)
    : [];
  const attachments = sanitizeAttachments(body.attachments);

  if (courseId) {
    await assertCourseMemberOrLecturer(actor, courseId);
  }

  const id = `disc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    await db.insert(academicDiscussions).values({
      id,
      courseId,
      departmentId,
      authorUserId: actor.userId,
      authorName: actor.fullName,
      authorRole: actor.role,
      title,
      content,
      category,
      isAnonymous,
      pollQuestion: pollQuestion && rawPollOptions.length >= 2 ? pollQuestion : null,
      pollOptions: pollQuestion && rawPollOptions.length >= 2 ? rawPollOptions : [],
      attachments,
      createdAt: now,
      updatedAt: now,
    });
  } else {
    const slice = getLCStoreSlice();
    slice.discussions.unshift({
      id,
      courseId,
      departmentId,
      authorUserId: actor.userId,
      authorName: actor.fullName,
      authorRole: actor.role,
      title,
      content,
      category,
      isAnonymous,
      isPinned: false,
      isClosed: false,
      isHidden: false,
      isReported: false,
      reportCount: 0,
      pollQuestion: pollQuestion && rawPollOptions.length >= 2 ? pollQuestion : null,
      pollOptions: pollQuestion && rawPollOptions.length >= 2 ? rawPollOptions : [],
      attachments,
      participationMarks: 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
    saveDb(getDb());
  }

  await recordLCAudit({
    actor,
    module: 'DISCUSSION',
    action: 'DISCUSSION_CREATED',
    entityType: 'academic_discussion',
    entityId: id,
    details: { courseId, category, isAnonymous },
  });

  if (courseId) {
    const participantIds = (await resolveCourseParticipantUserIds(courseId)).filter((uid) => uid !== actor.userId);
    if (participantIds.length > 0) {
      await dispatchLCNotifications({
        recipientUserIds: participantIds,
        category: 'ACADEMIC',
        title: `New course discussion: ${title}`,
        message: `${isAnonymous ? 'A course participant' : actor.fullName} started a ${category.toLowerCase()} discussion.`,
        senderName: actor.fullName,
      });
    }
    lcSocketHub.broadcastToCourse(courseId, { type: 'discussion:new', discussionId: id, courseId, title });
  }

  const [created] = await listDiscussions(actor, { courseId: courseId ?? undefined });
  return (
    created ?? {
      id,
      courseId,
      departmentId,
      authorUserId: actor.userId,
      authorName: actor.fullName,
      authorRole: actor.role,
      title,
      content,
      category,
      isAnonymous,
      isPinned: false,
      isClosed: false,
      isHidden: false,
      isReported: false,
      reportCount: 0,
      pollQuestion: pollQuestion ?? null,
      pollOptions: rawPollOptions,
      myPollVoteOptionId: null,
      attachments,
      participationMarks: 0,
      repliesCount: 0,
      reactionCounts: {},
      myReactions: [],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    }
  );
}

export async function getDiscussionReplies(actor: LCActor, discussionId: string): Promise<ReplyView[]> {
  assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_VIEW);
  const canModerate = hasLCPermission(actor.role, LC_PERMISSIONS.DISCUSSION_MODERATE);

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [disc] = await db
      .select()
      .from(academicDiscussions)
      .where(eq(academicDiscussions.id, discussionId))
      .limit(1);
    if (!disc) throw new LCNotFoundError('Discussion not found.');
    if (disc.courseId) await assertCourseMemberOrLecturer(actor, disc.courseId);

    const rows = await db
      .select()
      .from(academicDiscussionReplies)
      .where(eq(academicDiscussionReplies.discussionId, discussionId));
    const reactions = await db
      .select()
      .from(academicDiscussionReactions)
      .where(eq(academicDiscussionReactions.discussionId, discussionId));

    return rows
      .filter((r) => !r.isHidden || canModerate || r.authorUserId === actor.userId)
      .sort((a, b) => Number(b.isVerifiedAnswer) - Number(a.isVerifiedAnswer) || a.createdAt.getTime() - b.createdAt.getTime())
      .map((r) => {
        const counts: Record<string, number> = {};
        for (const rc of reactions.filter((x) => x.replyId === r.id)) {
          counts[rc.reactionType] = (counts[rc.reactionType] ?? 0) + 1;
        }
        return {
          id: r.id,
          discussionId: r.discussionId,
          parentReplyId: r.parentReplyId,
          authorUserId: r.isAnonymous && !canModerate && r.authorUserId !== actor.userId ? 'anonymous' : r.authorUserId,
          authorName: maskAuthorName(r.authorName, r.authorUserId, r.isAnonymous, actor),
          authorRole: r.isAnonymous && !canModerate && r.authorUserId !== actor.userId ? 'STUDENT' : r.authorRole,
          content: r.content,
          isAnonymous: r.isAnonymous,
          isVerifiedAnswer: r.isVerifiedAnswer,
          verifiedByName: r.verifiedByName,
          attachments: Array.isArray(r.attachments) ? (r.attachments as ReplyView['attachments']) : [],
          isHidden: r.isHidden,
          isReported: r.isReported,
          reactionCounts: counts,
          createdAt: r.createdAt.toISOString(),
        };
      });
  }

  const slice = getLCStoreSlice();
  const disc = slice.discussions.find((d) => d.id === discussionId);
  if (!disc) throw new LCNotFoundError('Discussion not found.');
  if (disc.courseId) await assertCourseMemberOrLecturer(actor, String(disc.courseId));

  return slice.discussionReplies
    .filter((r) => r.discussionId === discussionId && (!r.isHidden || canModerate || r.authorUserId === actor.userId))
    .map((r) => {
      const counts: Record<string, number> = {};
      for (const rc of slice.discussionReactions.filter((x) => x.replyId === r.id)) {
        const rt = String(rc.reactionType);
        counts[rt] = (counts[rt] ?? 0) + 1;
      }
      const isAnon = Boolean(r.isAnonymous);
      const authorUserId = String(r.authorUserId);
      return {
        id: String(r.id),
        discussionId: String(r.discussionId),
        parentReplyId: (r.parentReplyId as string | null) ?? null,
        authorUserId: isAnon && !canModerate && authorUserId !== actor.userId ? 'anonymous' : authorUserId,
        authorName: maskAuthorName(String(r.authorName), authorUserId, isAnon, actor),
        authorRole: isAnon && !canModerate && authorUserId !== actor.userId ? 'STUDENT' : String(r.authorRole),
        content: String(r.content),
        isAnonymous: isAnon,
        isVerifiedAnswer: Boolean(r.isVerifiedAnswer),
        verifiedByName: (r.verifiedByName as string | null) ?? null,
        attachments: Array.isArray(r.attachments) ? (r.attachments as ReplyView['attachments']) : [],
        isHidden: Boolean(r.isHidden),
        isReported: Boolean(r.isReported),
        reactionCounts: counts,
        createdAt: String(r.createdAt),
      };
    })
    .sort((a, b) => Number(b.isVerifiedAnswer) - Number(a.isVerifiedAnswer) || a.createdAt.localeCompare(b.createdAt));
}

export async function addDiscussionReply(
  actor: LCActor,
  discussionId: string,
  body: Record<string, unknown>
): Promise<ReplyView> {
  assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_REPLY);
  const content = requiredText(body.content, 'Reply content', 6000);
  const parentReplyId = optionalId(body.parentReplyId);
  const isAnonymous = Boolean(body.isAnonymous);
  const attachments = sanitizeAttachments(body.attachments);
  const id = `rpl-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  let courseId: string | null = null;
  let authorToNotify: string | null = null;
  let discussionTitle = '';

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [disc] = await db
      .select()
      .from(academicDiscussions)
      .where(eq(academicDiscussions.id, discussionId))
      .limit(1);
    if (!disc) throw new LCNotFoundError('Discussion not found.');
    if (disc.isClosed && !hasLCPermission(actor.role, LC_PERMISSIONS.DISCUSSION_MODERATE)) {
      throw new LCForbiddenError('This discussion has been closed by moderation.');
    }
    if (disc.courseId) await assertCourseMemberOrLecturer(actor, disc.courseId);

    courseId = disc.courseId;
    authorToNotify = disc.authorUserId;
    discussionTitle = disc.title;

    await db.insert(academicDiscussionReplies).values({
      id,
      discussionId,
      parentReplyId,
      authorUserId: actor.userId,
      authorName: actor.fullName,
      authorRole: actor.role,
      content,
      isAnonymous,
      attachments,
      createdAt: now,
      updatedAt: now,
    });
    await db
      .update(academicDiscussions)
      .set({ updatedAt: now })
      .where(eq(academicDiscussions.id, discussionId));
  } else {
    const slice = getLCStoreSlice();
    const disc = slice.discussions.find((d) => d.id === discussionId);
    if (!disc) throw new LCNotFoundError('Discussion not found.');
    if (disc.isClosed && !hasLCPermission(actor.role, LC_PERMISSIONS.DISCUSSION_MODERATE)) {
      throw new LCForbiddenError('This discussion has been closed by moderation.');
    }
    if (disc.courseId) await assertCourseMemberOrLecturer(actor, String(disc.courseId));

    courseId = (disc.courseId as string | null) ?? null;
    authorToNotify = String(disc.authorUserId);
    discussionTitle = String(disc.title);

    slice.discussionReplies.push({
      id,
      discussionId,
      parentReplyId,
      authorUserId: actor.userId,
      authorName: actor.fullName,
      authorRole: actor.role,
      content,
      isAnonymous,
      isVerifiedAnswer: false,
      verifiedByUserId: null,
      verifiedByName: null,
      attachments,
      isHidden: false,
      isReported: false,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
    disc.updatedAt = now.toISOString();
    saveDb(getDb());
  }

  if (authorToNotify && authorToNotify !== actor.userId) {
    await dispatchLCNotifications({
      recipientUserIds: [authorToNotify],
      category: 'ACADEMIC',
      title: `New reply on: ${discussionTitle}`,
      message: `${isAnonymous ? 'Someone' : actor.fullName} replied to your discussion.`,
      senderName: actor.fullName,
    });
  }
  if (courseId) {
    lcSocketHub.broadcastToCourse(courseId, {
      type: 'discussion:reply',
      discussionId,
      replyId: id,
    });
  }

  return {
    id,
    discussionId,
    parentReplyId,
    authorUserId: actor.userId,
    authorName: isAnonymous ? `${actor.fullName} (Anonymous to peers)` : actor.fullName,
    authorRole: actor.role,
    content,
    isAnonymous,
    isVerifiedAnswer: false,
    verifiedByName: null,
    attachments,
    isHidden: false,
    isReported: false,
    reactionCounts: {},
    createdAt: now.toISOString(),
  };
}

export async function toggleVerifyReplyAnswer(actor: LCActor, replyId: string): Promise<{ isVerifiedAnswer: boolean }> {
  assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_VERIFY_ANSWER, 'Only lecturers or HODs can verify answers.');
  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [reply] = await db
      .select()
      .from(academicDiscussionReplies)
      .where(eq(academicDiscussionReplies.id, replyId))
      .limit(1);
    if (!reply) throw new LCNotFoundError('Reply not found.');
    const next = !reply.isVerifiedAnswer;
    await db
      .update(academicDiscussionReplies)
      .set({
        isVerifiedAnswer: next,
        verifiedByUserId: next ? actor.userId : null,
        verifiedByName: next ? actor.fullName : null,
        updatedAt: new Date(),
      })
      .where(eq(academicDiscussionReplies.id, replyId));
    await recordLCAudit({
      actor,
      module: 'DISCUSSION',
      action: next ? 'ANSWER_VERIFIED' : 'ANSWER_UNVERIFIED',
      entityType: 'academic_discussion_reply',
      entityId: replyId,
    });
    return { isVerifiedAnswer: next };
  }

  const slice = getLCStoreSlice();
  const reply = slice.discussionReplies.find((r) => r.id === replyId);
  if (!reply) throw new LCNotFoundError('Reply not found.');
  const next = !Boolean(reply.isVerifiedAnswer);
  reply.isVerifiedAnswer = next;
  reply.verifiedByUserId = next ? actor.userId : null;
  reply.verifiedByName = next ? actor.fullName : null;
  saveDb(getDb());
  return { isVerifiedAnswer: next };
}

export async function moderateDiscussion(
  actor: LCActor,
  discussionId: string,
  body: Record<string, unknown>
): Promise<{ ok: true }> {
  const action = requiredText(body.action, 'Moderation action', 40).toUpperCase();
  if (action === 'PIN' || action === 'UNPIN') {
    assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_PIN);
  } else {
    assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_MODERATE);
  }

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (action === 'PIN') patch.isPinned = true;
  if (action === 'UNPIN') patch.isPinned = false;
  if (action === 'CLOSE') patch.isClosed = true;
  if (action === 'REOPEN') patch.isClosed = false;
  if (action === 'HIDE') patch.isHidden = true;
  if (action === 'UNHIDE') patch.isHidden = false;
  if (typeof body.participationMarks === 'number') {
    patch.participationMarks = Math.max(0, Math.min(100, Math.floor(body.participationMarks)));
  }

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [existing] = await db
      .select()
      .from(academicDiscussions)
      .where(eq(academicDiscussions.id, discussionId))
      .limit(1);
    if (!existing) throw new LCNotFoundError('Discussion not found.');
    await db.update(academicDiscussions).set(patch).where(eq(academicDiscussions.id, discussionId));
  } else {
    const slice = getLCStoreSlice();
    const existing = slice.discussions.find((d) => d.id === discussionId);
    if (!existing) throw new LCNotFoundError('Discussion not found.');
    Object.assign(existing, { ...patch, updatedAt: new Date().toISOString() });
    saveDb(getDb());
  }

  await recordLCAudit({
    actor,
    module: 'DISCUSSION',
    action: `DISCUSSION_${action}`,
    entityType: 'academic_discussion',
    entityId: discussionId,
    details: patch,
  });
  return { ok: true };
}

export async function voteDiscussionPoll(actor: LCActor, discussionId: string, optionId: string): Promise<{ optionId: string }> {
  assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_VIEW);
  const cleanOptionId = requiredId(optionId, 'optionId');

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [disc] = await db
      .select()
      .from(academicDiscussions)
      .where(eq(academicDiscussions.id, discussionId))
      .limit(1);
    if (!disc) throw new LCNotFoundError('Discussion not found.');
    if (disc.courseId) await assertCourseMemberOrLecturer(actor, disc.courseId);

    const existing = await db
      .select()
      .from(academicDiscussionPollVotes)
      .where(
        and(
          eq(academicDiscussionPollVotes.discussionId, discussionId),
          eq(academicDiscussionPollVotes.userId, actor.userId)
        )
      )
      .limit(1);

    if (existing[0]) {
      await db
        .update(academicDiscussionPollVotes)
        .set({ optionId: cleanOptionId })
        .where(eq(academicDiscussionPollVotes.id, existing[0].id));
    } else {
      await db.insert(academicDiscussionPollVotes).values({
        id: `pv-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        discussionId,
        optionId: cleanOptionId,
        userId: actor.userId,
      });
    }
    return { optionId: cleanOptionId };
  }

  const slice = getLCStoreSlice();
  const disc = slice.discussions.find((d) => d.id === discussionId);
  if (!disc) throw new LCNotFoundError('Discussion not found.');
  const existing = slice.discussionPollVotes.find(
    (v) => v.discussionId === discussionId && v.userId === actor.userId
  );
  if (existing) {
    existing.optionId = cleanOptionId;
  } else {
    slice.discussionPollVotes.push({
      id: `pv-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      discussionId,
      optionId: cleanOptionId,
      userId: actor.userId,
      createdAt: new Date().toISOString(),
    });
  }
  saveDb(getDb());
  return { optionId: cleanOptionId };
}

export async function toggleDiscussionReaction(
  actor: LCActor,
  discussionId: string,
  reactionTypeRaw: unknown,
  replyIdRaw?: unknown
): Promise<{ active: boolean }> {
  assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_VIEW);
  const reactionType = enumValue(reactionTypeRaw ?? 'LIKE', REACTION_TYPES, 'Reaction');
  const replyId = optionalId(replyIdRaw);

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const existingRows = await db
      .select()
      .from(academicDiscussionReactions)
      .where(
        and(
          eq(academicDiscussionReactions.discussionId, discussionId),
          eq(academicDiscussionReactions.userId, actor.userId),
          eq(academicDiscussionReactions.reactionType, reactionType)
        )
      );
    const match = existingRows.find((r) => (r.replyId ?? null) === (replyId ?? null));
    if (match) {
      await db.delete(academicDiscussionReactions).where(eq(academicDiscussionReactions.id, match.id));
      return { active: false };
    }
    await db.insert(academicDiscussionReactions).values({
      id: `drc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      discussionId,
      replyId,
      userId: actor.userId,
      reactionType,
    });
    return { active: true };
  }

  const slice = getLCStoreSlice();
  const idx = slice.discussionReactions.findIndex(
    (r) =>
      r.discussionId === discussionId &&
      r.userId === actor.userId &&
      r.reactionType === reactionType &&
      (r.replyId ?? null) === (replyId ?? null)
  );
  if (idx >= 0) {
    slice.discussionReactions.splice(idx, 1);
    saveDb(getDb());
    return { active: false };
  }
  slice.discussionReactions.push({
    id: `drc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    discussionId,
    replyId,
    userId: actor.userId,
    reactionType,
    createdAt: new Date().toISOString(),
  });
  saveDb(getDb());
  return { active: true };
}

export async function reportDiscussion(
  actor: LCActor,
  discussionId: string,
  reason: unknown
): Promise<{ reported: true }> {
  assertLCPermission(actor, LC_PERMISSIONS.DISCUSSION_VIEW);
  const cleanReason = requiredText(reason, 'Report reason', 500);

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [disc] = await db
      .select()
      .from(academicDiscussions)
      .where(eq(academicDiscussions.id, discussionId))
      .limit(1);
    if (!disc) throw new LCNotFoundError('Discussion not found.');
    await db
      .update(academicDiscussions)
      .set({ isReported: true, reportCount: disc.reportCount + 1, updatedAt: new Date() })
      .where(eq(academicDiscussions.id, discussionId));
  } else {
    const slice = getLCStoreSlice();
    const disc = slice.discussions.find((d) => d.id === discussionId);
    if (!disc) throw new LCNotFoundError('Discussion not found.');
    disc.isReported = true;
    disc.reportCount = Number(disc.reportCount ?? 0) + 1;
    saveDb(getDb());
  }

  await recordLCAudit({
    actor,
    module: 'DISCUSSION',
    action: 'DISCUSSION_REPORTED',
    entityType: 'academic_discussion',
    entityId: discussionId,
    details: { reason: cleanReason },
  });
  return { reported: true };
}
