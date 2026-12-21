import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  institutionalAlertAcknowledgements,
  institutionalAlerts,
  users,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { recordLCAudit } from './learningCommunication.audit.ts';
import { ensureLearningCommunicationTables, getLCStoreSlice } from './learningCommunication.bootstrap.ts';
import { resolveCourseParticipantUserIds } from './learningCommunication.enrolment.adapter.ts';
import { dispatchLCNotifications } from './learningCommunication.notifications.ts';
import {
  assertLCPermission,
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
  requiredText,
  validDate,
} from './learningCommunication.validation.ts';

const ALERT_SEVERITIES = ['NORMAL', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
const ALERT_CATEGORIES = ['EMERGENCY', 'EXAM', 'FINANCE', 'SAFETY', 'SYSTEM', 'ACADEMIC'] as const;
const TARGET_SCOPES = ['ALL', 'ROLE', 'COURSE', 'DEPARTMENT', 'USER'] as const;

async function isAlertVisibleToActor(
  actor: LCActor,
  alert: {
    status: string;
    targetScope: string;
    targetValue: string | null;
    campusId: string | null;
    expiresAt: Date | string | null;
    createdByUserId: string;
  }
): Promise<boolean> {
  const canManage = hasLCPermission(actor.role, LC_PERMISSIONS.ALERT_CREATE);
  if (alert.status === 'DRAFT' || alert.status === 'ARCHIVED') {
    return canManage && (alert.createdByUserId === actor.userId || hasLCPermission(actor.role, LC_PERMISSIONS.ALERT_PUBLISH));
  }
  if (alert.expiresAt) {
    const exp = alert.expiresAt instanceof Date ? alert.expiresAt : new Date(alert.expiresAt);
    if (exp.getTime() < Date.now() && !canManage) return false;
  }
  if (canManage && hasLCPermission(actor.role, LC_PERMISSIONS.ALERT_PUBLISH)) return true;

  if (alert.campusId && actor.campusId && alert.campusId !== actor.campusId) {
    return false;
  }
  if (alert.targetScope === 'ALL') return true;
  if (alert.targetScope === 'ROLE') {
    return String(alert.targetValue ?? '').toUpperCase() === actor.role;
  }
  if (alert.targetScope === 'DEPARTMENT') {
    return Boolean(actor.departmentId && alert.targetValue === actor.departmentId);
  }
  if (alert.targetScope === 'USER') {
    return alert.targetValue === actor.userId;
  }
  if (alert.targetScope === 'COURSE' && alert.targetValue) {
    const members = await resolveCourseParticipantUserIds(alert.targetValue);
    return members.includes(actor.userId);
  }
  return true;
}

export async function listAlerts(actor: LCActor) {
  assertLCPermission(actor, LC_PERMISSIONS.ALERT_VIEW);
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const rows = await db
      .select()
      .from(institutionalAlerts)
      .orderBy(desc(institutionalAlerts.isEmergency), desc(institutionalAlerts.createdAt))
      .limit(100);
    const acks = await db.select().from(institutionalAlertAcknowledgements);

    const visible = [];
    for (const row of rows) {
      if (!(await isAlertVisibleToActor(actor, row))) continue;
      const alertAcks = acks.filter((a) => a.alertId === row.id);
      const isExpired = Boolean(row.expiresAt && row.expiresAt.getTime() < now.getTime());
      visible.push({
        ...row,
        isExpired,
        acknowledgedByMe: alertAcks.some((a) => a.userId === actor.userId),
        acknowledgementCount: alertAcks.length,
        publishedAt: row.publishedAt?.toISOString() ?? null,
        expiresAt: row.expiresAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      });
    }
    return visible;
  }

  const slice = getLCStoreSlice();
  const visible = [];
  for (const raw of slice.alerts) {
    const row = {
      id: String(raw.id),
      title: String(raw.title),
      message: String(raw.message),
      severity: String(raw.severity ?? 'NORMAL'),
      category: String(raw.category ?? 'ACADEMIC'),
      targetScope: String(raw.targetScope ?? 'ALL'),
      targetValue: (raw.targetValue as string | null) ?? null,
      campusId: (raw.campusId as string | null) ?? null,
      isEmergency: Boolean(raw.isEmergency),
      requiresAcknowledgement: Boolean(raw.requiresAcknowledgement),
      status: String(raw.status ?? 'DRAFT'),
      publishedAt: (raw.publishedAt as string | null) ?? null,
      expiresAt: (raw.expiresAt as string | null) ?? null,
      createdByUserId: String(raw.createdByUserId),
      createdByName: String(raw.createdByName),
      createdAt: String(raw.createdAt),
    };
    if (!(await isAlertVisibleToActor(actor, row))) continue;
    const alertAcks = slice.alertAcknowledgements.filter((a) => a.alertId === row.id);
    const isExpired = Boolean(row.expiresAt && new Date(row.expiresAt).getTime() < now.getTime());
    visible.push({
      ...row,
      isExpired,
      acknowledgedByMe: alertAcks.some((a) => a.userId === actor.userId),
      acknowledgementCount: alertAcks.length,
    });
  }
  return visible.sort(
    (a, b) => Number(b.isEmergency) - Number(a.isEmergency) || b.createdAt.localeCompare(a.createdAt)
  );
}

export async function createAlert(actor: LCActor, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.ALERT_CREATE);
  const title = requiredText(body.title, 'Alert title', 220);
  const message = requiredText(body.message, 'Alert message', 4000);
  const severity = enumValue(body.severity ?? 'MEDIUM', ALERT_SEVERITIES, 'Severity');
  const category = enumValue(body.category ?? 'ACADEMIC', ALERT_CATEGORIES, 'Category');
  const targetScope = enumValue(body.targetScope ?? 'ALL', TARGET_SCOPES, 'Target scope');
  const targetValue = optionalText(body.targetValue, 120);
  const campusId = optionalId(body.campusId);
  const isEmergency = Boolean(body.isEmergency) || severity === 'CRITICAL';
  const requiresAcknowledgement = Boolean(body.requiresAcknowledgement) || isEmergency;
  const expiresAt = body.expiresAt ? validDate(body.expiresAt, 'Expiry date') : null;
  const publishImmediately = Boolean(body.publishImmediately);

  if (publishImmediately) {
    if (isEmergency) {
      assertLCPermission(
        actor,
        LC_PERMISSIONS.ALERT_PUBLISH_EMERGENCY,
        'Only authorized leadership may publish emergency broadcasts immediately.'
      );
    } else {
      assertLCPermission(
        actor,
        LC_PERMISSIONS.ALERT_PUBLISH,
        'Your role can create alert drafts; authorized leadership must publish.'
      );
    }
  }

  const id = `alt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();
  const status = publishImmediately ? 'PUBLISHED' : 'DRAFT';
  const publishedAt = publishImmediately ? now : null;

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    await db.insert(institutionalAlerts).values({
      id,
      title,
      message,
      severity,
      category,
      targetScope,
      targetValue,
      campusId,
      isEmergency,
      requiresAcknowledgement,
      status,
      publishedAt,
      expiresAt,
      createdByUserId: actor.userId,
      createdByName: actor.fullName,
      createdAt: now,
    });
  } else {
    const slice = getLCStoreSlice();
    slice.alerts.unshift({
      id,
      title,
      message,
      severity,
      category,
      targetScope,
      targetValue,
      campusId,
      isEmergency,
      requiresAcknowledgement,
      status,
      publishedAt: publishedAt ? publishedAt.toISOString() : null,
      expiresAt: expiresAt ? expiresAt.toISOString() : null,
      createdByUserId: actor.userId,
      createdByName: actor.fullName,
      createdAt: now.toISOString(),
    });
    saveDb(getDb());
  }

  await recordLCAudit({
    actor,
    module: 'ALERT',
    action: publishImmediately ? 'ALERT_PUBLISHED' : 'ALERT_DRAFTED',
    entityType: 'institutional_alert',
    entityId: id,
    details: { severity, category, targetScope, isEmergency },
  });

  if (publishImmediately) {
    await broadcastPublishedAlert(actor, {
      id,
      title,
      message,
      severity,
      category,
      targetScope,
      targetValue,
      isEmergency,
    });
  }

  const all = await listAlerts(actor);
  return all.find((a) => a.id === id) ?? { id, title, status };
}

export async function publishAlert(actor: LCActor, alertId: string) {
  assertLCPermission(actor, LC_PERMISSIONS.ALERT_PUBLISH);
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [alert] = await db
      .select()
      .from(institutionalAlerts)
      .where(eq(institutionalAlerts.id, alertId))
      .limit(1);
    if (!alert) throw new LCNotFoundError('Alert not found.');
    if (alert.isEmergency || alert.severity === 'CRITICAL') {
      assertLCPermission(actor, LC_PERMISSIONS.ALERT_PUBLISH_EMERGENCY);
    }
    await db
      .update(institutionalAlerts)
      .set({ status: 'PUBLISHED', publishedAt: now })
      .where(eq(institutionalAlerts.id, alertId));
    await broadcastPublishedAlert(actor, alert);
    return { id: alertId, status: 'PUBLISHED' };
  }

  const slice = getLCStoreSlice();
  const alert = slice.alerts.find((a) => a.id === alertId);
  if (!alert) throw new LCNotFoundError('Alert not found.');
  if (alert.isEmergency || alert.severity === 'CRITICAL') {
    assertLCPermission(actor, LC_PERMISSIONS.ALERT_PUBLISH_EMERGENCY);
  }
  alert.status = 'PUBLISHED';
  alert.publishedAt = now.toISOString();
  saveDb(getDb());
  await broadcastPublishedAlert(actor, {
    id: String(alert.id),
    title: String(alert.title),
    message: String(alert.message),
    severity: String(alert.severity),
    category: String(alert.category),
    targetScope: String(alert.targetScope),
    targetValue: (alert.targetValue as string | null) ?? null,
    isEmergency: Boolean(alert.isEmergency),
  });
  return { id: alertId, status: 'PUBLISHED' };
}

async function broadcastPublishedAlert(
  actor: LCActor,
  alert: {
    id: string;
    title: string;
    message: string;
    severity: string;
    category: string;
    targetScope: string;
    targetValue: string | null;
    isEmergency: boolean;
  }
) {
  lcSocketHub.broadcastAll({
    type: 'alert:new',
    alert: {
      id: alert.id,
      title: alert.title,
      message: alert.message,
      severity: alert.severity,
      category: alert.category,
      isEmergency: alert.isEmergency,
    },
  });

  if (alert.targetScope === 'COURSE' && alert.targetValue) {
    const members = await resolveCourseParticipantUserIds(alert.targetValue);
    if (members.length > 0) {
      await dispatchLCNotifications({
        recipientUserIds: members,
        category: 'SYSTEM',
        priority: alert.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        title: `[ALERT] ${alert.title}`,
        message: alert.message,
        senderName: actor.fullName,
      });
    }
    return;
  }

  if (alert.targetScope === 'USER' && alert.targetValue) {
    await dispatchLCNotifications({
      recipientUserIds: [alert.targetValue],
      category: 'SYSTEM',
      priority: alert.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
      title: `[ALERT] ${alert.title}`,
      message: alert.message,
      senderName: actor.fullName,
    });
    return;
  }

  if (isPostgresConfigured()) {
    const allUsers = await db.select().from(users).limit(300);
    const matching = allUsers
      .filter((u) => {
        if (u.accountStatus !== 'ACTIVE') return false;
        if (alert.targetScope === 'ROLE') {
          return String(u.primaryRole).toUpperCase() === String(alert.targetValue ?? '').toUpperCase();
        }
        return true;
      })
      .map((u) => String(u.uid || u.id));
    if (matching.length > 0) {
      await dispatchLCNotifications({
        recipientUserIds: matching,
        category: 'SYSTEM',
        priority: alert.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        title: `[ALERT] ${alert.title}`,
        message: alert.message,
        senderName: actor.fullName,
      });
    }
  }
}

export async function acknowledgeAlert(actor: LCActor, alertId: string): Promise<{ acknowledged: true }> {
  assertLCPermission(actor, LC_PERMISSIONS.ALERT_VIEW);
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [alert] = await db
      .select()
      .from(institutionalAlerts)
      .where(eq(institutionalAlerts.id, alertId))
      .limit(1);
    if (!alert) throw new LCNotFoundError('Alert not found.');

    const existing = await db
      .select()
      .from(institutionalAlertAcknowledgements)
      .where(
        and(
          eq(institutionalAlertAcknowledgements.alertId, alertId),
          eq(institutionalAlertAcknowledgements.userId, actor.userId)
        )
      )
      .limit(1);
    if (!existing[0]) {
      await db.insert(institutionalAlertAcknowledgements).values({
        id: `ack-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        alertId,
        userId: actor.userId,
        userName: actor.fullName,
        userRole: actor.role,
        acknowledgedAt: now,
      });
    }
    return { acknowledged: true };
  }

  const slice = getLCStoreSlice();
  const alert = slice.alerts.find((a) => a.id === alertId);
  if (!alert) throw new LCNotFoundError('Alert not found.');
  const exists = slice.alertAcknowledgements.some(
    (a) => a.alertId === alertId && a.userId === actor.userId
  );
  if (!exists) {
    slice.alertAcknowledgements.push({
      id: `ack-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      alertId,
      userId: actor.userId,
      userName: actor.fullName,
      userRole: actor.role,
      acknowledgedAt: now.toISOString(),
    });
    saveDb(getDb());
  }
  return { acknowledged: true };
}
