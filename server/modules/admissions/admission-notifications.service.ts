import crypto from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  admissionsApplications,
  notificationDeliveries,
  notificationPreferences,
  notifications,
  studentProfiles,
  users,
} from '../../../src/db/schema.ts';

export type AdmissionReviewNotificationAction =
  | 'VERIFIED'
  | 'APPROVED'
  | 'CHANGES_REQUESTED'
  | 'REJECTED'
  | 'UNDER_REVIEW';

export interface AdmissionReviewNotificationInput {
  documentId: string;
  applicationId?: string | null;
  studentProfileId?: string | null;
  studentUserId?: number | null;
  studentEmail?: string | null;
  documentTitle: string;
  registrationNumber?: string | null;
  action: AdmissionReviewNotificationAction;
  comment?: string | null;
  reviewerName?: string | null;
}

export interface AdmissionNotificationResult {
  created: boolean;
  skipped?: boolean;
  reason?: string;
  notificationId?: string;
}

export function buildAdmissionReviewNotificationCopy(
  input: Pick<
    AdmissionReviewNotificationInput,
    'action' | 'documentTitle' | 'registrationNumber' | 'comment'
  >
): { title: string; message: string; priority: 'NORMAL' | 'HIGH' } {
  const regSuffix = input.registrationNumber ? ` (${input.registrationNumber})` : '';
  const feedback = input.comment?.trim();

  switch (input.action) {
    case 'VERIFIED':
    case 'APPROVED':
      return {
        title: `Document Verified: ${input.documentTitle}`,
        message: `Your admission document "${input.documentTitle}"${regSuffix} has been verified by the Admissions Office.${feedback ? ` Note: ${feedback}` : ''}`,
        priority: 'NORMAL',
      };
    case 'CHANGES_REQUESTED':
      return {
        title: `Correction Required: ${input.documentTitle}`,
        message: `The Admissions Office requested a corrected version of "${input.documentTitle}"${regSuffix}.${feedback ? ` Reason: ${feedback}` : ''} Please open your Admission Document Centre to upload a replacement copy.`,
        priority: 'HIGH',
      };
    case 'REJECTED':
      return {
        title: `Document Rejected: ${input.documentTitle}`,
        message: `Your admission document "${input.documentTitle}"${regSuffix} received a final rejection decision.${feedback ? ` Reason: ${feedback}` : ''} Please contact the Admissions Office if you need assistance.`,
        priority: 'HIGH',
      };
    case 'UNDER_REVIEW':
    default:
      return {
        title: `Document Under Review: ${input.documentTitle}`,
        message: `Your admission document "${input.documentTitle}"${regSuffix} is now being reviewed by the Admissions Office.`,
        priority: 'NORMAL',
      };
  }
}

async function resolveRecipientUserId(
  input: AdmissionReviewNotificationInput
): Promise<number | null> {
  if (typeof input.studentUserId === 'number' && Number.isInteger(input.studentUserId) && input.studentUserId > 0) {
    return input.studentUserId;
  }

  if (input.studentProfileId) {
    const [profile] = await db
      .select({ userId: studentProfiles.userId })
      .from(studentProfiles)
      .where(eq(studentProfiles.id, input.studentProfileId))
      .limit(1);
    if (profile?.userId) return profile.userId;
  }

  if (input.applicationId) {
    const [app] = await db
      .select({
        linkedStudentId: admissionsApplications.linkedStudentId,
        email: admissionsApplications.email,
      })
      .from(admissionsApplications)
      .where(eq(admissionsApplications.id, input.applicationId))
      .limit(1);

    if (app?.linkedStudentId) {
      const [profile] = await db
        .select({ userId: studentProfiles.userId })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, app.linkedStudentId))
        .limit(1);
      if (profile?.userId) return profile.userId;
    }

    if (app?.email) {
      const [user] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, app.email.toLowerCase()))
        .limit(1);
      if (user?.id) return user.id;
    }
  }

  if (input.studentEmail) {
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.studentEmail.toLowerCase()))
      .limit(1);
    if (user?.id) return user.id;
  }

  return null;
}

/**
 * Creates a non-blocking in-app notification for an admission document review
 * using the existing notifications, notification_deliveries, and
 * notification_preferences tables. Never throws back to callers so a review
 * decision is never reversed by a notification issue.
 */
export async function notifyAdmissionDocumentReview(
  input: AdmissionReviewNotificationInput
): Promise<AdmissionNotificationResult> {
  if (!isPostgresConfigured()) {
    return {
      created: false,
      skipped: true,
      reason: 'POSTGRES_NOT_CONFIGURED',
    };
  }

  try {
    const recipientUserId = await resolveRecipientUserId(input);
    if (!recipientUserId) {
      return {
        created: false,
        skipped: true,
        reason: 'RECIPIENT_USER_NOT_FOUND',
      };
    }

    const [pref] = await db
      .select({ inAppEnabled: notificationPreferences.inAppEnabled })
      .from(notificationPreferences)
      .where(
        and(
          eq(notificationPreferences.userId, recipientUserId),
          eq(notificationPreferences.category, 'ADMISSIONS')
        )
      )
      .limit(1);

    if (pref && pref.inAppEnabled === false) {
      return {
        created: false,
        skipped: true,
        reason: 'IN_APP_DISABLED_BY_PREFERENCE',
      };
    }

    const copy = buildAdmissionReviewNotificationCopy(input);
    const notificationId = `notif-adm-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const deliveryId = `ndel-adm-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date();

    await db.insert(notifications).values({
      id: notificationId,
      recipientUserId,
      category: 'ADMISSIONS',
      priority: copy.priority,
      title: copy.title,
      message: copy.message,
      actionUrl: '/student?section=documents',
      senderName: input.reviewerName
        ? `${input.reviewerName} · Admissions Office`
        : 'HIGHTECH Admissions Office',
      metadata: {
        documentId: input.documentId,
        applicationId: input.applicationId ?? null,
        action: input.action,
        registrationNumber: input.registrationNumber ?? null,
      },
      createdAt: now,
    });

    await db.insert(notificationDeliveries).values({
      id: deliveryId,
      notificationId,
      channel: 'IN_APP',
      status: 'DELIVERED',
      attemptCount: 1,
      sentAt: now,
      createdAt: now,
    });

    return { created: true, notificationId };
  } catch (err) {
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ??
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '42P01') {
      console.warn('Admission notification skipped: notification tables are not synced in database.');
      return { created: false, skipped: true, reason: 'SCHEMA_NOT_SYNCED' };
    }
    console.warn(
      'Admission notification could not be recorded:',
      err instanceof Error ? err.message : String(err)
    );
    return { created: false, skipped: true, reason: 'DELIVERY_ERROR' };
  }
}
