import crypto from 'node:crypto';
import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { Router, type Request } from 'express';
import { db } from '../../../src/db/index.ts';
import {
  chatAttachments,
  chatCallParticipants,
  chatCalls,
  chatConversations,
  chatMembers,
  chatMembershipRequests,
  chatMessageReactions,
  chatMessages,
  chatProfiles,
  departments,
  notifications,
  users,
} from '../../../src/db/schema.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { asyncRoute, HttpRouteError } from '../../lib/asyncRoute.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import {
  readPrivateDocumentFile,
  savePrivateDocumentFile,
  validateAndScanUpload,
} from '../documents/documents.storage.ts';
import { collegeConnectHub } from './collegeConnect.ws.ts';

const router = Router();
const MAX_MESSAGE_LENGTH = 4000;
const MAX_ATTACHMENT_MB = 20;
const ROOM_KINDS = new Set(['DIRECT', 'GROUP', 'ANNOUNCEMENT', 'FORUM']);

function currentUserId(req: Request): number {
  const userId = req.portalUser?.pgUserId;
  if (typeof userId !== 'number' || !Number.isInteger(userId)) {
    throw new HttpRouteError(403, 'A verified institutional portal account is required.');
  }
  return userId;
}

function requiredText(value: unknown, label: string, maxLength: number): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > maxLength) {
    throw new HttpRouteError(400, `${label} is required and must be at most ${maxLength} characters.`);
  }
  return text;
}

function safeUserId(value: unknown): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    throw new HttpRouteError(400, 'A valid user ID is required.');
  }
  return id;
}

async function assertActiveMember(userId: number, conversationId: string) {
  const [membership] = await db
    .select({
      id: chatMembers.id,
      role: chatMembers.role,
      status: chatMembers.status,
      conversation: chatConversations,
    })
    .from(chatMembers)
    .innerJoin(chatConversations, eq(chatMembers.conversationId, chatConversations.id))
    .where(
      and(
        eq(chatMembers.userId, userId),
        eq(chatMembers.conversationId, conversationId),
        eq(chatMembers.status, 'ACTIVE')
      )
    )
    .limit(1);
  if (!membership) throw new HttpRouteError(404, 'Conversation not found or access denied.');
  return membership;
}

function assertConversationAdmin(
  membership: { role: string },
  actorId: number,
  conversation: { createdByUserId: number }
) {
  if (membership.role !== 'OWNER' && membership.role !== 'ADMIN' && conversation.createdByUserId !== actorId) {
    throw new HttpRouteError(403, 'Only group administrators can perform this action.');
  }
}

async function notifyUsers(
  recipientIds: number[],
  senderId: number,
  conversationId: string,
  senderName: string,
  title: string,
  message: string
) {
  if (!recipientIds.length) return;
  const muted = await db
    .select({ userId: chatMembers.userId })
    .from(chatMembers)
    .where(
      and(
        eq(chatMembers.conversationId, conversationId),
        inArray(chatMembers.userId, recipientIds),
        gt(chatMembers.mutedUntil, new Date())
      )
    );
  const mutedIds = new Set(muted.map((entry) => entry.userId));
  const eligible = recipientIds.filter((id) => id !== senderId && !mutedIds.has(id));
  if (!eligible.length) return;
  const accounts = await db
    .select({ id: users.id, role: users.primaryRole })
    .from(users)
    .where(inArray(users.id, eligible));
  const roleById = new Map(accounts.map((account) => [account.id, account.role]));

  await db.insert(notifications).values(
    eligible.map((recipientUserId) => ({
      id: `chat-${crypto.randomUUID()}`,
      recipientUserId,
      category: 'ACADEMIC',
      priority: 'NORMAL',
      title,
      message,
      actionUrl: roleById.get(recipientUserId) === 'STUDENT'
        ? '/portal/student/connect'
        : '/staff/messages',
      senderName,
      metadata: { conversationId },
    }))
  );
}

router.use(requirePortalAuth);

router.get(
  '/bootstrap',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const memberships = await db
      .select({
        member: chatMembers,
        conversation: chatConversations,
      })
      .from(chatMembers)
      .innerJoin(chatConversations, eq(chatMembers.conversationId, chatConversations.id))
      .where(and(eq(chatMembers.userId, userId), eq(chatMembers.status, 'ACTIVE')))
      .orderBy(desc(chatConversations.updatedAt))
      .limit(80);

    const publicTopics = await db
      .select()
      .from(chatConversations)
      .where(
        and(
          eq(chatConversations.kind, 'FORUM'),
          eq(chatConversations.visibility, 'PUBLIC'),
          eq(chatConversations.topicStatus, 'OPEN')
        )
      )
      .orderBy(desc(chatConversations.updatedAt))
      .limit(30);
    const allRooms = [...new Map(
      [...memberships.map((item) => item.conversation), ...publicTopics].map((room) => [room.id, room])
    ).values()];
    const roomIds = allRooms.map((room) => room.id);
    const roomMembers = roomIds.length
      ? await db
          .select({
            conversationId: chatMembers.conversationId,
            userId: users.id,
            fullName: users.fullName,
            role: users.primaryRole,
            membershipRole: chatMembers.role,
            registrationNumber: users.registrationNumber,
            departmentId: users.departmentId,
            avatarUrl: chatProfiles.avatarUrl,
            presence: chatProfiles.presence,
            lastSeenAt: chatProfiles.lastSeenAt,
          })
          .from(chatMembers)
          .innerJoin(users, eq(chatMembers.userId, users.id))
          .leftJoin(chatProfiles, eq(chatProfiles.userId, users.id))
          .where(and(inArray(chatMembers.conversationId, roomIds), eq(chatMembers.status, 'ACTIVE')))
          .orderBy(asc(users.fullName))
      : [];
    const lastMessages = roomIds.length
      ? await db
          .select({
            id: chatMessages.id,
            conversationId: chatMessages.conversationId,
            senderUserId: chatMessages.senderUserId,
            body: chatMessages.body,
            messageType: chatMessages.messageType,
            createdAt: chatMessages.createdAt,
          })
          .from(chatMessages)
          .where(inArray(chatMessages.conversationId, roomIds))
          .orderBy(desc(chatMessages.createdAt))
          .limit(300)
      : [];
    const latestByRoom = new Map<string, (typeof lastMessages)[number]>();
    for (const message of lastMessages) {
      if (!latestByRoom.has(message.conversationId)) latestByRoom.set(message.conversationId, message);
    }

    const unreadByRoom = new Map<string, number>();
    if (roomIds.length) {
      const unreadConditions = memberships.map(({ member }) =>
        and(
          eq(chatMessages.conversationId, member.conversationId),
          member.lastReadAt ? gt(chatMessages.createdAt, member.lastReadAt) : sql`true`
        )
      );
      if (unreadConditions.length) {
        const unreadRows = await db
          .select({ conversationId: chatMessages.conversationId, total: count() })
          .from(chatMessages)
          .where(and(or(...unreadConditions), ne(chatMessages.senderUserId, userId)))
          .groupBy(chatMessages.conversationId);
        for (const row of unreadRows) unreadByRoom.set(row.conversationId, Number(row.total));
      }
    }

    const [profile] = await db
      .select()
      .from(chatProfiles)
      .where(eq(chatProfiles.userId, userId))
      .limit(1);
    res.json({
      success: true,
      data: {
        conversations: allRooms.map((conversation) => {
          const membership = memberships.find((entry) => entry.conversation.id === conversation.id)?.member;
          return {
            ...conversation,
            membership: membership ?? null,
            unreadCount: unreadByRoom.get(conversation.id) ?? 0,
            latestMessage: latestByRoom.get(conversation.id) ?? null,
            members: roomMembers
              .filter((member) => member.conversationId === conversation.id)
              .map((member) => ({
                ...member,
                presence: member.lastSeenAt && Date.now() - member.lastSeenAt.getTime() < 60_000
                  ? member.presence
                  : 'OFFLINE',
              })),
            isMember: Boolean(membership),
          };
        }),
        profile: profile ?? { presence: 'OFFLINE', avatarUrl: null },
        currentUserId: userId,
      },
    });
  })
);

router.get(
  '/users',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const query = String(req.query.q ?? '').trim().slice(0, 100);
    if (query.length < 2) {
      res.json({ success: true, data: [] });
      return;
    }
    const pattern = `%${query.replace(/[%_]/g, '\\$&')}%`;
    const results = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        role: users.primaryRole,
        registrationNumber: users.registrationNumber,
        departmentId: users.departmentId,
        department: departments.name,
        avatarUrl: chatProfiles.avatarUrl,
        presence: chatProfiles.presence,
        lastSeenAt: chatProfiles.lastSeenAt,
      })
      .from(users)
      .leftJoin(departments, eq(users.departmentId, departments.id))
      .leftJoin(chatProfiles, eq(users.id, chatProfiles.userId))
      .where(
        and(
          eq(users.accountStatus, 'ACTIVE'),
          ne(users.id, userId),
          or(ilike(users.fullName, pattern), ilike(users.registrationNumber, pattern), ilike(departments.name, pattern))
        )
      )
      .orderBy(asc(users.fullName))
      .limit(30);
    res.json({
      success: true,
      data: results.map((person) => ({
        ...person,
        presence: person.lastSeenAt && Date.now() - person.lastSeenAt.getTime() < 60_000
          ? person.presence
          : 'OFFLINE',
      })),
    });
  })
);

router.get(
  '/forum',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    currentUserId(req);
    const query = String(req.query.q ?? '').trim().slice(0, 100);
    const topics = await db
      .select()
      .from(chatConversations)
      .where(
        and(
          eq(chatConversations.kind, 'FORUM'),
          eq(chatConversations.visibility, 'PUBLIC'),
          query ? ilike(chatConversations.title, `%${query}%`) : sql`true`
        )
      )
      .orderBy(desc(chatConversations.updatedAt))
      .limit(60);
    res.json({ success: true, data: topics });
  })
);

router.get(
  '/shared-files',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const files = await db
      .select({ attachment: chatAttachments, conversation: chatConversations })
      .from(chatMembers)
      .innerJoin(chatConversations, eq(chatMembers.conversationId, chatConversations.id))
      .innerJoin(chatAttachments, eq(chatAttachments.conversationId, chatConversations.id))
      .where(and(eq(chatMembers.userId, userId), eq(chatMembers.status, 'ACTIVE')))
      .orderBy(desc(chatAttachments.createdAt))
      .limit(200);
    res.json({ success: true, data: files });
  })
);

router.post(
  '/conversations',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const kind = String(req.body?.kind ?? 'GROUP').trim().toUpperCase();
    if (!ROOM_KINDS.has(kind) || kind === 'DIRECT' && !Array.isArray(req.body?.memberIds)) {
      throw new HttpRouteError(400, 'Choose a supported conversation type and valid members.');
    }
    const title = requiredText(req.body?.title, 'Conversation title', 120);
    const description = String(req.body?.description ?? '').trim().slice(0, 1000);
    const visibility = req.body?.visibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE';
    const rawMemberIds: unknown[] = Array.isArray(req.body?.memberIds)
      ? req.body.memberIds as unknown[]
      : [];
    const memberIds: number[] = rawMemberIds.length
      ? [...new Set<number>(rawMemberIds.map((value: unknown) => safeUserId(value)).filter((id) => id !== userId))]
      : [];
    if (kind === 'DIRECT' && memberIds.length !== 1) {
      throw new HttpRouteError(400, 'A private conversation must have exactly one other participant.');
    }
    if (memberIds.length > 99) throw new HttpRouteError(400, 'A group can contain at most 100 members.');
    const activeUsers = memberIds.length
      ? await db
          .select({ id: users.id, role: users.primaryRole })
          .from(users)
          .where(and(inArray(users.id, memberIds), eq(users.accountStatus, 'ACTIVE')))
      : [];
    if (activeUsers.length !== memberIds.length) {
      throw new HttpRouteError(400, 'One or more selected users are unavailable.');
    }
    const id = crypto.randomUUID();
    const [conversation] = await db
      .insert(chatConversations)
      .values({
        id,
        kind,
        title,
        description,
        createdByUserId: userId,
        visibility: kind === 'FORUM' ? 'PUBLIC' : visibility,
        departmentId: typeof req.body?.departmentId === 'string' ? req.body.departmentId.slice(0, 100) : null,
        courseCode: typeof req.body?.courseCode === 'string' ? req.body.courseCode.slice(0, 80) : null,
        metadata: {
          groupType: typeof req.body?.metadata?.groupType === 'string'
            ? req.body.metadata.groupType.slice(0, 40)
            : 'GENERAL',
        },
      })
      .returning();
    await db.insert(chatMembers).values([
      { id: crypto.randomUUID(), conversationId: id, userId, role: 'OWNER', status: 'ACTIVE' },
      ...memberIds.map((memberId) => ({
        id: crypto.randomUUID(),
        conversationId: id,
        userId: memberId,
        role: 'MEMBER',
        status: kind === 'FORUM' || kind === 'DIRECT' ? 'ACTIVE' : 'INVITED',
      })),
    ]);
    if (memberIds.length && kind !== 'FORUM' && kind !== 'DIRECT') {
      await db.insert(chatMembershipRequests).values(
        memberIds.map((memberId) => ({
          id: crypto.randomUUID(),
          conversationId: id,
          userId: memberId,
          invitedByUserId: userId,
          status: 'INVITED',
        }))
      );
    }
    res.status(201).json({ success: true, data: conversation });
  })
);

router.get(
  '/conversations/:conversationId/messages',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    await assertActiveMember(userId, conversationId);
    const query = String(req.query.q ?? '').trim().slice(0, 120);
    const rows = await db
      .select({
        message: chatMessages,
        senderName: users.fullName,
        senderRole: users.primaryRole,
        senderAvatar: chatProfiles.avatarUrl,
      })
      .from(chatMessages)
      .innerJoin(users, eq(chatMessages.senderUserId, users.id))
      .leftJoin(chatProfiles, eq(chatProfiles.userId, users.id))
      .where(
        and(
          eq(chatMessages.conversationId, conversationId),
          isNull(chatMessages.deletedAt),
          query ? ilike(chatMessages.body, `%${query}%`) : sql`true`
        )
      )
      .orderBy(desc(chatMessages.createdAt))
      .limit(200);
    const messageIds = rows.map((row) => row.message.id);
    const [reactions, attachments] = messageIds.length
      ? await Promise.all([
          db.select().from(chatMessageReactions).where(inArray(chatMessageReactions.messageId, messageIds)),
          db.select().from(chatAttachments).where(inArray(chatAttachments.messageId, messageIds)),
        ])
      : [[], []];
    const [latest] = rows;
    const activeMembers = await db
      .select({ userId: chatMembers.userId, lastReadAt: chatMembers.lastReadAt })
      .from(chatMembers)
      .where(and(eq(chatMembers.conversationId, conversationId), eq(chatMembers.status, 'ACTIVE')));
    await db
      .update(chatMembers)
      .set({ lastReadAt: latest?.message.createdAt ?? new Date() })
      .where(and(eq(chatMembers.conversationId, conversationId), eq(chatMembers.userId, userId)));
    res.json({
      success: true,
      data: rows.reverse().map(({ message, ...sender }) => ({
        ...message,
        sender,
        readByOthers: activeMembers.some(
          (member) =>
            member.userId !== userId &&
            member.lastReadAt &&
            member.lastReadAt.getTime() >= message.createdAt.getTime()
        ),
        reactions: reactions.filter((reaction) => reaction.messageId === message.id),
        attachments: attachments.filter((attachment) => attachment.messageId === message.id),
      })),
    });
  })
);

router.post(
  '/conversations/:conversationId/messages',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const senderId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    const membership = await assertActiveMember(senderId, conversationId);
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const rawAttachmentIds: unknown[] = Array.isArray(req.body?.attachmentIds)
      ? req.body.attachmentIds as unknown[]
      : [];
    const attachmentIds = [
      ...new Set(rawAttachmentIds.filter((id: unknown): id is string => typeof id === 'string')),
    ].slice(0, 10);
    if (!body && !attachmentIds.length) throw new HttpRouteError(400, 'A message or attachment is required.');
    if (body.length > MAX_MESSAGE_LENGTH) {
      throw new HttpRouteError(400, `Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
    }
    const messageType = req.body?.messageType === 'ANNOUNCEMENT' ? 'ANNOUNCEMENT' : 'TEXT';
    if (messageType === 'ANNOUNCEMENT') {
      assertConversationAdmin(membership, senderId, membership.conversation);
    }
    const replyToId = typeof req.body?.replyToId === 'string' ? req.body.replyToId : null;
    if (replyToId) {
      const [parent] = await db
        .select({ id: chatMessages.id })
        .from(chatMessages)
        .where(and(eq(chatMessages.id, replyToId), eq(chatMessages.conversationId, conversationId)))
        .limit(1);
      if (!parent) throw new HttpRouteError(400, 'The reply target is not in this conversation.');
    }
    const forwardedFromId = typeof req.body?.forwardedFromId === 'string'
      ? req.body.forwardedFromId
      : null;
    if (forwardedFromId) {
      const [source] = await db
        .select({ conversationId: chatMessages.conversationId })
        .from(chatMessages)
        .where(and(eq(chatMessages.id, forwardedFromId), isNull(chatMessages.deletedAt)))
        .limit(1);
      if (!source) throw new HttpRouteError(400, 'The forwarded message is unavailable.');
      await assertActiveMember(senderId, source.conversationId);
    }
    if (attachmentIds.length) {
      const linked = await db
        .select({ id: chatAttachments.id })
        .from(chatAttachments)
        .where(and(
          inArray(chatAttachments.id, attachmentIds),
          eq(chatAttachments.conversationId, conversationId),
          eq(chatAttachments.uploadedByUserId, senderId),
          isNull(chatAttachments.messageId)
        ));
      if (linked.length !== attachmentIds.length) throw new HttpRouteError(400, 'An attachment is unavailable.');
    }
    const id = crypto.randomUUID();
    const [message] = await db
      .insert(chatMessages)
      .values({
        id,
        conversationId,
        senderUserId: senderId,
        body,
        replyToId,
        forwardedFromId,
        messageType,
      })
      .returning();
    if (attachmentIds.length) {
      await db
        .update(chatAttachments)
        .set({ messageId: id })
        .where(and(inArray(chatAttachments.id, attachmentIds), eq(chatAttachments.uploadedByUserId, senderId)));
    }
    await db
      .update(chatConversations)
      .set({ updatedAt: new Date() })
      .where(eq(chatConversations.id, conversationId));
    const memberRows = await db
      .select({ userId: chatMembers.userId })
      .from(chatMembers)
      .where(and(eq(chatMembers.conversationId, conversationId), eq(chatMembers.status, 'ACTIVE')));
    const [sender] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, senderId)).limit(1);
    await notifyUsers(
      memberRows.map((entry) => entry.userId),
      senderId,
      conversationId,
      sender?.fullName ?? 'College Connect member',
      membership.conversation.kind === 'GROUP' ? membership.conversation.title : 'New message',
      body.slice(0, 180) || 'Shared an attachment'
    );
    collegeConnectHub.broadcastConversation(conversationId, {
      type: 'message:new',
      conversationId,
      messageId: message.id,
    }, senderId);
    res.status(201).json({ success: true, data: message });
  })
);

router.patch(
  '/messages/:messageId',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const body = requiredText(req.body?.body, 'Message', MAX_MESSAGE_LENGTH);
    const [existing] = await db
      .select()
      .from(chatMessages)
      .where(and(eq(chatMessages.id, String(req.params.messageId)), isNull(chatMessages.deletedAt)))
      .limit(1);
    if (!existing) throw new HttpRouteError(404, 'Message not found.');
    await assertActiveMember(userId, existing.conversationId);
    if (existing.senderUserId !== userId) throw new HttpRouteError(403, 'You can only edit your own messages.');
    const [updated] = await db
      .update(chatMessages)
      .set({ body, editedAt: new Date() })
      .where(eq(chatMessages.id, existing.id))
      .returning();
    collegeConnectHub.broadcastConversation(existing.conversationId, {
      type: 'message:updated',
      conversationId: existing.conversationId,
      messageId: updated.id,
    }, userId);
    res.json({ success: true, data: updated });
  })
);

router.delete(
  '/messages/:messageId',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const [existing] = await db
      .select()
      .from(chatMessages)
      .where(and(eq(chatMessages.id, String(req.params.messageId)), isNull(chatMessages.deletedAt)))
      .limit(1);
    if (!existing) throw new HttpRouteError(404, 'Message not found.');
    const membership = await assertActiveMember(userId, existing.conversationId);
    if (existing.senderUserId !== userId && membership.role !== 'OWNER' && membership.role !== 'ADMIN') {
      throw new HttpRouteError(403, 'You can only delete your own messages.');
    }
    await db
      .update(chatMessages)
      .set({ body: '', deletedAt: new Date() })
      .where(eq(chatMessages.id, existing.id));
    await db
      .update(chatConversations)
      .set({ acceptedAnswerMessageId: null, topicStatus: 'OPEN', updatedAt: new Date() })
      .where(and(
        eq(chatConversations.id, existing.conversationId),
        eq(chatConversations.acceptedAnswerMessageId, existing.id)
      ));
    collegeConnectHub.broadcastConversation(existing.conversationId, {
      type: 'message:updated',
      conversationId: existing.conversationId,
      messageId: existing.id,
    }, userId);
    res.json({ success: true, data: { deleted: true } });
  })
);

router.post(
  '/messages/:messageId/reactions',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const emoji = requiredText(req.body?.emoji, 'Reaction', 16);
    const [message] = await db
      .select()
      .from(chatMessages)
      .where(and(eq(chatMessages.id, String(req.params.messageId)), isNull(chatMessages.deletedAt)))
      .limit(1);
    if (!message) throw new HttpRouteError(404, 'Message not found.');
    await assertActiveMember(userId, message.conversationId);
    const [existing] = await db
      .select()
      .from(chatMessageReactions)
      .where(
        and(
          eq(chatMessageReactions.messageId, message.id),
          eq(chatMessageReactions.userId, userId),
          eq(chatMessageReactions.emoji, emoji)
        )
      )
      .limit(1);
    if (existing) {
      await db.delete(chatMessageReactions).where(eq(chatMessageReactions.id, existing.id));
    } else {
      await db.insert(chatMessageReactions).values({
        id: crypto.randomUUID(),
        messageId: message.id,
        userId,
        emoji,
      });
    }
    collegeConnectHub.broadcastConversation(message.conversationId, {
      type: 'message:updated',
      conversationId: message.conversationId,
      messageId: message.id,
    }, userId);
    res.json({ success: true, data: { active: !existing } });
  })
);

router.patch(
  '/messages/:messageId/pin',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const [message] = await db
      .select()
      .from(chatMessages)
      .where(and(eq(chatMessages.id, String(req.params.messageId)), isNull(chatMessages.deletedAt)))
      .limit(1);
    if (!message) throw new HttpRouteError(404, 'Message not found.');
    const membership = await assertActiveMember(userId, message.conversationId);
    assertConversationAdmin(membership, userId, membership.conversation);
    const pinnedAt = req.body?.pinned === false ? null : new Date();
    const [updated] = await db
      .update(chatMessages)
      .set({ pinnedAt })
      .where(eq(chatMessages.id, message.id))
      .returning();
    res.json({ success: true, data: updated });
  })
);

router.patch(
  '/conversations/:conversationId/preferences',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    await assertActiveMember(userId, conversationId);
    const patch: Partial<typeof chatMembers.$inferInsert> = {};
    if (typeof req.body?.pinned === 'boolean') patch.pinnedAt = req.body.pinned ? new Date() : null;
    if (typeof req.body?.starred === 'boolean') patch.starredAt = req.body.starred ? new Date() : null;
    if (typeof req.body?.archived === 'boolean') patch.archivedAt = req.body.archived ? new Date() : null;
    if (typeof req.body?.muted === 'boolean') {
      patch.mutedUntil = req.body.muted ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) : null;
    }
    if (!Object.keys(patch).length) throw new HttpRouteError(400, 'No supported conversation preference was supplied.');
    await db
      .update(chatMembers)
      .set(patch)
      .where(and(eq(chatMembers.conversationId, conversationId), eq(chatMembers.userId, userId)));
    res.json({ success: true, data: { updated: true } });
  })
);

router.patch(
  '/conversations/:conversationId',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    const membership = await assertActiveMember(userId, conversationId);
    assertConversationAdmin(membership, userId, membership.conversation);
    const patch: Partial<typeof chatConversations.$inferInsert> = { updatedAt: new Date() };
    if (typeof req.body?.title === 'string') patch.title = requiredText(req.body.title, 'Title', 120);
    if (typeof req.body?.description === 'string') patch.description = req.body.description.trim().slice(0, 1000);
    if (req.body?.visibility === 'PUBLIC' || req.body?.visibility === 'PRIVATE') {
      patch.visibility = req.body.visibility;
    }
    if (req.body?.topicStatus === 'OPEN' || req.body?.topicStatus === 'ANSWERED') {
      patch.topicStatus = req.body.topicStatus;
    }
    if (req.body?.acceptedAnswerMessageId !== undefined) {
      const answerId = typeof req.body.acceptedAnswerMessageId === 'string' &&
        req.body.acceptedAnswerMessageId.trim()
        ? req.body.acceptedAnswerMessageId.trim()
        : null;
      if (answerId) {
        const [answer] = await db
          .select({ id: chatMessages.id })
          .from(chatMessages)
          .where(and(
            eq(chatMessages.id, answerId),
            eq(chatMessages.conversationId, conversationId),
            isNull(chatMessages.deletedAt)
          ))
          .limit(1);
        if (!answer) throw new HttpRouteError(404, 'The selected answer is unavailable in this discussion.');
      }
      patch.acceptedAnswerMessageId = answerId;
      patch.topicStatus = answerId ? 'ANSWERED' : 'OPEN';
    }
    const [updated] = await db
      .update(chatConversations)
      .set(patch)
      .where(eq(chatConversations.id, conversationId))
      .returning();
    res.json({ success: true, data: updated });
  })
);

router.post(
  '/conversations/:conversationId/join-requests',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    const [conversation] = await db
      .select()
      .from(chatConversations)
      .where(eq(chatConversations.id, conversationId))
      .limit(1);
    if (!conversation || conversation.visibility !== 'PUBLIC' || conversation.kind === 'DIRECT') {
      throw new HttpRouteError(404, 'Public group or discussion not found.');
    }
    const [existing] = await db
      .select()
      .from(chatMembers)
      .where(and(eq(chatMembers.conversationId, conversationId), eq(chatMembers.userId, userId)))
      .limit(1);
    if (existing?.status === 'ACTIVE') throw new HttpRouteError(409, 'You already belong to this group.');
    if (existing) {
      await db
        .update(chatMembers)
        .set({ status: 'REQUESTED' })
        .where(eq(chatMembers.id, existing.id));
    } else {
      await db.insert(chatMembers).values({
        id: crypto.randomUUID(),
        conversationId,
        userId,
        status: 'REQUESTED',
        role: 'MEMBER',
      });
    }
    await db
      .insert(chatMembershipRequests)
      .values({ id: crypto.randomUUID(), conversationId, userId, status: 'REQUESTED' })
      .onConflictDoUpdate({
        target: [chatMembershipRequests.conversationId, chatMembershipRequests.userId],
        set: { status: 'REQUESTED', updatedAt: new Date() },
      });
    res.status(201).json({ success: true, data: { requested: true } });
  })
);

router.get(
  '/conversations/:conversationId/membership-requests',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    const membership = await assertActiveMember(userId, conversationId);
    assertConversationAdmin(membership, userId, membership.conversation);
    const requests = await db
      .select({
        id: chatMembershipRequests.id,
        userId: users.id,
        fullName: users.fullName,
        role: users.primaryRole,
        status: chatMembershipRequests.status,
        createdAt: chatMembershipRequests.createdAt,
      })
      .from(chatMembershipRequests)
      .innerJoin(users, eq(chatMembershipRequests.userId, users.id))
      .where(and(
        eq(chatMembershipRequests.conversationId, conversationId),
        eq(chatMembershipRequests.status, 'REQUESTED')
      ))
      .orderBy(asc(chatMembershipRequests.createdAt));
    res.json({ success: true, data: requests });
  })
);

router.get(
  '/invitations',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const invitations = await db
      .select({ request: chatMembershipRequests, conversation: chatConversations })
      .from(chatMembershipRequests)
      .innerJoin(chatConversations, eq(chatMembershipRequests.conversationId, chatConversations.id))
      .where(and(eq(chatMembershipRequests.userId, userId), eq(chatMembershipRequests.status, 'INVITED')))
      .orderBy(desc(chatMembershipRequests.createdAt));
    res.json({ success: true, data: invitations });
  })
);

router.post(
  '/invitations/:id/accept',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const [invite] = await db
      .select()
      .from(chatMembershipRequests)
      .where(
        and(
          eq(chatMembershipRequests.id, String(req.params.id)),
          eq(chatMembershipRequests.userId, userId),
          eq(chatMembershipRequests.status, 'INVITED')
        )
      )
      .limit(1);
    if (!invite) throw new HttpRouteError(404, 'Invitation not found.');
    await db
      .update(chatMembers)
      .set({ status: 'ACTIVE', joinedAt: new Date() })
      .where(and(eq(chatMembers.conversationId, invite.conversationId), eq(chatMembers.userId, userId)));
    await db
      .update(chatMembershipRequests)
      .set({ status: 'APPROVED', updatedAt: new Date() })
      .where(eq(chatMembershipRequests.id, invite.id));
    res.json({ success: true, data: { accepted: true } });
  })
);

router.patch(
  '/membership-requests/:id',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const actorId = currentUserId(req);
    const decision = req.body?.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const [request] = await db
      .select({ request: chatMembershipRequests, conversation: chatConversations })
      .from(chatMembershipRequests)
      .innerJoin(chatConversations, eq(chatMembershipRequests.conversationId, chatConversations.id))
      .where(eq(chatMembershipRequests.id, String(req.params.id)))
      .limit(1);
    if (!request) throw new HttpRouteError(404, 'Membership request not found.');
    const membership = await assertActiveMember(actorId, request.request.conversationId);
    assertConversationAdmin(membership, actorId, request.conversation);
    await db
      .update(chatMembershipRequests)
      .set({ status: decision, updatedAt: new Date() })
      .where(eq(chatMembershipRequests.id, request.request.id));
    await db
      .update(chatMembers)
      .set({ status: decision === 'APPROVED' ? 'ACTIVE' : 'LEFT', joinedAt: new Date() })
      .where(and(
        eq(chatMembers.conversationId, request.request.conversationId),
        eq(chatMembers.userId, request.request.userId)
      ));
    res.json({ success: true, data: { decision } });
  })
);

router.post(
  '/conversations/:conversationId/invitations',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const actorId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    const membership = await assertActiveMember(actorId, conversationId);
    assertConversationAdmin(membership, actorId, membership.conversation);
    const rawInvitees: unknown[] = Array.isArray(req.body?.userIds)
      ? req.body.userIds as unknown[]
      : [];
    const invitees = rawInvitees.length
      ? [...new Set<number>(rawInvitees.map((value: unknown) => safeUserId(value)).filter((id) => id !== actorId))]
      : [];
    if (!invitees.length || invitees.length > 50) throw new HttpRouteError(400, 'Choose between 1 and 50 invitees.');
    const active = await db
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.id, invitees), eq(users.accountStatus, 'ACTIVE')));
    if (active.length !== invitees.length) throw new HttpRouteError(400, 'An invitee is unavailable.');
    for (const invitee of invitees) {
      await db
        .insert(chatMembers)
        .values({
          id: crypto.randomUUID(),
          conversationId,
          userId: invitee,
          status: 'INVITED',
          role: 'MEMBER',
        })
        .onConflictDoUpdate({
          target: [chatMembers.conversationId, chatMembers.userId],
          set: { status: 'INVITED' },
        });
      await db
        .insert(chatMembershipRequests)
        .values({
          id: crypto.randomUUID(),
          conversationId,
          userId: invitee,
          invitedByUserId: actorId,
          status: 'INVITED',
        })
        .onConflictDoUpdate({
          target: [chatMembershipRequests.conversationId, chatMembershipRequests.userId],
          set: { status: 'INVITED', invitedByUserId: actorId, updatedAt: new Date() },
        });
    }
    res.status(201).json({ success: true, data: { invitedCount: invitees.length } });
  })
);

router.patch(
  '/conversations/:conversationId/members/:memberId',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const actorId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    const membership = await assertActiveMember(actorId, conversationId);
    assertConversationAdmin(membership, actorId, membership.conversation);
    const targetId = safeUserId(req.params.memberId);
    if (targetId === actorId) throw new HttpRouteError(400, 'You cannot change your own group role.');
    if (req.body?.role !== 'ADMIN' && req.body?.role !== 'MEMBER') {
      throw new HttpRouteError(400, 'Choose ADMIN or MEMBER.');
    }
    const [updated] = await db
      .update(chatMembers)
      .set({ role: req.body.role })
      .where(and(
        eq(chatMembers.conversationId, conversationId),
        eq(chatMembers.userId, targetId),
        eq(chatMembers.status, 'ACTIVE')
      ))
      .returning();
    if (!updated) throw new HttpRouteError(404, 'Active group member not found.');
    res.json({ success: true, data: updated });
  })
);

router.delete(
  '/conversations/:conversationId/members/:memberId',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const actorId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    const membership = await assertActiveMember(actorId, conversationId);
    const targetId = safeUserId(req.params.memberId);
    if (targetId !== actorId) assertConversationAdmin(membership, actorId, membership.conversation);
    if (targetId === membership.conversation.createdByUserId) {
      throw new HttpRouteError(400, 'Transfer ownership before leaving or removing the group owner.');
    }
    await db
      .update(chatMembers)
      .set({ status: 'LEFT' })
      .where(and(eq(chatMembers.conversationId, conversationId), eq(chatMembers.userId, targetId)));
    res.json({ success: true, data: { left: true } });
  })
);

router.post(
  '/conversations/:conversationId/attachments',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    await assertActiveMember(userId, conversationId);
    const fileName = requiredText(req.body?.fileName, 'File name', 120);
    const mimeType = String(req.body?.mimeType ?? 'application/octet-stream').slice(0, 120);
    const contentBase64 = typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64 : '';
    const scan = validateAndScanUpload({
      fileName,
      mimeType,
      contentBase64,
      maxSizeMb: MAX_ATTACHMENT_MB,
    });
    if (!scan.ok) throw new HttpRouteError(400, scan.error ?? 'Attachment validation failed.');
    const file = savePrivateDocumentFile({
      academicYear: String(new Date().getFullYear()),
      moduleKey: 'COLLEGE_CONNECT',
      fileName,
      contentBase64,
      title: fileName,
    });
    const [attachment] = await db
      .insert(chatAttachments)
      .values({
        id: crypto.randomUUID(),
        conversationId,
        uploadedByUserId: userId,
        fileName: fileName.replace(/[\\/\r\n]/g, '_').slice(0, 120),
        mimeType,
        sizeBytes: file.byteLength,
        storagePath: file.storagePath,
      })
      .returning();
    res.status(201).json({ success: true, data: attachment });
  })
);

router.get(
  '/attachments/:id/download',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const [attachment] = await db
      .select()
      .from(chatAttachments)
      .where(eq(chatAttachments.id, String(req.params.id)))
      .limit(1);
    if (!attachment) throw new HttpRouteError(404, 'Attachment not found.');
    await assertActiveMember(userId, attachment.conversationId);
    const file = readPrivateDocumentFile(attachment.storagePath);
    if (!file) throw new HttpRouteError(404, 'The attachment file is no longer available.');
    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Length', String(file.byteLength));
    res.setHeader('Content-Disposition', `attachment; filename="${attachment.fileName.replace(/["\r\n]/g, '_')}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(file);
  })
);

router.patch(
  '/profile',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const presence = ['ONLINE', 'BUSY', 'OFFLINE'].includes(req.body?.presence)
      ? req.body.presence
      : undefined;
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.trim().slice(0, 2048) : undefined;
    if (avatarUrl && !avatarUrl.startsWith('/') && !/^https:\/\//i.test(avatarUrl)) {
      throw new HttpRouteError(400, 'Profile picture URL must use HTTPS or a same-site path.');
    }
    await db
      .insert(chatProfiles)
      .values({
        userId,
        presence: presence ?? 'ONLINE',
        avatarUrl: avatarUrl ?? null,
        lastSeenAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: chatProfiles.userId,
        set: {
          ...(presence ? { presence } : {}),
          ...(avatarUrl !== undefined ? { avatarUrl } : {}),
          lastSeenAt: new Date(),
          updatedAt: new Date(),
        },
      });
    res.json({ success: true, data: { presence: presence ?? 'ONLINE', avatarUrl: avatarUrl ?? null } });
  })
);

router.post(
  '/conversations/:conversationId/calls',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const conversationId = String(req.params.conversationId);
    await assertActiveMember(userId, conversationId);
    const callType = ['AUDIO', 'VIDEO', 'MEETING'].includes(req.body?.callType)
      ? req.body.callType
      : 'VIDEO';
    const callId = crypto.randomUUID();
    const [call] = await db
      .insert(chatCalls)
      .values({ id: callId, conversationId, startedByUserId: userId, callType, status: 'RINGING' })
      .returning();
    await db.insert(chatCallParticipants).values({
      id: crypto.randomUUID(),
      callId,
      userId,
      joinedAt: new Date(),
    });
    const participants = await db
      .select({ userId: chatMembers.userId })
      .from(chatMembers)
      .where(and(eq(chatMembers.conversationId, conversationId), eq(chatMembers.status, 'ACTIVE')));
    const [actor] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, userId)).limit(1);
    await notifyUsers(
      participants.map((participant) => participant.userId),
      userId,
      conversationId,
      actor?.fullName ?? 'College Connect member',
      `${callType.toLowerCase()} call invitation`,
      'A member started a call. Open College Connect to join.'
    );
    res.status(201).json({ success: true, data: { ...call, joinUrl: `/portal/student/connect?call=${callId}` } });
  })
);

router.get(
  '/calls',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const calls = await db
      .select({ call: chatCalls, conversation: chatConversations })
      .from(chatMembers)
      .innerJoin(chatCalls, eq(chatMembers.conversationId, chatCalls.conversationId))
      .innerJoin(chatConversations, eq(chatCalls.conversationId, chatConversations.id))
      .where(and(eq(chatMembers.userId, userId), eq(chatMembers.status, 'ACTIVE')))
      .orderBy(desc(chatCalls.startedAt))
      .limit(60);
    res.json({ success: true, data: calls });
  })
);

router.post(
  '/calls/:id/join',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const [call] = await db.select().from(chatCalls).where(eq(chatCalls.id, String(req.params.id))).limit(1);
    if (!call || call.status === 'ENDED') throw new HttpRouteError(404, 'This call is no longer active.');
    await assertActiveMember(userId, call.conversationId);
    const [existingParticipant] = await db
      .select({ id: chatCallParticipants.id, leftAt: chatCallParticipants.leftAt })
      .from(chatCallParticipants)
      .where(and(eq(chatCallParticipants.callId, call.id), eq(chatCallParticipants.userId, userId)))
      .limit(1);
    if (!existingParticipant || existingParticipant.leftAt) {
      const [activeCount] = await db
        .select({ total: count() })
        .from(chatCallParticipants)
        .where(and(eq(chatCallParticipants.callId, call.id), isNull(chatCallParticipants.leftAt)));
      if (Number(activeCount.total) >= 8) throw new HttpRouteError(409, 'This meeting has reached its participant limit.');
    }
    await db
      .insert(chatCallParticipants)
      .values({ id: crypto.randomUUID(), callId: call.id, userId, joinedAt: new Date() })
      .onConflictDoUpdate({
        target: [chatCallParticipants.callId, chatCallParticipants.userId],
        set: { joinedAt: new Date(), leftAt: null },
      });
    await db.update(chatCalls).set({ status: 'ACTIVE' }).where(eq(chatCalls.id, call.id));
    res.json({ success: true, data: call });
  })
);

router.post(
  '/calls/:id/leave',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const callId = String(req.params.id);
    const [participant] = await db
      .select({ id: chatCallParticipants.id })
      .from(chatCallParticipants)
      .where(and(eq(chatCallParticipants.callId, callId), eq(chatCallParticipants.userId, userId)))
      .limit(1);
    if (!participant) throw new HttpRouteError(404, 'Call participant not found.');
    await db
      .update(chatCallParticipants)
      .set({ leftAt: new Date() })
      .where(and(eq(chatCallParticipants.callId, callId), eq(chatCallParticipants.userId, userId)));
    const remaining = await db
      .select({ total: count() })
      .from(chatCallParticipants)
      .where(and(eq(chatCallParticipants.callId, callId), isNull(chatCallParticipants.leftAt)));
    if (Number(remaining[0]?.total ?? 0) === 0) {
      await db.update(chatCalls).set({ status: 'ENDED', endedAt: new Date() }).where(eq(chatCalls.id, callId));
    }
    res.json({ success: true, data: { left: true } });
  })
);

router.post(
  '/presence/heartbeat',
  asyncRoute(async (req, res) => {
    await ensurePostgresSeeded();
    const userId = currentUserId(req);
    const [existingProfile] = await db
      .select({ presence: chatProfiles.presence, avatarUrl: chatProfiles.avatarUrl })
      .from(chatProfiles)
      .where(eq(chatProfiles.userId, userId))
      .limit(1);
    await db
      .insert(chatProfiles)
      .values({
        userId,
        presence: existingProfile?.presence ?? 'ONLINE',
        avatarUrl: existingProfile?.avatarUrl ?? null,
        lastSeenAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: chatProfiles.userId,
        set: { lastSeenAt: new Date(), updatedAt: new Date() },
      });
    res.json({ success: true, data: { online: true } });
  })
);

export default router;
