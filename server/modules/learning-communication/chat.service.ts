import crypto from 'node:crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  lcChatConversationMembers as chatConversationMembers,
  lcChatConversations as chatConversations,
  lcChatMessageReactions as chatMessageReactions,
  lcChatMessages as chatMessages,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { recordLCAudit } from './learningCommunication.audit.ts';
import { ensureLearningCommunicationTables, getLCStoreSlice } from './learningCommunication.bootstrap.ts';
import {
  assertConversationMember,
  assertCourseMemberOrLecturer,
  assertValidChatRecipients,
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
  positiveInteger,
  requiredId,
  requiredText,
  sanitizeAttachments,
} from './learningCommunication.validation.ts';

const CONVERSATION_TYPES = [
  'DIRECT',
  'GROUP',
  'COURSE',
  'DEPARTMENT',
  'SUPPORT',
  'PARENT',
  'LECTURER',
  'ADMIN',
] as const;

const MESSAGE_TYPES = ['TEXT', 'FILE', 'VOICE', 'VIDEO_CALL', 'FORWARDED'] as const;

export async function listConversations(actor: LCActor) {
  assertLCPermission(actor, LC_PERMISSIONS.CHAT_VIEW);

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const myMemberships = await db
      .select()
      .from(chatConversationMembers)
      .where(eq(chatConversationMembers.userId, actor.userId));
    if (myMemberships.length === 0) return [];

    const convIds = myMemberships.map((m) => m.conversationId);
    const conversations = await db
      .select()
      .from(chatConversations)
      .where(inArray(chatConversations.id, convIds))
      .orderBy(desc(chatConversations.lastMessageAt));

    const allMembers = await db
      .select()
      .from(chatConversationMembers)
      .where(inArray(chatConversationMembers.conversationId, convIds));

    const recentMessages = await db
      .select()
      .from(chatMessages)
      .where(inArray(chatMessages.conversationId, convIds))
      .orderBy(desc(chatMessages.createdAt));

    const membershipMap = new Map(myMemberships.map((m) => [m.conversationId, m]));
    return conversations.map((conv) => {
      const me = membershipMap.get(conv.id);
      const members = allMembers.filter((m) => m.conversationId === conv.id);
      const convMsgs = recentMessages.filter((msg) => msg.conversationId === conv.id && !msg.isDeleted);
      const lastMessage = convMsgs[0] ?? null;
      const lastReadTime = me?.lastReadAt ? me.lastReadAt.getTime() : 0;
      const unreadCount = convMsgs.filter(
        (m) => m.senderUserId !== actor.userId && m.createdAt.getTime() > lastReadTime
      ).length;
      const peer = members.find((m) => m.userId !== actor.userId);
      const displayTitle = conv.title || peer?.userName || 'Conversation';
      return {
        ...conv,
        displayTitle,
        unreadCount,
        isArchived: Boolean(me?.isArchived || conv.isArchived),
        isMuted: Boolean(me?.isMuted),
        members: members.map((m) => ({
          userId: m.userId,
          userName: m.userName,
          userRole: m.userRole,
          memberRole: m.memberRole,
          isOnline: lcSocketHub.isUserOnline(m.userId),
        })),
        lastMessage: lastMessage
          ? {
              id: lastMessage.id,
              senderName: lastMessage.senderName,
              content: lastMessage.content,
              messageType: lastMessage.messageType,
              createdAt: lastMessage.createdAt.toISOString(),
            }
          : null,
      };
    });
  }

  const slice = getLCStoreSlice();
  const myMemberships = slice.conversationMembers.filter((m) => m.userId === actor.userId);
  const myConvIds = new Set(myMemberships.map((m) => String(m.conversationId)));

  return slice.conversations
    .filter((c) => myConvIds.has(String(c.id)))
    .map((conv) => {
      const cid = String(conv.id);
      const me = myMemberships.find((m) => m.conversationId === cid);
      const members = slice.conversationMembers.filter((m) => m.conversationId === cid);
      const msgs = slice.messages
        .filter((m) => m.conversationId === cid && !m.isDeleted)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      const lastMessage = msgs[0] ?? null;
      const lastReadMs = me?.lastReadAt ? new Date(String(me.lastReadAt)).getTime() : 0;
      const unreadCount = msgs.filter(
        (m) => m.senderUserId !== actor.userId && new Date(String(m.createdAt)).getTime() > lastReadMs
      ).length;
      const peer = members.find((m) => m.userId !== actor.userId);
      return {
        ...conv,
        displayTitle: (conv.title as string | null) || String(peer?.userName ?? 'Conversation'),
        unreadCount,
        isArchived: Boolean(me?.isArchived || conv.isArchived),
        isMuted: Boolean(me?.isMuted),
        members: members.map((m) => ({
          userId: String(m.userId),
          userName: String(m.userName),
          userRole: String(m.userRole),
          memberRole: String(m.memberRole ?? 'MEMBER'),
          isOnline: lcSocketHub.isUserOnline(String(m.userId)),
        })),
        lastMessage: lastMessage
          ? {
              id: String(lastMessage.id),
              senderName: String(lastMessage.senderName),
              content: String(lastMessage.content),
              messageType: String(lastMessage.messageType),
              createdAt: String(lastMessage.createdAt),
            }
          : null,
      };
    })
    .sort((a, b) => String((b as { lastMessageAt?: string }).lastMessageAt ?? '').localeCompare(String((a as { lastMessageAt?: string }).lastMessageAt ?? '')));
}

export async function createConversation(actor: LCActor, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.CHAT_SEND);
  const type = enumValue(body.type ?? 'DIRECT', CONVERSATION_TYPES, 'Conversation type');
  if (type === 'GROUP' || type === 'COURSE' || type === 'DEPARTMENT') {
    assertLCPermission(actor, LC_PERMISSIONS.CHAT_CREATE_GROUP, 'Your role cannot create multi-member group channels.');
  }

  const recipientIds = Array.isArray(body.memberUserIds)
    ? body.memberUserIds.map((id) => String(id).trim()).filter(Boolean)
    : body.recipientUserId
    ? [requiredId(body.recipientUserId, 'recipientUserId')]
    : [];

  const courseId = optionalId(body.courseId);
  if (courseId) await assertCourseMemberOrLecturer(actor, courseId);

  const validRecipients = await assertValidChatRecipients(actor, recipientIds, type);
  if (type === 'DIRECT' && validRecipients.length !== 1) {
    throw new LCForbiddenError('Direct conversations require one verified active recipient.');
  }

  const title =
    optionalText(body.title, 180) ??
    (type === 'DIRECT' ? null : `${type.charAt(0) + type.slice(1).toLowerCase()} Channel`);
  const retentionDays = positiveInteger(body.retentionDays ?? 365, 'Retention days', 3650);

  // Deduplicate existing 1:1 DIRECT conversation between the exact two users
  if (type === 'DIRECT') {
    const existingList = await listConversations(actor);
    const targetId = validRecipients[0].userId;
    const match = existingList.find(
      (c: { type?: unknown; members?: Array<{ userId: string }> }) =>
        c.type === 'DIRECT' &&
        c.members?.length === 2 &&
        c.members.some((m) => m.userId === targetId)
    );
    if (match) return match;
  }

  const id = `conv-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();
  const memberRows = [
    {
      id: `cm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      conversationId: id,
      userId: actor.userId,
      userName: actor.fullName,
      userRole: actor.role,
      memberRole: 'OWNER',
      isMuted: false,
      isBlocked: false,
      isArchived: false,
      lastReadAt: now,
      joinedAt: now,
    },
    ...validRecipients.map((r) => ({
      id: `cm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      conversationId: id,
      userId: r.userId,
      userName: r.fullName,
      userRole: r.role,
      memberRole: 'MEMBER',
      isMuted: false,
      isBlocked: false,
      isArchived: false,
      lastReadAt: null as Date | null,
      joinedAt: now,
    })),
  ];

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    await db.insert(chatConversations).values({
      id,
      type,
      title,
      courseId,
      departmentId: optionalId(body.departmentId) ?? actor.departmentId,
      campusId: optionalId(body.campusId) ?? actor.campusId,
      retentionDays,
      createdByUserId: actor.userId,
      lastMessageAt: now,
      createdAt: now,
    });
    await db.insert(chatConversationMembers).values(memberRows);
  } else {
    const slice = getLCStoreSlice();
    slice.conversations.unshift({
      id,
      type,
      title,
      courseId,
      departmentId: optionalId(body.departmentId) ?? actor.departmentId,
      campusId: optionalId(body.campusId) ?? actor.campusId,
      retentionDays,
      isArchived: false,
      createdByUserId: actor.userId,
      lastMessageAt: now.toISOString(),
      createdAt: now.toISOString(),
    });
    for (const m of memberRows) {
      slice.conversationMembers.push({
        ...m,
        lastReadAt: m.lastReadAt ? m.lastReadAt.toISOString() : null,
        joinedAt: m.joinedAt.toISOString(),
      });
    }
    saveDb(getDb());
  }

  await recordLCAudit({
    actor,
    module: 'CHAT',
    action: 'CONVERSATION_CREATED',
    entityType: 'chat_conversation',
    entityId: id,
    details: { type, memberCount: memberRows.length },
  });

  const allConvs = (await listConversations(actor)) as unknown as Array<Record<string, unknown>>;
  return allConvs.find((c) => c.id === id) ?? { id, type, title, members: memberRows };
}

export async function listConversationMessages(actor: LCActor, conversationId: string, searchQuery?: string) {
  assertLCPermission(actor, LC_PERMISSIONS.CHAT_VIEW);
  await assertConversationMember(actor, conversationId);
  const q = String(searchQuery ?? '').trim().toLowerCase();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const msgs = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.conversationId, conversationId))
      .orderBy(chatMessages.createdAt);
    const msgIds = msgs.map((m) => m.id);
    const reactions =
      msgIds.length > 0
        ? await db.select().from(chatMessageReactions).where(inArray(chatMessageReactions.messageId, msgIds))
        : [];
    const members = await db
      .select()
      .from(chatConversationMembers)
      .where(eq(chatConversationMembers.conversationId, conversationId));

    return msgs
      .filter((m) => !q || (!m.isDeleted && m.content.toLowerCase().includes(q)))
      .map((m) => {
        const counts: Record<string, number> = {};
        for (const r of reactions.filter((x) => x.messageId === m.id)) {
          counts[r.reaction] = (counts[r.reaction] ?? 0) + 1;
        }
        const readByCount = members.filter(
          (mem) => mem.userId !== m.senderUserId && mem.lastReadAt && mem.lastReadAt >= m.createdAt
        ).length;
        return {
          ...m,
          content: m.isDeleted ? 'This message was deleted.' : m.content,
          reactionCounts: counts,
          readByCount,
          createdAt: m.createdAt.toISOString(),
        };
      });
  }

  const slice = getLCStoreSlice();
  const members = slice.conversationMembers.filter((m) => m.conversationId === conversationId);
  return slice.messages
    .filter((m) => m.conversationId === conversationId)
    .filter((m) => !q || (!m.isDeleted && String(m.content).toLowerCase().includes(q)))
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    .map((m) => {
      const counts: Record<string, number> = {};
      for (const r of slice.messageReactions.filter((x) => x.messageId === m.id)) {
        const rk = String(r.reaction);
        counts[rk] = (counts[rk] ?? 0) + 1;
      }
      const createdAtMs = new Date(String(m.createdAt)).getTime();
      const readByCount = members.filter(
        (mem) =>
          mem.userId !== m.senderUserId &&
          mem.lastReadAt &&
          new Date(String(mem.lastReadAt)).getTime() >= createdAtMs
      ).length;
      return {
        ...m,
        content: m.isDeleted ? 'This message was deleted.' : m.content,
        reactionCounts: counts,
        readByCount,
      };
    });
}

export async function sendChatMessage(actor: LCActor, conversationId: string, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.CHAT_SEND);
  await assertConversationMember(actor, conversationId);

  const messageType = enumValue(body.messageType ?? 'TEXT', MESSAGE_TYPES, 'Message type');
  const content = requiredText(body.content, 'Message content', 6000);
  const attachments = sanitizeAttachments(body.attachments);
  const replyToMessageId = optionalId(body.replyToMessageId);
  const forwardedFromId = optionalId(body.forwardedFromId);
  const id = `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  let memberUserIds: string[] = [];

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    await db.insert(chatMessages).values({
      id,
      conversationId,
      senderUserId: actor.userId,
      senderName: actor.fullName,
      senderRole: actor.role,
      messageType,
      content,
      attachments,
      replyToMessageId,
      forwardedFromId,
      createdAt: now,
    });
    await db
      .update(chatConversations)
      .set({ lastMessageAt: now })
      .where(eq(chatConversations.id, conversationId));
    await db
      .update(chatConversationMembers)
      .set({ lastReadAt: now })
      .where(
        and(
          eq(chatConversationMembers.conversationId, conversationId),
          eq(chatConversationMembers.userId, actor.userId)
        )
      );
    const members = await db
      .select()
      .from(chatConversationMembers)
      .where(eq(chatConversationMembers.conversationId, conversationId));
    memberUserIds = members.map((m) => m.userId);
  } else {
    const slice = getLCStoreSlice();
    slice.messages.push({
      id,
      conversationId,
      senderUserId: actor.userId,
      senderName: actor.fullName,
      senderRole: actor.role,
      messageType,
      content,
      attachments,
      replyToMessageId,
      forwardedFromId,
      isEdited: false,
      editedAt: null,
      isDeleted: false,
      deletedAt: null,
      isReported: false,
      createdAt: now.toISOString(),
    });
    const conv = slice.conversations.find((c) => c.id === conversationId);
    if (conv) conv.lastMessageAt = now.toISOString();
    const members = slice.conversationMembers.filter((m) => m.conversationId === conversationId);
    for (const m of members) {
      if (m.userId === actor.userId) m.lastReadAt = now.toISOString();
    }
    memberUserIds = members.map((m) => String(m.userId));
    saveDb(getDb());
  }

  const messageDto = {
    id,
    conversationId,
    senderUserId: actor.userId,
    senderName: actor.fullName,
    senderRole: actor.role,
    messageType,
    content,
    attachments,
    replyToMessageId,
    forwardedFromId,
    isEdited: false,
    isDeleted: false,
    reactionCounts: {},
    readByCount: 0,
    createdAt: now.toISOString(),
  };

  lcSocketHub.broadcastToConversation(
    conversationId,
    { type: 'message:new', conversationId, message: messageDto },
    undefined,
    memberUserIds
  );

  const otherMembers = memberUserIds.filter((uid) => uid !== actor.userId);
  if (otherMembers.length > 0) {
    await dispatchLCNotifications({
      recipientUserIds: otherMembers,
      category: 'GENERAL',
      title: `New message from ${actor.fullName}`,
      message: content.slice(0, 140),
      senderName: actor.fullName,
    });
  }

  return messageDto;
}

export async function markConversationRead(actor: LCActor, conversationId: string): Promise<{ readAt: string }> {
  await assertConversationMember(actor, conversationId);
  const now = new Date();
  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    await db
      .update(chatConversationMembers)
      .set({ lastReadAt: now })
      .where(
        and(
          eq(chatConversationMembers.conversationId, conversationId),
          eq(chatConversationMembers.userId, actor.userId)
        )
      );
  } else {
    const slice = getLCStoreSlice();
    const member = slice.conversationMembers.find(
      (m) => m.conversationId === conversationId && m.userId === actor.userId
    );
    if (member) {
      member.lastReadAt = now.toISOString();
      saveDb(getDb());
    }
  }

  lcSocketHub.broadcastToConversation(
    conversationId,
    { type: 'receipt:read', conversationId, userId: actor.userId, readAt: now.toISOString() },
    actor.userId
  );
  return { readAt: now.toISOString() };
}

export async function editOrDeleteMessage(
  actor: LCActor,
  messageId: string,
  action: 'EDIT' | 'DELETE' | 'REPORT',
  newContent?: unknown
) {
  const canModerate = hasLCPermission(actor.role, LC_PERMISSIONS.CHAT_MODERATE);
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [msg] = await db.select().from(chatMessages).where(eq(chatMessages.id, messageId)).limit(1);
    if (!msg) throw new LCNotFoundError('Message not found.');
    await assertConversationMember(actor, msg.conversationId);

    if (action === 'EDIT') {
      if (msg.senderUserId !== actor.userId) throw new LCForbiddenError('You can only edit your own messages.');
      const text = requiredText(newContent, 'Message content', 6000);
      await db
        .update(chatMessages)
        .set({ content: text, isEdited: true, editedAt: now })
        .where(eq(chatMessages.id, messageId));
      lcSocketHub.broadcastToConversation(msg.conversationId, {
        type: 'message:updated',
        conversationId: msg.conversationId,
        messageId,
        content: text,
      });
      return { ok: true };
    }

    if (action === 'DELETE') {
      if (msg.senderUserId !== actor.userId && !canModerate) {
        throw new LCForbiddenError('You cannot delete this message.');
      }
      await db
        .update(chatMessages)
        .set({ isDeleted: true, deletedAt: now })
        .where(eq(chatMessages.id, messageId));
      lcSocketHub.broadcastToConversation(msg.conversationId, {
        type: 'message:deleted',
        conversationId: msg.conversationId,
        messageId,
      });
      return { ok: true };
    }

    await db.update(chatMessages).set({ isReported: true }).where(eq(chatMessages.id, messageId));
    await recordLCAudit({
      actor,
      module: 'CHAT',
      action: 'MESSAGE_REPORTED',
      entityType: 'chat_message',
      entityId: messageId,
    });
    return { ok: true };
  }

  const slice = getLCStoreSlice();
  const msg = slice.messages.find((m) => m.id === messageId);
  if (!msg) throw new LCNotFoundError('Message not found.');
  await assertConversationMember(actor, String(msg.conversationId));

  if (action === 'EDIT') {
    if (msg.senderUserId !== actor.userId) throw new LCForbiddenError('You can only edit your own messages.');
    const text = requiredText(newContent, 'Message content', 6000);
    msg.content = text;
    msg.isEdited = true;
    msg.editedAt = now.toISOString();
    saveDb(getDb());
    lcSocketHub.broadcastToConversation(String(msg.conversationId), {
      type: 'message:updated',
      conversationId: String(msg.conversationId),
      messageId,
      content: text,
    });
    return { ok: true };
  }
  if (action === 'DELETE') {
    if (msg.senderUserId !== actor.userId && !canModerate) {
      throw new LCForbiddenError('You cannot delete this message.');
    }
    msg.isDeleted = true;
    msg.deletedAt = now.toISOString();
    saveDb(getDb());
    lcSocketHub.broadcastToConversation(String(msg.conversationId), {
      type: 'message:deleted',
      conversationId: String(msg.conversationId),
      messageId,
    });
    return { ok: true };
  }
  msg.isReported = true;
  saveDb(getDb());
  return { ok: true };
}

export async function toggleMessageReaction(actor: LCActor, messageId: string, reactionRaw: unknown) {
  const reaction = requiredText(reactionRaw, 'Reaction', 24);
  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [msg] = await db.select().from(chatMessages).where(eq(chatMessages.id, messageId)).limit(1);
    if (!msg) throw new LCNotFoundError('Message not found.');
    await assertConversationMember(actor, msg.conversationId);

    const existing = await db
      .select()
      .from(chatMessageReactions)
      .where(
        and(
          eq(chatMessageReactions.messageId, messageId),
          eq(chatMessageReactions.userId, actor.userId),
          eq(chatMessageReactions.reaction, reaction)
        )
      )
      .limit(1);
    if (existing[0]) {
      await db.delete(chatMessageReactions).where(eq(chatMessageReactions.id, existing[0].id));
      return { active: false };
    }
    await db.insert(chatMessageReactions).values({
      id: `mrc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      messageId,
      userId: actor.userId,
      reaction,
    });
    return { active: true };
  }

  const slice = getLCStoreSlice();
  const msg = slice.messages.find((m) => m.id === messageId);
  if (!msg) throw new LCNotFoundError('Message not found.');
  await assertConversationMember(actor, String(msg.conversationId));
  const idx = slice.messageReactions.findIndex(
    (r) => r.messageId === messageId && r.userId === actor.userId && r.reaction === reaction
  );
  if (idx >= 0) {
    slice.messageReactions.splice(idx, 1);
    saveDb(getDb());
    return { active: false };
  }
  slice.messageReactions.push({
    id: `mrc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    messageId,
    userId: actor.userId,
    reaction,
    createdAt: new Date().toISOString(),
  });
  saveDb(getDb());
  return { active: true };
}

export async function updateConversationPrefs(
  actor: LCActor,
  conversationId: string,
  body: Record<string, unknown>
) {
  await assertConversationMember(actor, conversationId);
  const patch: { isArchived?: boolean; isMuted?: boolean } = {};
  if (typeof body.isArchived === 'boolean') patch.isArchived = body.isArchived;
  if (typeof body.isMuted === 'boolean') patch.isMuted = body.isMuted;

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    await db
      .update(chatConversationMembers)
      .set(patch)
      .where(
        and(
          eq(chatConversationMembers.conversationId, conversationId),
          eq(chatConversationMembers.userId, actor.userId)
        )
      );
  } else {
    const slice = getLCStoreSlice();
    const member = slice.conversationMembers.find(
      (m) => m.conversationId === conversationId && m.userId === actor.userId
    );
    if (member) {
      Object.assign(member, patch);
      saveDb(getDb());
    }
  }
  return { ok: true, ...patch };
}
