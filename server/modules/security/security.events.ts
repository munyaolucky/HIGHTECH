import { securityService } from './security.service.ts';
import type { SecurityEventInput } from './security.types.ts';

let warnedMissingSecurityEventsTable = false;

function isSchemaNotSyncedError(err: unknown): boolean {
  const code =
    (err as { code?: unknown; cause?: { code?: unknown } } | null)?.code ??
    (err as { cause?: { code?: unknown } } | null)?.cause?.code;
  return code === '42P01' || code === 'SCHEMA_NOT_SYNCED';
}

export async function logSecurityEvent(input: SecurityEventInput): Promise<void> {
  try {
    await securityService.recordEvent(input);
    warnedMissingSecurityEventsTable = false;
  } catch (err) {
    if (isSchemaNotSyncedError(err)) {
      if (!warnedMissingSecurityEventsTable) {
        warnedMissingSecurityEventsTable = true;
        console.warn('Security event logging skipped: "security_events" table has not been provisioned yet (run npm run db:push).');
      }
      return;
    }
    console.error('Security event logging failed:', err);
  }
}

export async function logLoginEvent(params: {
  userId?: number | null;
  actorUid?: string | null;
  email: string;
  outcome: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'MFA_CHALLENGE';
  authMethod?: string;
  ipAddress?: string;
  userAgent?: string;
  failureReason?: string;
  deviceLabel?: string;
}): Promise<void> {
  const eventType: SecurityEventInput['eventType'] =
    params.outcome === 'SUCCESS' ? 'LOGIN_SUCCESS' : params.outcome === 'FAILED' ? 'LOGIN_FAILURE' : params.outcome === 'MFA_CHALLENGE' ? 'LOGIN_FAILURE' : 'LOGIN_FAILURE';

  const severity: SecurityEventInput['severity'] =
    params.outcome === 'SUCCESS' ? 'INFO' : params.outcome === 'BLOCKED' ? 'HIGH' : 'MEDIUM';

  await logSecurityEvent({
    eventType,
    severity,
    actorUserId: params.userId,
    description: `${params.authMethod ?? 'PASSWORD'} login ${params.outcome.toLowerCase()} for ${params.email}${params.failureReason ? ` (${params.failureReason})` : ''}`,
    resourceType: 'SESSION',
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      authMethod: params.authMethod,
      outcome: params.outcome,
      failureReason: params.failureReason,
      deviceLabel: params.deviceLabel,
    },
  });
}

export async function logPasswordEvent(params: {
  userId: number | null;
  actorUid?: string | null;
  email: string;
  eventType: 'PASSWORD_CHANGED' | 'PASSWORD_CHANGE_FAILED' | 'FIRST_LOGIN_PASSWORD_CHANGED';
  description: string;
  severity?: SecurityEventInput['severity'];
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: params.eventType,
    severity: params.severity ?? (params.eventType === 'PASSWORD_CHANGE_FAILED' ? 'HIGH' : 'INFO'),
    actorUserId: params.userId,
    description: params.description,
    resourceType: 'USER',
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logSessionEvent(params: {
  userId: number | null;
  actorUid?: string | null;
  email: string;
  eventType: 'SESSION_REVOKED' | 'DEVICE_REVOKED';
  description: string;
  severity?: SecurityEventInput['severity'];
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: params.eventType,
    severity: params.severity ?? 'INFO',
    actorUserId: params.userId,
    description: params.description,
    resourceType: 'SESSION',
    resourceId: params.resourceId,
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logPermissionEvent(params: {
  userId: number | null;
  actorUid?: string | null;
  email: string;
  targetUserId?: number | null;
  description: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: 'PERMISSION_CHANGED',
    severity: 'MEDIUM',
    actorUserId: params.userId,
    targetUserId: params.targetUserId,
    description: params.description,
    resourceType: 'USER',
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logSensitiveDataEvent(params: {
  userId: number | null;
  actorUid?: string | null;
  email: string;
  resourceType?: string;
  resourceId?: string;
  description: string;
  severity?: SecurityEventInput['severity'];
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: 'SENSITIVE_DATA_EXPORT',
    severity: params.severity ?? 'HIGH',
    actorUserId: params.userId,
    description: params.description,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logSecurityConfigurationEvent(params: {
  userId: number | null;
  actorUid?: string | null;
  email: string;
  configKey: string;
  oldValue?: string;
  newValue?: string;
  description: string;
  severity?: SecurityEventInput['severity'];
  ipAddress?: string;
  userAgent?: string;
}): Promise<void> {
  await logSecurityEvent({
    eventType: 'SYSTEM_CONFIGURATION_CHANGED',
    severity: params.severity ?? 'MEDIUM',
    actorUserId: params.userId,
    description: params.description,
    resourceType: 'CONFIGURATION',
    resourceId: params.configKey,
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      configKey: params.configKey,
      oldValue: params.oldValue,
      newValue: params.newValue,
    },
  });
}

export async function logPaymentSecurityEvent(params: {
  userId?: number | null;
  actorUid?: string | null;
  email?: string;
  description: string;
  severity?: SecurityEventInput['severity'];
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: 'PAYMENT_SECURITY_EVENT',
    severity: params.severity ?? 'HIGH',
    actorUserId: params.userId,
    description: params.description,
    resourceType: 'PAYMENT',
    resourceId: params.resourceId,
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logExamSecurityEvent(params: {
  userId?: number | null;
  actorUid?: string | null;
  email?: string;
  description: string;
  severity?: SecurityEventInput['severity'];
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: 'EXAM_SECURITY_EVENT',
    severity: params.severity ?? 'MEDIUM',
    actorUserId: params.userId,
    description: params.description,
    resourceType: 'EXAM',
    resourceId: params.resourceId,
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logBackupEvent(params: {
  userId: number | null;
  actorUid?: string | null;
  email: string;
  eventType: 'BACKUP_FAILURE' | 'RESTORE_FAILURE';
  description: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: params.eventType,
    severity: params.eventType === 'BACKUP_FAILURE' ? 'CRITICAL' : 'CRITICAL',
    actorUserId: params.userId,
    description: params.description,
    resourceType: 'BACKUP',
    resourceId: params.resourceId,
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logAccountLifecycleEvent(params: {
  userId: number | null;
  actorUid?: string | null;
  email: string;
  eventType: 'ACCOUNT_SUSPENDED' | 'ACCOUNT_REACTIVATED';
  description: string;
  severity?: SecurityEventInput['severity'];
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: params.eventType,
    severity: params.severity ?? 'HIGH',
    actorUserId: params.userId,
    description: params.description,
    resourceType: 'USER',
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logAnomalousAccessEvent(params: {
  userId?: number | null;
  actorUid?: string | null;
  email?: string;
  description: string;
  severity?: SecurityEventInput['severity'];
  resourceType?: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: 'ANOMALOUS_ACCESS_PATTERN',
    severity: params.severity ?? 'HIGH',
    actorUserId: params.userId,
    description: params.description,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logPrivilegeEscalationAttempt(params: {
  userId?: number | null;
  actorUid?: string | null;
  email?: string;
  description: string;
  resourceType?: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: 'PRIVILEGE_ESCALATION_ATTEMPT',
    severity: 'CRITICAL',
    actorUserId: params.userId,
    description: params.description,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      ...params.metadata,
    },
  });
}

export async function logBruteForceDetected(params: {
  userId?: number | null;
  actorUid?: string | null;
  email?: string;
  attemptCount: number;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await logSecurityEvent({
    eventType: 'BRUTE_FORCE_DETECTED',
    severity: 'CRITICAL',
    actorUserId: params.userId,
    description: `Brute force detected: ${params.attemptCount} failed attempts`,
    resourceType: 'USER',
    ipAddress: params.ipAddress ?? '127.0.0.1',
    userAgent: params.userAgent ?? '',
    metadata: {
      actorUid: params.actorUid,
      attemptCount: params.attemptCount,
      ...params.metadata,
    },
  });
}