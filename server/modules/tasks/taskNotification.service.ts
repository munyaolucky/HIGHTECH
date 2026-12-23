import nodemailer from 'nodemailer';
import { isSmsConfigured, toE164Kenya } from '../../lib/sms.ts';
import { multiProviderEmailService } from '../integrations/email/email.service.ts';
import { multiProviderSmsService } from '../integrations/sms/sms.service.ts';
import { integrationService } from '../integrations/integration.service.ts';
import { and, eq } from 'drizzle-orm';
import { db as pgDb, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  notificationDeliveries,
  notificationPreferences,
  notifications,
  users,
} from '../../../src/db/schema.ts';
import {
  getDb,
  saveDb,
  type PortalDatabase,
  type ServerStaffTask,
  type StaffTaskStatus,
  type TaskEmailOutboxRecord,
  type TaskNotificationLogRecord,
  type TaskNotificationPreferenceRecord,
} from '../../data/store.ts';
import type { AcademicReferralRecord } from '../certification/certification.types.ts';

export type TaskNotificationActor = {
  id: string;
  fullName: string;
  role: string;
  permissions: string[];
  departmentId?: string | null;
  campusId?: string | null;
  registrationNumber?: string | null;
};

export interface TaskEmailTransport {
  send(payload: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<{ messageId?: string }>;
}

const TERMINAL_STATUSES = new Set<StaffTaskStatus>(['COMPLETED', 'CANCELLED']);
const COMPUTING_DEPARTMENT_ALIASES = new Set(['dept-computing', 'cdept-ict']);

let customEmailTransport: TaskEmailTransport | null = null;

export function setTaskEmailTransportForTests(transport: TaskEmailTransport | null) {
  customEmailTransport = transport;
}

export function areTaskDepartmentsEquivalent(
  left?: string | null,
  right?: string | null,
): boolean {
  if (!left || !right) return false;
  if (left === right) return true;
  return COMPUTING_DEPARTMENT_ALIASES.has(left) && COMPUTING_DEPARTMENT_ALIASES.has(right);
}

function nowIso() {
  return new Date().toISOString();
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function ensureTaskNotificationStores(db: PortalDatabase) {
  db.taskNotificationPreferences ??= [];
  db.taskNotificationLogs ??= [];
  db.taskEmailDeliveries ??= [];
  db.taskJobRuns ??= [];
  return {
    preferences: db.taskNotificationPreferences,
    logs: db.taskNotificationLogs,
    emails: db.taskEmailDeliveries,
    jobRuns: db.taskJobRuns,
  };
}

export function getDefaultTaskNotificationPref(
  actorId: string,
): TaskNotificationPreferenceRecord {
  return {
    actorId,
    inAppEnabled: true,
    emailEnabled: true,
    smsEnabled: false,
    pushEnabled: true,
    dueReminderHours: 24,
    overdueAlertEnabled: true,
    updatedAt: nowIso(),
  };
}

export function resolveRecipientContact(
  db: PortalDatabase,
  recipientId: string,
  fallbackName?: string | null,
  fallbackRegNo?: string | null,
): {
  id: string;
  name: string;
  email: string | null;
  role: string;
  departmentId: string | null;
  active: boolean;
} {
  const staff = db.staffAccounts.find((s) => s.id === recipientId);
  if (staff) {
    const suspendedInReg = db.registrations.some(
      (r) =>
        r.email.toLowerCase() === staff.email.toLowerCase() &&
        r.portalAccessStatus === 'SUSPENDED',
    );
    return {
      id: staff.id,
      name: staff.fullName,
      email: staff.email || null,
      role: staff.role,
      departmentId: staff.departmentId || null,
      active: staff.status === 'ACTIVE' && !suspendedInReg,
    };
  }

  const student = db.studentAccounts.find(
    (st) =>
      st.id === recipientId ||
      (fallbackRegNo &&
        st.admissionNumber.toUpperCase() === fallbackRegNo.trim().toUpperCase()),
  );
  if (student) {
    const suspendedInReg = db.registrations.some(
      (r) =>
        r.email.toLowerCase() === student.email.toLowerCase() &&
        r.portalAccessStatus === 'SUSPENDED',
    );
    const progQuery = student.programme.trim().toLowerCase();
    const programme =
      db.programmes.find(
        (p) =>
          p.name.toLowerCase() === progQuery ||
          p.code.toLowerCase() === progQuery,
      ) ??
      db.programmes.find(
        (p) =>
          p.name.toLowerCase().includes(progQuery) ||
          progQuery.includes(p.name.toLowerCase()),
      );
    return {
      id: student.id,
      name: student.fullName,
      email: student.email || null,
      role: 'STUDENT',
      departmentId: programme?.departmentId || null,
      active: student.status === 'ACTIVE' && !suspendedInReg,
    };
  }

  return {
    id: recipientId,
    name: fallbackName || 'Portal User',
    email: null,
    role: 'USER',
    departmentId: null,
    active: true,
  };
}

function buildSmtpTransport(): TaskEmailTransport | null {
  if (customEmailTransport) return customEmailTransport;
  const host = (process.env.SMTP_HOST || '').trim();
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
  });

  return {
    async send(payload) {
      const info = await transporter.sendMail({
        from: payload.from,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });
      return { messageId: info?.messageId };
    },
  };
}

function renderTaskEmailBodies(params: {
  recipientName: string;
  title: string;
  message: string;
  task?: ServerStaffTask | null;
  eventType: TaskNotificationLogRecord['eventType'];
}) {
  const dueLine = params.task?.dueAt
    ? `Due Date: ${new Date(params.task.dueAt).toUTCString()}`
    : 'Due Date: Not specified';
  const priorityLine = `Priority: ${params.task?.priority || 'NORMAL'}`;
  const statusLine = `Status: ${params.task?.status || 'ACTIVE'}`;
  const portalUrl = (process.env.APP_URL || '').trim();
  const actionLine = portalUrl ? `Open Task Centre: ${portalUrl}` : 'Sign in to the HI-TECH College Portal Task Centre to review and take action.';

  const textBody = [
    `Hello ${params.recipientName},`,
    '',
    params.message,
    '',
    params.task ? `Task: ${params.task.title}` : '',
    params.task ? priorityLine : '',
    params.task ? statusLine : '',
    params.task ? dueLine : '',
    '',
    actionLine,
    '',
    'HI-TECH College Academic & Institutional Task Centre',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const safeName = escapeHtml(params.recipientName);
  const safeTitle = escapeHtml(params.title);
  const safeMsg = escapeHtml(params.message);
  const safeTaskTitle = params.task ? escapeHtml(params.task.title) : '';
  const safePriority = escapeHtml(params.task?.priority || 'NORMAL');
  const safeStatus = escapeHtml(params.task?.status || 'ACTIVE');
  const safeDue = params.task?.dueAt
    ? escapeHtml(new Date(params.task.dueAt).toUTCString())
    : 'Not specified';

  const htmlBody = `<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; background: #f8fafc; padding: 24px;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
    <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #1769AA;">
      HI-TECH College · Task Centre Notification (${escapeHtml(params.eventType)})
    </p>
    <h2 style="margin: 0 0 12px; font-size: 18px; color: #102D50;">${safeTitle}</h2>
    <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #334155;">Hello ${safeName},</p>
    <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #1e293b;">${safeMsg}</p>
    ${
      params.task
        ? `<table style="width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; background: #f8fafc; border: 1px solid #e2e8f0;">
      <tr><td style="padding: 8px 12px; font-weight: 600; color: #475569;">Task</td><td style="padding: 8px 12px; color: #0f172a;">${safeTaskTitle}</td></tr>
      <tr><td style="padding: 8px 12px; font-weight: 600; color: #475569;">Priority</td><td style="padding: 8px 12px; color: #0f172a;">${safePriority}</td></tr>
      <tr><td style="padding: 8px 12px; font-weight: 600; color: #475569;">Status</td><td style="padding: 8px 12px; color: #0f172a;">${safeStatus}</td></tr>
      <tr><td style="padding: 8px 12px; font-weight: 600; color: #475569;">Deadline</td><td style="padding: 8px 12px; color: #0f172a;">${safeDue}</td></tr>
    </table>`
        : ''
    }
    <p style="margin: 0; font-size: 12px; color: #64748b;">${escapeHtml(actionLine)}</p>
  </div>
</body>
</html>`;

  return { textBody, htmlBody };
}

async function mirrorNotificationToPostgres(params: {
  recipientEmail: string | null;
  portalNotificationId: string;
  eventType: TaskNotificationLogRecord['eventType'];
  priority: string;
  title: string;
  message: string;
  actionUrl: string;
  channels: TaskNotificationLogRecord['channels'];
  emailStatus: TaskNotificationLogRecord['emailStatus'];
  taskId: string;
}) {
  if (!isPostgresConfigured() || !params.recipientEmail) return;
  try {
    const [pgUser] = await pgDb
      .select({ id: users.id, accountStatus: users.accountStatus })
      .from(users)
      .where(
        and(
          eq(users.email, params.recipientEmail.toLowerCase()),
          eq(users.accountStatus, 'ACTIVE'),
        ),
      )
      .limit(1);

    if (!pgUser) return;

    const [prefRow] = await pgDb
      .select({ inAppEnabled: notificationPreferences.inAppEnabled })
      .from(notificationPreferences)
      .where(
        and(
          eq(notificationPreferences.userId, pgUser.id),
          eq(notificationPreferences.category, 'ACADEMIC'),
        ),
      )
      .limit(1);

    if (prefRow && !prefRow.inAppEnabled) return;

    await pgDb.insert(notifications).values({
      id: params.portalNotificationId,
      recipientUserId: pgUser.id,
      category: 'ACADEMIC',
      priority:
        params.priority === 'CRITICAL' || params.priority === 'HIGH'
          ? params.priority
          : 'NORMAL',
      title: params.title,
      message: params.message,
      actionUrl: params.actionUrl,
      senderName: 'Task Centre Automation',
      metadata: {
        taskId: params.taskId,
        eventType: params.eventType,
      },
    });

    for (const channel of params.channels) {
      const deliveryStatus =
        channel === 'EMAIL'
          ? params.emailStatus === 'SENT'
            ? 'SENT'
            : params.emailStatus === 'FAILED'
              ? 'FAILED'
              : 'QUEUED'
          : 'DELIVERED';

      await pgDb.insert(notificationDeliveries).values({
        id: makeId('ndel'),
        notificationId: params.portalNotificationId,
        channel,
        status: deliveryStatus,
      });
    }
  } catch {
    // PostgreSQL notification mirroring is best-effort and must never fail task mutations
  }
}

function dispatchEmailRecord(
  db: PortalDatabase,
  params: {
    notificationLog: TaskNotificationLogRecord;
    task?: ServerStaffTask | null;
    recipientEmail: string;
    recipientName: string;
    title: string;
    message: string;
    eventType: TaskNotificationLogRecord['eventType'];
  },
): TaskEmailOutboxRecord {
  const { emails } = ensureTaskNotificationStores(db);
  const { textBody, htmlBody } = renderTaskEmailBodies({
    recipientName: params.recipientName,
    title: params.title,
    message: params.message,
    task: params.task,
    eventType: params.eventType,
  });

  const transport = buildSmtpTransport();
  const emailConfig = integrationService.getConfig().email;
  const hasConfiguredMultiEmail =
    !customEmailTransport &&
    integrationService
      .getProviderStatuses(process.env, integrationService.getConfig())
      .some((p) => p.domain === 'email' && p.enabled && p.configured);
  const from =
    (process.env.SMTP_FROM || '').trim() ||
    'HI-TECH College Portal <noreply@hitech.ac.ke>';

  const outbox: TaskEmailOutboxRecord = {
    id: makeId('temail'),
    notificationLogId: params.notificationLog.id,
    taskId: params.notificationLog.taskId,
    recipientId: params.notificationLog.recipientId,
    recipientName: params.recipientName,
    recipientEmail: params.recipientEmail,
    eventType: params.eventType,
    subject: `[HI-TECH Task Centre] ${params.title}`,
    textBody,
    htmlBody,
    provider: customEmailTransport
      ? 'SMTP'
      : hasConfiguredMultiEmail
        ? emailConfig.primary
        : transport
          ? 'SMTP'
          : 'PORTAL_QUEUE',
    status: 'QUEUED',
    providerMessageId: null,
    errorMessage: null,
    sentAt: null,
    createdAt: nowIso(),
  };

  emails.unshift(outbox);
  if (emails.length > 500) {
    emails.length = 500;
  }

  if (customEmailTransport) {
    void customEmailTransport
      .send({
        from,
        to: params.recipientEmail,
        subject: outbox.subject,
        text: textBody,
        html: htmlBody,
      })
      .then((res) => {
        outbox.status = 'SENT';
        outbox.providerMessageId = res?.messageId || null;
        outbox.sentAt = nowIso();
        params.notificationLog.emailStatus = 'SENT';
        saveDb(db);
      })
      .catch((err) => {
        outbox.status = 'FAILED';
        outbox.errorMessage = err instanceof Error ? err.message : 'SMTP delivery failed.';
        params.notificationLog.emailStatus = 'FAILED';
        saveDb(db);
      });
  } else if (hasConfiguredMultiEmail) {
    void multiProviderEmailService
      .send(
        {
          from,
          to: params.recipientEmail,
          subject: outbox.subject,
          text: textBody,
          html: htmlBody,
        },
        emailConfig,
      )
      .then((res) => {
        outbox.provider = res.provider;
        if (res.status === 'SENT') {
          outbox.status = 'SENT';
          outbox.providerMessageId = res.messageId || null;
          outbox.sentAt = nowIso();
          params.notificationLog.emailStatus = 'SENT';
        } else {
          outbox.status = 'FAILED';
          outbox.errorMessage = res.error || 'Email delivery failed.';
          params.notificationLog.emailStatus = 'FAILED';
        }
        saveDb(db);
      })
      .catch((err) => {
        outbox.status = 'FAILED';
        outbox.errorMessage = err instanceof Error ? err.message : 'Email delivery failed.';
        params.notificationLog.emailStatus = 'FAILED';
        saveDb(db);
      });
  }

  return outbox;
}

export async function dispatchEmailRecordAsync(
  db: PortalDatabase,
  params: {
    notificationLog: TaskNotificationLogRecord;
    task?: ServerStaffTask | null;
    recipientEmail: string;
    recipientName: string;
    title: string;
    message: string;
    eventType: TaskNotificationLogRecord['eventType'];
  },
): Promise<TaskEmailOutboxRecord> {
  const { emails } = ensureTaskNotificationStores(db);
  const { textBody, htmlBody } = renderTaskEmailBodies({
    recipientName: params.recipientName,
    title: params.title,
    message: params.message,
    task: params.task,
    eventType: params.eventType,
  });

  const transport = buildSmtpTransport();
  const emailConfig = integrationService.getConfig().email;
  const hasConfiguredMultiEmail =
    !customEmailTransport &&
    integrationService
      .getProviderStatuses(process.env, integrationService.getConfig())
      .some((p) => p.domain === 'email' && p.enabled && p.configured);
  const from =
    (process.env.SMTP_FROM || '').trim() ||
    'HI-TECH College Portal <noreply@hitech.ac.ke>';

  const outbox: TaskEmailOutboxRecord = {
    id: makeId('temail'),
    notificationLogId: params.notificationLog.id,
    taskId: params.notificationLog.taskId,
    recipientId: params.notificationLog.recipientId,
    recipientName: params.recipientName,
    recipientEmail: params.recipientEmail,
    eventType: params.eventType,
    subject: `[HI-TECH Task Centre] ${params.title}`,
    textBody,
    htmlBody,
    provider: customEmailTransport
      ? 'SMTP'
      : hasConfiguredMultiEmail
        ? emailConfig.primary
        : transport
          ? 'SMTP'
          : 'PORTAL_QUEUE',
    status: 'QUEUED',
    providerMessageId: null,
    errorMessage: null,
    sentAt: null,
    createdAt: nowIso(),
  };

  if (customEmailTransport) {
    try {
      const res = await customEmailTransport.send({
        from,
        to: params.recipientEmail,
        subject: outbox.subject,
        text: textBody,
        html: htmlBody,
      });
      outbox.status = 'SENT';
      outbox.providerMessageId = res?.messageId || null;
      outbox.sentAt = nowIso();
      params.notificationLog.emailStatus = 'SENT';
    } catch (err) {
      outbox.status = 'FAILED';
      outbox.errorMessage = err instanceof Error ? err.message : 'SMTP delivery failed.';
      params.notificationLog.emailStatus = 'FAILED';
    }
  } else if (hasConfiguredMultiEmail) {
    const res = await multiProviderEmailService.send(
      {
        from,
        to: params.recipientEmail,
        subject: outbox.subject,
        text: textBody,
        html: htmlBody,
      },
      emailConfig,
    );
    outbox.provider = res.provider;
    if (res.status === 'SENT') {
      outbox.status = 'SENT';
      outbox.providerMessageId = res.messageId || null;
      outbox.sentAt = nowIso();
      params.notificationLog.emailStatus = 'SENT';
    } else {
      outbox.status = 'FAILED';
      outbox.errorMessage = res.error || 'Email delivery failed.';
      params.notificationLog.emailStatus = 'FAILED';
    }
  }

  emails.unshift(outbox);
  if (emails.length > 500) {
    emails.length = 500;
  }

  return outbox;
}

function lookupRecipientPhone(db: PortalDatabase, recipientId: string, email: string | null): string | null {
  const staff = db.staffAccounts.find((a) => a.id === recipientId);
  if (staff?.phone) return toE164Kenya(staff.phone);
  if (email) {
    const reg = db.registrations.find((r) => r.email.toLowerCase() === email.toLowerCase());
    if (reg?.phone) return toE164Kenya(reg.phone);
  }
  return null;
}

export function dispatchTaskNotification(
  db: PortalDatabase,
  params: {
    taskId: string;
    task?: ServerStaffTask | null;
    recipientId?: string | null;
    recipientName?: string | null;
    recipientRegNo?: string | null;
    eventType: TaskNotificationLogRecord['eventType'];
    eventKey?: string;
    title: string;
    message: string;
    dedupWindowMs?: number;
    referenceMs?: number;
    forceEmailAndInApp?: boolean;
    channelsOverride?: TaskNotificationLogRecord['channels'];
  },
): TaskNotificationLogRecord | null {
  if (!params.recipientId) return null;

  const { preferences, logs } = ensureTaskNotificationStores(db);
  const contact = resolveRecipientContact(
    db,
    params.recipientId,
    params.recipientName,
    params.recipientRegNo,
  );
  if (!contact.active) {
    return null;
  }

  const pref =
    preferences.find((p) => p.actorId === contact.id || p.actorId === params.recipientId) ??
    getDefaultTaskNotificationPref(contact.id);

  if (
    (params.eventType === 'TASK_OVERDUE_ESCALATED' ||
      params.eventType === 'TASK_OVERDUE_REMINDER') &&
    !pref.overdueAlertEnabled &&
    !params.forceEmailAndInApp
  ) {
    return null;
  }

  let channels: TaskNotificationLogRecord['channels'] = [];
  if (params.channelsOverride && params.channelsOverride.length > 0) {
    channels = [...params.channelsOverride];
  } else {
    if (pref.inAppEnabled || params.forceEmailAndInApp) channels.push('IN_APP');
    if (pref.emailEnabled || params.forceEmailAndInApp) channels.push('EMAIL');
    if (pref.smsEnabled) channels.push('SMS');
    if (pref.pushEnabled) channels.push('PUSH');
    if (channels.length === 0) channels.push('IN_APP');
  }

  const refNowMs = params.referenceMs ?? Date.now();
  if (params.eventKey) {
    const duplicate = logs.find(
      (entry) =>
        entry.taskId === params.taskId &&
        (entry.recipientId === contact.id || entry.recipientId === params.recipientId) &&
        entry.eventKey === params.eventKey,
    );
    if (duplicate) return null;
  }

  if (params.dedupWindowMs && params.dedupWindowMs > 0) {
    const cutoff = refNowMs - params.dedupWindowMs;
    const recent = logs.find(
      (entry) =>
        entry.taskId === params.taskId &&
        (entry.recipientId === contact.id || entry.recipientId === params.recipientId) &&
        entry.eventType === params.eventType &&
        new Date(entry.createdAt).getTime() >= cutoff,
    );
    if (recent) return null;
  }

  const portalNotificationId = makeId('tnf-portal');
  const shouldEmail = channels.includes('EMAIL') && Boolean(contact.email);
  const entry: TaskNotificationLogRecord = {
    id: makeId('tnf'),
    taskId: params.taskId,
    recipientId: contact.id,
    recipientName: contact.name,
    recipientEmail: contact.email,
    departmentId: params.task?.departmentId || contact.departmentId,
    eventType: params.eventType,
    eventKey: params.eventKey,
    channels,
    inAppDelivered: channels.includes('IN_APP'),
    emailStatus: shouldEmail ? 'QUEUED' : 'SKIPPED',
    portalNotificationId: channels.includes('IN_APP') ? portalNotificationId : null,
    title: params.title,
    message: params.message,
    readAt: null,
    createdAt: new Date(refNowMs).toISOString(),
  };

  logs.unshift(entry);
  if (logs.length > 500) {
    logs.length = 500;
  }

  if (shouldEmail && contact.email) {
    const outbox = dispatchEmailRecord(db, {
      notificationLog: entry,
      task: params.task,
      recipientEmail: contact.email,
      recipientName: contact.name,
      title: params.title,
      message: params.message,
      eventType: params.eventType,
    });
    entry.emailStatus = outbox.status;
  }

  if (channels.includes('SMS')) {
    const phone = lookupRecipientPhone(db, contact.id, contact.email);
    const smsConfig = integrationService.getConfig().sms;
    const hasConfiguredSms =
      isSmsConfigured() ||
      integrationService
        .getProviderStatuses(process.env, integrationService.getConfig())
        .some((p) => p.domain === 'sms' && p.enabled && p.configured);
    entry.smsStatus = phone && hasConfiguredSms ? 'QUEUED' : 'SKIPPED';
    if (phone && hasConfiguredSms) {
      void multiProviderSmsService
        .send(
          { to: phone, message: `HI-TECH: ${params.title}. ${params.message}` },
          smsConfig,
        )
        .then((res) => {
          entry.smsStatus = res.status === 'SENT' || res.status === 'QUEUED' ? 'SENT' : 'FAILED';
          saveDb(db);
        })
        .catch(() => {
          entry.smsStatus = 'FAILED';
          saveDb(db);
        });
    }
  }

  if (channels.includes('IN_APP')) {
    const actionUrl = contact.role === 'STUDENT' ? '/portal/student' : '/staff/tasks';
    void mirrorNotificationToPostgres({
      recipientEmail: contact.email,
      portalNotificationId,
      eventType: params.eventType,
      priority:
        params.eventType === 'TASK_CRITICAL_ESCALATED'
          ? 'CRITICAL'
          : params.task?.priority || 'NORMAL',
      title: params.title,
      message: params.message,
      actionUrl,
      channels,
      emailStatus: entry.emailStatus ?? null,
      taskId: params.taskId,
    });
  }

  return entry;
}

export const taskNotificationService = {
  getPreferences(actorId: string): TaskNotificationPreferenceRecord {
    const db = getDb();
    const { preferences } = ensureTaskNotificationStores(db);
    return (
      preferences.find((p) => p.actorId === actorId) ??
      getDefaultTaskNotificationPref(actorId)
    );
  },

  updatePreferences(
    actorId: string,
    patch: Partial<Omit<TaskNotificationPreferenceRecord, 'actorId' | 'updatedAt'>>,
  ): TaskNotificationPreferenceRecord {
    const db = getDb();
    const { preferences } = ensureTaskNotificationStores(db);
    const existing = preferences.find((p) => p.actorId === actorId);
    const next: TaskNotificationPreferenceRecord = {
      ...(existing ?? getDefaultTaskNotificationPref(actorId)),
      ...(patch.inAppEnabled !== undefined
        ? { inAppEnabled: Boolean(patch.inAppEnabled) }
        : {}),
      ...(patch.emailEnabled !== undefined
        ? { emailEnabled: Boolean(patch.emailEnabled) }
        : {}),
      ...(patch.smsEnabled !== undefined
        ? { smsEnabled: Boolean(patch.smsEnabled) }
        : {}),
      ...(patch.pushEnabled !== undefined
        ? { pushEnabled: Boolean(patch.pushEnabled) }
        : {}),
      ...(patch.overdueAlertEnabled !== undefined
        ? { overdueAlertEnabled: Boolean(patch.overdueAlertEnabled) }
        : {}),
      ...(patch.dueReminderHours !== undefined
        ? {
            dueReminderHours: Math.min(
              168,
              Math.max(1, Math.floor(Number(patch.dueReminderHours) || 24)),
            ),
          }
        : {}),
      actorId,
      updatedAt: nowIso(),
    };
    if (existing) {
      Object.assign(existing, next);
    } else {
      preferences.unshift(next);
    }
    saveDb(db);
    return next;
  },

  listNotifications(actor: TaskNotificationActor): TaskNotificationLogRecord[] {
    const db = getDb();
    const { logs } = ensureTaskNotificationStores(db);
    return logs.filter(
      (n) =>
        n.recipientId === actor.id ||
        (actor.role === 'STUDENT' &&
          actor.registrationNumber &&
          db.studentAccounts.some(
            (s) =>
              s.id === n.recipientId &&
              s.admissionNumber.toUpperCase() === actor.registrationNumber!.toUpperCase(),
          )),
    );
  },

  markNotificationRead(
    actor: TaskNotificationActor,
    notificationId: string,
  ): TaskNotificationLogRecord {
    const db = getDb();
    const { logs } = ensureTaskNotificationStores(db);
    const entry = logs.find((n) => n.id === notificationId);
    if (!entry) {
      const err = new Error('Notification not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }

    const ownsNotification =
      entry.recipientId === actor.id ||
      (actor.role === 'STUDENT' &&
        actor.registrationNumber &&
        db.studentAccounts.some(
          (s) =>
            s.id === entry.recipientId &&
            s.admissionNumber.toUpperCase() === actor.registrationNumber!.toUpperCase(),
        ));

    if (!ownsNotification) {
      const err = new Error('You can only mark your own notifications as read.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }

    if (!entry.readAt) {
      entry.readAt = nowIso();
      saveDb(db);
    }
    return entry;
  },

  listEmailDeliveries(
    actor: TaskNotificationActor,
    opts: { taskId?: string; limit?: number } = {},
  ): TaskEmailOutboxRecord[] {
    const db = getDb();
    const { emails } = ensureTaskNotificationStores(db);
    const isInstitutionManager = [
      'ADMIN',
      'PRINCIPAL',
      'DEPUTY_PRINCIPAL',
      'ACADEMIC_DEAN',
    ].includes(actor.role);

    return emails
      .filter((item) => {
        if (opts.taskId && item.taskId !== opts.taskId) return false;
        if (item.recipientId === actor.id) return true;
        if (isInstitutionManager) return true;
        if (actor.role === 'HOD' && actor.departmentId) {
          const task = db.tasks.find((t) => t.id === item.taskId);
          return Boolean(
            task && areTaskDepartmentsEquivalent(task.departmentId, actor.departmentId),
          );
        }
        return false;
      })
      .slice(0, Math.min(200, Math.max(1, opts.limit ?? 50)));
  },

  /**
   * Automated reminder sweep: sends email + in-app reminders for BOTH upcoming
   * tasks (within recipient's configured dueReminderHours window) AND overdue tasks.
   */
  runAutomatedReminderSweep(opts: {
    windowHours?: number;
    referenceMs?: number;
    includeOverdue?: boolean;
    taskFilter?: (task: ServerStaffTask) => boolean;
  } = {}) {
    const db = getDb();
    const { preferences } = ensureTaskNotificationStores(db);
    const refMs = opts.referenceMs ?? Date.now();
    const includeOverdue = opts.includeOverdue ?? true;

    const upcomingLogs: TaskNotificationLogRecord[] = [];
    const overdueLogs: TaskNotificationLogRecord[] = [];

    for (const task of db.tasks) {
      if (opts.taskFilter && !opts.taskFilter(task)) continue;
      if (!task.dueAt || TERMINAL_STATUSES.has(task.status)) continue;

      const dueMs = new Date(task.dueAt).getTime();
      if (Number.isNaN(dueMs)) continue;

      const recipientId = task.assignedToId || task.staffId;
      if (!recipientId) continue;

      const recipientPref =
        preferences.find((p) => p.actorId === recipientId) ??
        getDefaultTaskNotificationPref(recipientId);

      const effectiveWindowHours = Math.max(
        1,
        Number(opts.windowHours ?? recipientPref.dueReminderHours ?? 24),
      );
      const windowMs = effectiveWindowHours * 60 * 60 * 1000;

      if (dueMs >= refMs && dueMs <= refMs + windowMs) {
        const log = dispatchTaskNotification(db, {
          taskId: task.id,
          task,
          recipientId,
          recipientName: task.assignedToName,
          recipientRegNo: task.assignedToRegistrationNumber,
          eventType: 'TASK_DUE_REMINDER',
          title: `Upcoming task due: ${task.title}`,
          message: `"${task.title}" is due on ${new Date(task.dueAt).toLocaleDateString()} (${task.priority || 'NORMAL'} priority).`,
          dedupWindowMs: 12 * 60 * 60 * 1000,
          referenceMs: refMs,
        });
        if (log) upcomingLogs.push(log);
      } else if (
        includeOverdue &&
        dueMs < refMs &&
        task.status !== 'SUBMITTED' &&
        task.status !== 'UNDER_REVIEW'
      ) {
        const log = dispatchTaskNotification(db, {
          taskId: task.id,
          task,
          recipientId,
          recipientName: task.assignedToName,
          recipientRegNo: task.assignedToRegistrationNumber,
          eventType: 'TASK_OVERDUE_REMINDER',
          title: `Overdue task reminder: ${task.title}`,
          message: `"${task.title}" passed its deadline (${new Date(task.dueAt).toLocaleDateString()}) and requires immediate attention.`,
          dedupWindowMs: 12 * 60 * 60 * 1000,
          referenceMs: refMs,
        });
        if (log) overdueLogs.push(log);
      }
    }

    const notificationsDispatched = [...upcomingLogs, ...overdueLogs];
    if (notificationsDispatched.length > 0) {
      saveDb(db);
    }

    const emailDispatches = notificationsDispatched.filter(
      (n) => n.channels.includes('EMAIL') && Boolean(n.recipientEmail),
    ).length;
    const inAppDispatches = notificationsDispatched.filter((n) => n.inAppDelivered).length;

    return {
      dispatchedCount: notificationsDispatched.length,
      upcomingCount: upcomingLogs.length,
      overdueCount: overdueLogs.length,
      emailDispatches,
      inAppDispatches,
      notifications: notificationsDispatched,
    };
  },

  /**
   * Triggers email alerts (plus in-app if enabled) specifically for tasks with impending deadlines.
   */
  sendImpendingDeadlineAlerts(opts: {
    windowHours?: number;
    referenceMs?: number;
    taskFilter?: (task: ServerStaffTask) => boolean;
  } = {}) {
    return this.runAutomatedReminderSweep({
      windowHours: opts.windowHours,
      referenceMs: opts.referenceMs,
      includeOverdue: false,
      taskFilter: opts.taskFilter,
    });
  },

  /**
   * Triggers in-app notifications to relevant task stakeholders (assignee, creator, watchers)
   * whenever a task's status changes, excluding the actor who initiated the transition.
   */
  notifyTaskStatusChanged(
    db: PortalDatabase,
    params: {
      task: ServerStaffTask;
      actor: { id: string; fullName: string };
      fromStatus: StaffTaskStatus;
      toStatus: StaffTaskStatus;
      note?: string;
    },
  ): TaskNotificationLogRecord[] {
    const { task, actor, fromStatus, toStatus, note } = params;
    const eventType: TaskNotificationLogRecord['eventType'] =
      toStatus === 'SUBMITTED'
        ? 'TASK_SUBMITTED'
        : toStatus === 'COMPLETED'
          ? 'TASK_APPROVED'
          : toStatus === 'REJECTED'
            ? 'TASK_REJECTED'
            : 'TASK_STATUS_CHANGED';

    const statusLabel = toStatus.replaceAll('_', ' ');
    const title =
      eventType === 'TASK_SUBMITTED'
        ? `Task submitted: ${task.title}`
        : eventType === 'TASK_APPROVED'
          ? `Task approved: ${task.title}`
          : eventType === 'TASK_REJECTED'
            ? `Task returned for revision: ${task.title}`
            : `Task status updated (${statusLabel}): ${task.title}`;

    const noteSuffix = note && note.trim() ? ` (${note.trim().slice(0, 180)})` : '';
    const message = `${actor.fullName} moved "${task.title}" from ${fromStatus.replaceAll('_', ' ')} to ${statusLabel}${noteSuffix}.`;

    const recipients = new Map<
      string,
      { id: string; name?: string | null; regNo?: string | null }
    >();

    const assigneeId = task.assignedToId || task.staffId;
    if (assigneeId && assigneeId !== actor.id) {
      recipients.set(assigneeId, {
        id: assigneeId,
        name: task.assignedToName,
        regNo: task.assignedToRegistrationNumber,
      });
    }

    if (task.createdById && task.createdById !== actor.id) {
      recipients.set(task.createdById, {
        id: task.createdById,
        name: task.createdByName,
      });
    }

    for (const watcherId of task.watcherIds ?? []) {
      if (watcherId && watcherId !== actor.id && !recipients.has(watcherId)) {
        recipients.set(watcherId, { id: watcherId });
      }
    }

    const dispatched: TaskNotificationLogRecord[] = [];
    const occurrenceKey = `${eventType}:${task.updatedAt}`;
    for (const recipient of recipients.values()) {
      const log = dispatchTaskNotification(db, {
        taskId: task.id,
        task,
        recipientId: recipient.id,
        recipientName: recipient.name,
        recipientRegNo: recipient.regNo,
        eventType,
        eventKey: occurrenceKey,
        title,
        message,
        channelsOverride: ['IN_APP'],
      });
      if (log) dispatched.push(log);
    }

    return dispatched;
  },

  /**
   * Dispatches in-app notifications for academic referral lifecycle events.
   * Student notifications are strictly sanitized and never include staff notes,
   * referral summaries, review comments, or confidential details.
   */
  notifyReferralEvent(
    db: PortalDatabase,
    params: {
      referral: AcademicReferralRecord;
      event: 'CREATED' | 'ASSIGNED' | 'ESCALATED' | 'COMPLETED' | 'CLOSED' | 'REJECTED';
      actorId?: string | null;
      actorName?: string | null;
    },
  ): TaskNotificationLogRecord[] {
    const { referral, event, actorId, actorName } = params;
    const dispatched: TaskNotificationLogRecord[] = [];
    const eventKey = `REFERRAL_${event}:${referral.updatedAt}`;
    const staffRecipients = new Map<string, { id: string; name?: string | null }>();

    if (event === 'CREATED' && referral.assignedHodId && referral.assignedHodId !== actorId) {
      staffRecipients.set(referral.assignedHodId, { id: referral.assignedHodId });
    }
    if (event === 'ASSIGNED' && referral.assignedAdvisorId && referral.assignedAdvisorId !== actorId) {
      staffRecipients.set(referral.assignedAdvisorId, {
        id: referral.assignedAdvisorId,
        name: referral.assignedAdvisorName,
      });
    }
    if (
      ['COMPLETED', 'CLOSED', 'REJECTED'].includes(event) &&
      referral.referredById &&
      referral.referredById !== actorId
    ) {
      staffRecipients.set(referral.referredById, {
        id: referral.referredById,
        name: referral.referredByName,
      });
    }
    if (event === 'ESCALATED') {
      if (referral.assignedHodId && referral.assignedHodId !== actorId) {
        staffRecipients.set(referral.assignedHodId, { id: referral.assignedHodId });
      }
      for (const staff of db.staffAccounts) {
        if (
          staff.status === 'ACTIVE' &&
          staff.id !== actorId &&
          ['ACADEMIC_DEAN', 'DEPUTY_PRINCIPAL', 'PRINCIPAL'].includes(staff.role)
        ) {
          staffRecipients.set(staff.id, { id: staff.id, name: staff.fullName });
        }
      }
    }

    const staffTitle =
      event === 'CREATED'
        ? `New academic referral (${referral.referralRef})`
        : event === 'ASSIGNED'
          ? `Academic referral assigned (${referral.referralRef})`
          : event === 'ESCALATED'
            ? `Academic referral escalated (${referral.referralRef})`
            : `Academic referral ${event.toLowerCase()} (${referral.referralRef})`;

    const staffMessage =
      event === 'CREATED'
        ? `${referral.referredByName} submitted academic referral ${referral.referralRef} for ${referral.studentName} (${referral.unitCode}).`
        : event === 'ASSIGNED'
          ? `${actorName || 'Department Head'} assigned referral ${referral.referralRef} (${referral.studentName}, ${referral.unitCode}) for follow-up.`
          : `${actorName || 'Reviewer'} marked referral ${referral.referralRef} (${referral.studentName}) as ${referral.status.replaceAll('_', ' ')}.`;

    for (const target of staffRecipients.values()) {
      const log = dispatchTaskNotification(db, {
        taskId: referral.id,
        recipientId: target.id,
        recipientName: target.name,
        eventType: event === 'ESCALATED' ? 'TASK_CRITICAL_ESCALATED' : 'TASK_STATUS_CHANGED',
        eventKey,
        title: staffTitle,
        message: staffMessage,
        channelsOverride: ['IN_APP'],
      });
      if (log) dispatched.push(log);
    }

    // Minimal student-safe status update ONLY on safe lifecycle milestones
    if (['CREATED', 'ASSIGNED', 'COMPLETED', 'CLOSED'].includes(event)) {
      const student = db.studentAccounts.find(
        (s) => s.admissionNumber.toUpperCase() === referral.studentRegNo.toUpperCase(),
      );
      if (student && student.id !== actorId) {
        const studentLog = dispatchTaskNotification(db, {
          taskId: referral.id,
          recipientId: student.id,
          recipientName: student.fullName,
          recipientRegNo: student.admissionNumber,
          eventType: 'TASK_STATUS_CHANGED',
          eventKey: `${eventKey}:STUDENT`,
          title: `Academic support update (${referral.referralRef})`,
          message: `Your academic support referral (${referral.referralRef} · ${referral.unitCode}) status is now ${referral.status.replaceAll('_', ' ')}.`,
          channelsOverride: ['IN_APP'],
        });
        if (studentLog) dispatched.push(studentLog);
      }
    }

    return dispatched;
  },
};
