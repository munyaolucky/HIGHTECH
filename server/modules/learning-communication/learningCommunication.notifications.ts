import crypto from 'node:crypto';
import { eq, inArray, or } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  notificationDeliveries,
  notificationPreferences,
  notifications,
  users,
} from '../../../src/db/schema.ts';
import { lcSocketHub } from './learningCommunication.socket.ts';

export interface LCNotificationPayload {
  recipientUserIds: string[];
  category: 'ACADEMIC' | 'GENERAL' | 'SECURITY' | 'FINANCE' | 'DOCUMENT' | 'SYSTEM';
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  title: string;
  message: string;
  actionUrl?: string;
  senderName?: string;
  metadata?: Record<string, unknown>;
}

export async function dispatchLCNotifications(payload: LCNotificationPayload): Promise<number> {
  const uniqueRecipients = Array.from(new Set(payload.recipientUserIds.filter(Boolean)));
  if (uniqueRecipients.length === 0) return 0;

  const priority = payload.priority ?? 'NORMAL';
  const senderName = payload.senderName ?? 'HIGHTECH Learning & Communication';
  const actionUrl = payload.actionUrl ?? '/portal/student/learning-communication';
  const now = new Date();

  let persistedCount = 0;

  if (isPostgresConfigured()) {
    try {
      const numericIds = uniqueRecipients
        .filter((id) => /^\d+$/.test(id))
        .map((id) => Number(id));
      const uidStrings = uniqueRecipients;

      const matchedUsers = await db
        .select()
        .from(users)
        .where(
          numericIds.length > 0
            ? or(inArray(users.uid, uidStrings), inArray(users.id, numericIds))
            : inArray(users.uid, uidStrings)
        );

      const userIds = matchedUsers.map((u) => u.id);
      const prefs =
        userIds.length > 0
          ? await db
              .select()
              .from(notificationPreferences)
              .where(inArray(notificationPreferences.userId, userIds))
          : [];

      const prefByUser = new Map(
        prefs
          .filter((p) => p.category === payload.category)
          .map((p) => [p.userId, p])
      );

      for (const user of matchedUsers) {
        const pref = prefByUser.get(user.id);
        const allowInApp = pref ? pref.inAppEnabled : true;
        if (!allowInApp && priority !== 'CRITICAL') continue;

        const notificationId = `ntf-lc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
        await db.insert(notifications).values({
          id: notificationId,
          recipientUserId: user.id,
          category: payload.category,
          priority,
          title: payload.title,
          message: payload.message,
          actionUrl,
          senderName,
          metadata: payload.metadata ?? {},
          createdAt: now,
        });

        await db.insert(notificationDeliveries).values({
          id: `ntd-lc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          notificationId,
          channel: 'IN_APP',
          status: 'DELIVERED',
          sentAt: now,
          createdAt: now,
        });

        persistedCount += 1;
      }
    } catch {
      // Non-fatal notification persistence issue; still emit live socket signal below
    }
  }

  for (const recipientId of uniqueRecipients) {
    lcSocketHub.sendToUser(recipientId, {
      type: 'notification:new',
      category: payload.category,
      priority,
      title: payload.title,
      message: payload.message,
      actionUrl,
      senderName,
      createdAt: now.toISOString(),
    });
  }

  return persistedCount || uniqueRecipients.length;
}
