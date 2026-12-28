import crypto from 'node:crypto';
import { and, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import type { Request } from 'express';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  backupRecords,
  backupSchedules,
  complianceAssessments,
  compliancePolicies,
  disasterRecoveryPlans,
  restoreRecords,
  securityConfigurations,
  securityEvents,
  securityIncidentTimeline,
  securityIncidents,
  users,
} from '../../../src/db/schema.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import type {
  SecurityEventInput,
  SecurityEventRecord,
  SecurityIncidentInput,
  SecurityIncidentRecord,
  SecurityIncidentTimelineRecord,
  SecurityEventFilters,
  SecurityIncidentFilters,
  SecurityDashboardStats,
  BackupRecordInput,
  BackupRecord,
  BackupScheduleInput,
  BackupSchedule,
  RestoreRecordInput,
  RestoreRecord,
  DisasterRecoveryPlanInput,
  DisasterRecoveryPlan,
  CompliancePolicyInput,
  CompliancePolicy,
  ComplianceAssessmentInput,
  ComplianceAssessment,
  SecurityConfigurationInput,
  SecurityConfiguration,
  BackupFilters,
  ConfigCategory,
  ConfigDataType,
} from './security.types.ts';

export class SecuritySchemaNotSyncedError extends Error {
  readonly code = 'SCHEMA_NOT_SYNCED';
  readonly statusCode = 503;

  constructor(tableName: string) {
    super(`Security table "${tableName}" has not been provisioned yet.`);
    this.name = 'SecuritySchemaNotSyncedError';
  }
}

const MISSING_TABLE_RECHECK_MS = 60_000;
let securityEventsTableState: { exists: boolean; checkedAt: number } | null = null;

async function ensureSecurityEventsTableAvailable(): Promise<boolean> {
  if (!isPostgresConfigured()) return true;
  if (securityEventsTableState?.exists) return true;
  if (
    securityEventsTableState &&
    !securityEventsTableState.exists &&
    Date.now() - securityEventsTableState.checkedAt < MISSING_TABLE_RECHECK_MS
  ) {
    return false;
  }
  const result = await db.execute(sql`SELECT to_regclass('public.security_events') AS tbl`);
  const row = (result as { rows?: Array<{ tbl?: string | null }> }).rows?.[0];
  const exists = Boolean(row?.tbl);
  securityEventsTableState = { exists, checkedAt: Date.now() };
  return exists;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

async function recordSecurityEventInternal(input: SecurityEventInput, req?: Request): Promise<SecurityEventRecord> {
  await ensurePostgresSeeded();

  const available = await ensureSecurityEventsTableAvailable();
  if (!available) {
    throw new SecuritySchemaNotSyncedError('security_events');
  }

  const id = generateId('sevt');
  const now = new Date();

  const [record] = await db
    .insert(securityEvents)
    .values({
      id,
      eventType: input.eventType,
      severity: input.severity,
      actorUserId: input.actorUserId ?? null,
      targetUserId: input.targetUserId ?? null,
      resourceType: input.resourceType ?? null,
      resourceId: input.resourceId ?? null,
      requestId: input.requestId ?? null,
      description: input.description,
      metadata: input.metadata ?? {},
      ipAddress: input.ipAddress ?? req?.ip ?? '127.0.0.1',
      userAgent: input.userAgent ?? String(req?.headers['user-agent'] ?? ''),
      createdAt: now,
    })
    .returning();

  return {
    id: record.id,
    eventType: record.eventType as SecurityEventInput['eventType'],
    severity: record.severity as SecurityEventInput['severity'],
    actorUserId: record.actorUserId,
    targetUserId: record.targetUserId,
    resourceType: record.resourceType,
    resourceId: record.resourceId,
    requestId: record.requestId,
    description: record.description,
    metadata: record.metadata as Record<string, unknown>,
    ipAddress: record.ipAddress,
    userAgent: record.userAgent,
    createdAt: record.createdAt,
  };
}

export const securityService = {
  async recordEvent(input: SecurityEventInput, req?: Request): Promise<SecurityEventRecord> {
    return recordSecurityEventInternal(input, req);
  },

  async recordEvents(inputs: SecurityEventInput[], req?: Request): Promise<SecurityEventRecord[]> {
    const results: SecurityEventRecord[] = [];
    for (const input of inputs) {
      results.push(await recordSecurityEventInternal(input, req));
    }
    return results;
  },

  async getEvents(filters: SecurityEventFilters = {}): Promise<SecurityEventRecord[]> {
    await ensurePostgresSeeded();

    const conditions = [];

    if (filters.eventType) conditions.push(eq(securityEvents.eventType, filters.eventType));
    if (filters.severity) conditions.push(eq(securityEvents.severity, filters.severity));
    if (filters.actorUserId) conditions.push(eq(securityEvents.actorUserId, filters.actorUserId));
    if (filters.targetUserId) conditions.push(eq(securityEvents.targetUserId, filters.targetUserId));
    if (filters.resourceType) conditions.push(eq(securityEvents.resourceType, filters.resourceType));
    if (filters.startDate) conditions.push(gte(securityEvents.createdAt, filters.startDate));
    if (filters.endDate) conditions.push(lte(securityEvents.createdAt, filters.endDate));

    const limit = Math.min(500, Math.max(1, filters.limit ?? 100));
    const offset = Math.max(0, filters.offset ?? 0);

    const rows = await db
      .select()
      .from(securityEvents)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(securityEvents.createdAt))
      .limit(limit)
      .offset(offset);

    return rows.map((r) => ({
      id: r.id,
      eventType: r.eventType as SecurityEventInput['eventType'],
      severity: r.severity as SecurityEventInput['severity'],
      actorUserId: r.actorUserId,
      targetUserId: r.targetUserId,
      resourceType: r.resourceType,
      resourceId: r.resourceId,
      requestId: r.requestId,
      description: r.description,
      metadata: r.metadata as Record<string, unknown>,
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
      createdAt: r.createdAt,
    }));
  },

  async getEventById(id: string): Promise<SecurityEventRecord | null> {
    await ensurePostgresSeeded();
    const [row] = await db.select().from(securityEvents).where(eq(securityEvents.id, id)).limit(1);
    if (!row) return null;
    return {
      id: row.id,
      eventType: row.eventType as SecurityEventInput['eventType'],
      severity: row.severity as SecurityEventInput['severity'],
      actorUserId: row.actorUserId,
      targetUserId: row.targetUserId,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      requestId: row.requestId,
      description: row.description,
      metadata: row.metadata as Record<string, unknown>,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      createdAt: row.createdAt,
    };
  },

  async createIncident(input: SecurityIncidentInput): Promise<SecurityIncidentRecord> {
    await ensurePostgresSeeded();

    const id = generateId('sinc');
    const now = new Date();

    const [incident] = await db
      .insert(securityIncidents)
      .values({
        id,
        title: input.title,
        description: input.description,
        severity: input.severity,
        status: 'OPEN',
        eventIds: input.eventIds ?? [],
        assignedToId: input.assignedToId ?? null,
        assignedToName: input.assignedToName ?? null,
        reportedById: input.reportedById,
        reportedByName: input.reportedByName,
        containmentActions: [],
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await this.addIncidentTimelineEntry({
      incidentId: id,
      actorId: input.reportedById,
      actorName: input.reportedByName,
      action: 'INCIDENT_CREATED',
      detail: `Incident created: ${input.title}`,
      metadata: { severity: input.severity },
    });

    return {
      id: incident.id,
      title: incident.title,
      description: incident.description,
      severity: incident.severity as SecurityIncidentInput['severity'],
      status: incident.status as SecurityIncidentRecord['status'],
      eventIds: incident.eventIds as string[],
      assignedToId: incident.assignedToId,
      assignedToName: incident.assignedToName,
      reportedById: incident.reportedById,
      reportedByName: incident.reportedByName,
      containmentActions: incident.containmentActions as string[],
      resolutionSummary: incident.resolutionSummary,
      resolvedById: incident.resolvedById,
      resolvedByName: incident.resolvedByName,
      resolvedAt: incident.resolvedAt,
      closedById: incident.closedById,
      closedByName: incident.closedByName,
      closedAt: incident.closedAt,
      createdAt: incident.createdAt,
      updatedAt: incident.updatedAt,
    };
  },

  async getIncidents(filters: SecurityIncidentFilters = {}): Promise<SecurityIncidentRecord[]> {
    await ensurePostgresSeeded();

    const conditions = [];

    if (filters.status) conditions.push(eq(securityIncidents.status, filters.status));
    if (filters.severity) conditions.push(eq(securityIncidents.severity, filters.severity));
    if (filters.assignedToId) conditions.push(eq(securityIncidents.assignedToId, filters.assignedToId));
    if (filters.reportedById) conditions.push(eq(securityIncidents.reportedById, filters.reportedById));
    if (filters.startDate) conditions.push(gte(securityIncidents.createdAt, filters.startDate));
    if (filters.endDate) conditions.push(lte(securityIncidents.createdAt, filters.endDate));

    const limit = Math.min(200, Math.max(1, filters.limit ?? 50));
    const offset = Math.max(0, filters.offset ?? 0);

    const rows = await db
      .select()
      .from(securityIncidents)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(securityIncidents.createdAt))
      .limit(limit)
      .offset(offset);

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      severity: r.severity as SecurityIncidentInput['severity'],
      status: r.status as SecurityIncidentRecord['status'],
      eventIds: r.eventIds as string[],
      assignedToId: r.assignedToId,
      assignedToName: r.assignedToName,
      reportedById: r.reportedById,
      reportedByName: r.reportedByName,
      containmentActions: r.containmentActions as string[],
      resolutionSummary: r.resolutionSummary,
      resolvedById: r.resolvedById,
      resolvedByName: r.resolvedByName,
      resolvedAt: r.resolvedAt,
      closedById: r.closedById,
      closedByName: r.closedByName,
      closedAt: r.closedAt,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  },

  async getIncidentById(id: string): Promise<SecurityIncidentRecord | null> {
    await ensurePostgresSeeded();
    const [row] = await db.select().from(securityIncidents).where(eq(securityIncidents.id, id)).limit(1);
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      severity: row.severity as SecurityIncidentInput['severity'],
      status: row.status as SecurityIncidentRecord['status'],
      eventIds: row.eventIds as string[],
      assignedToId: row.assignedToId,
      assignedToName: row.assignedToName,
      reportedById: row.reportedById,
      reportedByName: row.reportedByName,
      containmentActions: row.containmentActions as string[],
      resolutionSummary: row.resolutionSummary,
      resolvedById: row.resolvedById,
      resolvedByName: row.resolvedByName,
      resolvedAt: row.resolvedAt,
      closedById: row.closedById,
      closedByName: row.closedByName,
      closedAt: row.closedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  },

  async updateIncident(
    id: string,
    updates: Partial<Pick<SecurityIncidentRecord, 'status' | 'assignedToId' | 'assignedToName' | 'containmentActions' | 'resolutionSummary'>>,
    actorId: number,
    actorName: string
  ): Promise<SecurityIncidentRecord | null> {
    await ensurePostgresSeeded();

    const [existing] = await db.select().from(securityIncidents).where(eq(securityIncidents.id, id)).limit(1);
    if (!existing) return null;

    const now = new Date();
    const updateData: Record<string, unknown> = { updatedAt: now };

    if (updates.status) updateData.status = updates.status;
    if (updates.assignedToId !== undefined) updateData.assignedToId = updates.assignedToId;
    if (updates.assignedToName !== undefined) updateData.assignedToName = updates.assignedToName;
    if (updates.containmentActions) updateData.containmentActions = updates.containmentActions;
    if (updates.resolutionSummary !== undefined) updateData.resolutionSummary = updates.resolutionSummary;

    if (updates.status === 'RESOLVED') {
      updateData.resolvedById = actorId;
      updateData.resolvedByName = actorName;
      updateData.resolvedAt = now;
    }
    if (updates.status === 'CLOSED') {
      updateData.closedById = actorId;
      updateData.closedByName = actorName;
      updateData.closedAt = now;
    }

    await db.update(securityIncidents).set(updateData).where(eq(securityIncidents.id, id));

    await this.addIncidentTimelineEntry({
      incidentId: id,
      actorId,
      actorName,
      action: 'INCIDENT_UPDATED',
      detail: `Incident updated: ${Object.keys(updates).join(', ')}`,
      metadata: updates,
    });

    return this.getIncidentById(id);
  },

  async addIncidentTimelineEntry(input: {
    incidentId: string;
    actorId: number | null;
    actorName: string;
    action: string;
    detail: string;
    metadata?: Record<string, unknown>;
  }): Promise<SecurityIncidentTimelineRecord> {
    await ensurePostgresSeeded();

    const id = generateId('sitl');
    const now = new Date();

    const [record] = await db
      .insert(securityIncidentTimeline)
      .values({
        id,
        incidentId: input.incidentId,
        actorId: input.actorId,
        actorName: input.actorName,
        action: input.action,
        detail: input.detail,
        metadata: input.metadata ?? {},
        createdAt: now,
      })
      .returning();

    return {
      id: record.id,
      incidentId: record.incidentId,
      actorId: record.actorId,
      actorName: record.actorName,
      action: record.action,
      detail: record.detail,
      metadata: record.metadata as Record<string, unknown>,
      createdAt: record.createdAt,
    };
  },

  async getIncidentTimeline(incidentId: string): Promise<SecurityIncidentTimelineRecord[]> {
    await ensurePostgresSeeded();
    const rows = await db
      .select()
      .from(securityIncidentTimeline)
      .where(eq(securityIncidentTimeline.incidentId, incidentId))
      .orderBy(desc(securityIncidentTimeline.createdAt));
    return rows.map((r) => ({
      id: r.id,
      incidentId: r.incidentId,
      actorId: r.actorId,
      actorName: r.actorName,
      action: r.action,
      detail: r.detail,
      metadata: r.metadata as Record<string, unknown>,
      createdAt: r.createdAt,
    }));
  },

  async getDashboardStats(): Promise<SecurityDashboardStats> {
    await ensurePostgresSeeded();

    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [totalEventsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(securityEvents)
      .where(gte(securityEvents.createdAt, dayAgo));
    const totalEvents24h = totalEventsResult?.count ?? 0;

    const [criticalEventsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(securityEvents)
      .where(and(gte(securityEvents.createdAt, dayAgo), eq(securityEvents.severity, 'CRITICAL')));
    const criticalEvents24h = criticalEventsResult?.count ?? 0;

    const [openIncidentsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(securityIncidents)
      .where(eq(securityIncidents.status, 'OPEN'));
    const openIncidents = openIncidentsResult?.count ?? 0;

    const [investigatingIncidentsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(securityIncidents)
      .where(eq(securityIncidents.status, 'INVESTIGATING'));
    const investigatingIncidents = investigatingIncidentsResult?.count ?? 0;

    const [failedBackupsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(backupRecords)
      .where(and(gte(backupRecords.createdAt, weekAgo), eq(backupRecords.status, 'FAILED')));
    const failedBackups7d = failedBackupsResult?.count ?? 0;

    const [lastBackupResult] = await db
      .select()
      .from(backupRecords)
      .orderBy(desc(backupRecords.createdAt))
      .limit(1);
    const lastBackupAt = lastBackupResult?.startedAt ?? null;
    const lastBackupStatus = lastBackupResult?.status ?? null;

    const [activeSchedulesResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(backupSchedules)
      .where(eq(backupSchedules.isActive, true));
    const activeSchedules = activeSchedulesResult?.count ?? 0;

    const [configChangesResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(securityEvents)
      .where(and(gte(securityEvents.createdAt, dayAgo), eq(securityEvents.eventType, 'SYSTEM_CONFIGURATION_CHANGED')));
    const configChanges24h = configChangesResult?.count ?? 0;

    const topEventTypesRows = await db
      .select({ eventType: securityEvents.eventType, count: sql<number>`count(*)` })
      .from(securityEvents)
      .where(gte(securityEvents.createdAt, dayAgo))
      .groupBy(securityEvents.eventType)
      .orderBy(desc(sql`count(*)`))
      .limit(10);
    const topEventTypes = topEventTypesRows.map((r) => ({
      eventType: r.eventType as SecurityEventInput['eventType'],
      count: r.count,
    }));

    const severityBreakdownRows = await db
      .select({ severity: securityEvents.severity, count: sql<number>`count(*)` })
      .from(securityEvents)
      .where(gte(securityEvents.createdAt, dayAgo))
      .groupBy(securityEvents.severity);
    const severityBreakdown: Record<string, number> = {};
    for (const r of severityBreakdownRows) {
      severityBreakdown[r.severity] = r.count;
    }

    return {
      totalEvents24h,
      criticalEvents24h,
      openIncidents,
      investigatingIncidents,
      failedBackups7d,
      lastBackupAt: lastBackupAt ? new Date(lastBackupAt) : null,
      lastBackupStatus: lastBackupStatus as BackupRecord['status'] | null,
      activeSchedules,
      configChanges24h,
      topEventTypes,
      severityBreakdown: severityBreakdown as Record<'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL', number>,
    };
  },

  // Backup management
  async createBackupRecord(input: BackupRecordInput): Promise<BackupRecord> {
    await ensurePostgresSeeded();

    const id = generateId('bkp');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + (input.retentionDays ?? 30) * 24 * 60 * 60 * 1000);

    const [record] = await db
      .insert(backupRecords)
      .values({
        id,
        backupType: input.backupType,
        status: 'PENDING',
        storageLocation: input.storageLocation,
        filePath: input.filePath,
        fileSizeBytes: input.fileSizeBytes ?? 0,
        checksumSha256: input.checksumSha256 ?? null,
        tablesIncluded: input.tablesIncluded ?? [],
        startedAt: now,
        expiresAt,
        initiatedById: input.initiatedById,
        initiatedByName: input.initiatedByName,
        verificationStatus: 'PENDING',
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await this.recordEvent({
      eventType: 'SYSTEM_CONFIGURATION_CHANGED',
      severity: 'INFO',
      actorUserId: input.initiatedById,
      resourceType: 'BACKUP',
      resourceId: id,
      description: `Backup record created: ${input.backupType} backup at ${input.filePath}`,
      metadata: { backupType: input.backupType, storageLocation: input.storageLocation },
    });

    return {
      id: record.id,
      backupType: record.backupType as BackupRecord['backupType'],
      status: record.status as BackupRecord['status'],
      storageLocation: record.storageLocation as BackupRecord['storageLocation'],
      filePath: record.filePath,
      fileSizeBytes: record.fileSizeBytes,
      checksumSha256: record.checksumSha256,
      tablesIncluded: record.tablesIncluded as string[],
      startedAt: record.startedAt,
      completedAt: record.completedAt,
      expiresAt: record.expiresAt,
      initiatedById: record.initiatedById,
      initiatedByName: record.initiatedByName,
      errorMessage: record.errorMessage,
      verificationStatus: record.verificationStatus as BackupRecord['verificationStatus'],
      verifiedAt: record.verifiedAt,
      verifiedById: record.verifiedById,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  },

  async updateBackupRecord(
    id: string,
    updates: Partial<Pick<BackupRecord, 'status' | 'fileSizeBytes' | 'checksumSha256' | 'completedAt' | 'errorMessage' | 'verificationStatus' | 'verifiedAt' | 'verifiedById'>>
  ): Promise<BackupRecord | null> {
    await ensurePostgresSeeded();

    const [existing] = await db.select().from(backupRecords).where(eq(backupRecords.id, id)).limit(1);
    if (!existing) return null;

    const updateData: Record<string, unknown> = { updatedAt: new Date(), ...updates };
    await db.update(backupRecords).set(updateData).where(eq(backupRecords.id, id));

    if (updates.status === 'COMPLETED') {
      await this.recordEvent({
        eventType: 'SYSTEM_CONFIGURATION_CHANGED',
        severity: 'INFO',
        resourceType: 'BACKUP',
        resourceId: id,
        description: `Backup completed: ${existing.filePath}`,
        metadata: { backupType: existing.backupType },
      });
    } else if (updates.status === 'FAILED') {
      await this.recordEvent({
        eventType: 'BACKUP_FAILURE',
        severity: 'HIGH',
        resourceType: 'BACKUP',
        resourceId: id,
        description: `Backup failed: ${updates.errorMessage ?? 'Unknown error'}`,
        metadata: { backupType: existing.backupType, error: updates.errorMessage },
      });
    }

    return this.getBackupRecordById(id);
  },

  async getBackupRecordById(id: string): Promise<BackupRecord | null> {
    await ensurePostgresSeeded();
    const [row] = await db.select().from(backupRecords).where(eq(backupRecords.id, id)).limit(1);
    if (!row) return null;
    return {
      id: row.id,
      backupType: row.backupType as BackupRecord['backupType'],
      status: row.status as BackupRecord['status'],
      storageLocation: row.storageLocation as BackupRecord['storageLocation'],
      filePath: row.filePath,
      fileSizeBytes: row.fileSizeBytes,
      checksumSha256: row.checksumSha256,
      tablesIncluded: row.tablesIncluded as string[],
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      expiresAt: row.expiresAt,
      initiatedById: row.initiatedById,
      initiatedByName: row.initiatedByName,
      errorMessage: row.errorMessage,
      verificationStatus: row.verificationStatus as BackupRecord['verificationStatus'],
      verifiedAt: row.verifiedAt,
      verifiedById: row.verifiedById,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  },

  async getBackupRecords(filters: BackupFilters = {}): Promise<BackupRecord[]> {
    await ensurePostgresSeeded();

    const conditions = [];
    if (filters.backupType) conditions.push(eq(backupRecords.backupType, filters.backupType));
    if (filters.status) conditions.push(eq(backupRecords.status, filters.status));
    if (filters.startDate) conditions.push(gte(backupRecords.createdAt, filters.startDate));
    if (filters.endDate) conditions.push(lte(backupRecords.createdAt, filters.endDate));

    const limit = Math.min(200, Math.max(1, filters.limit ?? 50));
    const offset = Math.max(0, filters.offset ?? 0);

    const rows = await db
      .select()
      .from(backupRecords)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(backupRecords.createdAt))
      .limit(limit)
      .offset(offset);

    return rows.map((r) => ({
      id: r.id,
      backupType: r.backupType as BackupRecord['backupType'],
      status: r.status as BackupRecord['status'],
      storageLocation: r.storageLocation as BackupRecord['storageLocation'],
      filePath: r.filePath,
      fileSizeBytes: r.fileSizeBytes,
      checksumSha256: r.checksumSha256,
      tablesIncluded: r.tablesIncluded as string[],
      startedAt: r.startedAt,
      completedAt: r.completedAt,
      expiresAt: r.expiresAt,
      initiatedById: r.initiatedById,
      initiatedByName: r.initiatedByName,
      errorMessage: r.errorMessage,
      verificationStatus: r.verificationStatus as BackupRecord['verificationStatus'],
      verifiedAt: r.verifiedAt,
      verifiedById: r.verifiedById,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  },

  async createBackupSchedule(input: BackupScheduleInput): Promise<BackupSchedule> {
    await ensurePostgresSeeded();

    const id = generateId('bks');
    const now = new Date();

    const [record] = await db
      .insert(backupSchedules)
      .values({
        id,
        name: input.name,
        backupType: input.backupType,
        cronExpression: input.cronExpression,
        storageLocation: input.storageLocation,
        retentionDays: input.retentionDays ?? 30,
        tablesIncluded: input.tablesIncluded ?? [],
        isActive: true,
        createdById: input.createdById,
        createdByName: input.createdByName,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return {
      id: record.id,
      name: record.name,
      backupType: record.backupType as BackupSchedule['backupType'],
      cronExpression: record.cronExpression,
      storageLocation: record.storageLocation as BackupSchedule['storageLocation'],
      retentionDays: record.retentionDays,
      tablesIncluded: record.tablesIncluded as string[],
      isActive: record.isActive,
      lastRunAt: record.lastRunAt,
      nextRunAt: record.nextRunAt,
      lastRunStatus: record.lastRunStatus as BackupSchedule['lastRunStatus'],
      createdById: record.createdById,
      createdByName: record.createdByName,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  },

  async getBackupSchedules(): Promise<BackupSchedule[]> {
    await ensurePostgresSeeded();
    const rows = await db.select().from(backupSchedules).orderBy(desc(backupSchedules.createdAt));
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      backupType: r.backupType as BackupSchedule['backupType'],
      cronExpression: r.cronExpression,
      storageLocation: r.storageLocation as BackupSchedule['storageLocation'],
      retentionDays: r.retentionDays,
      tablesIncluded: r.tablesIncluded as string[],
      isActive: r.isActive,
      lastRunAt: r.lastRunAt,
      nextRunAt: r.nextRunAt,
      lastRunStatus: r.lastRunStatus as BackupSchedule['lastRunStatus'],
      createdById: r.createdById,
      createdByName: r.createdByName,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  },

  async updateBackupSchedule(id: string, updates: Partial<BackupSchedule>): Promise<BackupSchedule | null> {
    await ensurePostgresSeeded();
    const [existing] = await db.select().from(backupSchedules).where(eq(backupSchedules.id, id)).limit(1);
    if (!existing) return null;

    const updateData: Record<string, unknown> = { updatedAt: new Date(), ...updates };
    await db.update(backupSchedules).set(updateData).where(eq(backupSchedules.id, id));
    const [updated] = await db.select().from(backupSchedules).where(eq(backupSchedules.id, id)).limit(1);
    return updated ? {
      id: updated.id,
      name: updated.name,
      backupType: updated.backupType as BackupSchedule['backupType'],
      cronExpression: updated.cronExpression,
      storageLocation: updated.storageLocation as BackupSchedule['storageLocation'],
      retentionDays: updated.retentionDays,
      tablesIncluded: updated.tablesIncluded as string[],
      isActive: updated.isActive,
      lastRunAt: updated.lastRunAt,
      nextRunAt: updated.nextRunAt,
      lastRunStatus: updated.lastRunStatus as BackupSchedule['lastRunStatus'],
      createdById: updated.createdById,
      createdByName: updated.createdByName,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    } : null;
  },

  // Restore management
  async createRestoreRecord(input: RestoreRecordInput): Promise<RestoreRecord> {
    await ensurePostgresSeeded();

    const id = generateId('rst');
    const now = new Date();

    const [record] = await db
      .insert(restoreRecords)
      .values({
        id,
        backupRecordId: input.backupRecordId,
        status: 'PENDING',
        restoreType: input.restoreType,
        targetTables: input.targetTables ?? [],
        pointInTime: input.pointInTime ?? null,
        startedAt: now,
        initiatedById: input.initiatedById,
        initiatedByName: input.initiatedByName,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await this.recordEvent({
      eventType: 'SYSTEM_CONFIGURATION_CHANGED',
      severity: 'MEDIUM',
      actorUserId: input.initiatedById,
      resourceType: 'BACKUP',
      resourceId: input.backupRecordId,
      description: `Restore initiated: ${input.restoreType} restore from backup ${input.backupRecordId}`,
      metadata: { restoreType: input.restoreType, targetTables: input.targetTables },
    });

    return {
      id: record.id,
      backupRecordId: record.backupRecordId,
      status: record.status as RestoreRecord['status'],
      restoreType: record.restoreType as RestoreRecord['restoreType'],
      targetTables: record.targetTables as string[],
      pointInTime: record.pointInTime,
      startedAt: record.startedAt,
      completedAt: record.completedAt,
      initiatedById: record.initiatedById,
      initiatedByName: record.initiatedByName,
      validatedById: record.validatedById,
      validatedByName: record.validatedByName,
      validatedAt: record.validatedAt,
      errorMessage: record.errorMessage,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  },

  async updateRestoreRecord(
    id: string,
    updates: Partial<Pick<RestoreRecord, 'status' | 'completedAt' | 'validatedById' | 'validatedByName' | 'validatedAt' | 'errorMessage'>>
  ): Promise<RestoreRecord | null> {
    await ensurePostgresSeeded();

    const [existing] = await db.select().from(restoreRecords).where(eq(restoreRecords.id, id)).limit(1);
    if (!existing) return null;

    const updateData: Record<string, unknown> = { updatedAt: new Date(), ...updates };
    await db.update(restoreRecords).set(updateData).where(eq(restoreRecords.id, id));

    if (updates.status === 'COMPLETED') {
      await this.recordEvent({
        eventType: 'SYSTEM_CONFIGURATION_CHANGED',
        severity: 'INFO',
        resourceType: 'BACKUP',
        resourceId: existing.backupRecordId,
        description: `Restore completed: ${existing.restoreType} restore from backup ${existing.backupRecordId}`,
        metadata: { restoreType: existing.restoreType },
      });
    } else if (updates.status === 'FAILED') {
      await this.recordEvent({
        eventType: 'RESTORE_FAILURE',
        severity: 'CRITICAL',
        resourceType: 'BACKUP',
        resourceId: existing.backupRecordId,
        description: `Restore failed: ${updates.errorMessage ?? 'Unknown error'}`,
        metadata: { restoreType: existing.restoreType, error: updates.errorMessage },
      });
    }

    return this.getRestoreRecordById(id);
  },

  async getRestoreRecordById(id: string): Promise<RestoreRecord | null> {
    await ensurePostgresSeeded();
    const [row] = await db.select().from(restoreRecords).where(eq(restoreRecords.id, id)).limit(1);
    if (!row) return null;
    return {
      id: row.id,
      backupRecordId: row.backupRecordId,
      status: row.status as RestoreRecord['status'],
      restoreType: row.restoreType as RestoreRecord['restoreType'],
      targetTables: row.targetTables as string[],
      pointInTime: row.pointInTime,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      initiatedById: row.initiatedById,
      initiatedByName: row.initiatedByName,
      validatedById: row.validatedById,
      validatedByName: row.validatedByName,
      validatedAt: row.validatedAt,
      errorMessage: row.errorMessage,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  },

  async getRestoreRecords(backupRecordId?: string): Promise<RestoreRecord[]> {
    await ensurePostgresSeeded();
    const conditions = backupRecordId ? [eq(restoreRecords.backupRecordId, backupRecordId)] : [];
    const rows = await db
      .select()
      .from(restoreRecords)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(restoreRecords.createdAt));
    return rows.map((r) => ({
      id: r.id,
      backupRecordId: r.backupRecordId,
      status: r.status as RestoreRecord['status'],
      restoreType: r.restoreType as RestoreRecord['restoreType'],
      targetTables: r.targetTables as string[],
      pointInTime: r.pointInTime,
      startedAt: r.startedAt,
      completedAt: r.completedAt,
      initiatedById: r.initiatedById,
      initiatedByName: r.initiatedByName,
      validatedById: r.validatedById,
      validatedByName: r.validatedByName,
      validatedAt: r.validatedAt,
      errorMessage: r.errorMessage,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  },

  // Disaster Recovery Plans
  async createDisasterRecoveryPlan(input: DisasterRecoveryPlanInput): Promise<DisasterRecoveryPlan> {
    await ensurePostgresSeeded();

    const id = generateId('drp');
    const now = new Date();

    const [record] = await db
      .insert(disasterRecoveryPlans)
      .values({
        id,
        name: input.name,
        description: input.description,
        rpoMinutes: input.rpoMinutes ?? 60,
        rtoMinutes: input.rtoMinutes ?? 240,
        triggerConditions: input.triggerConditions ?? [],
        recoverySteps: input.recoverySteps ?? [],
        contacts: input.contacts ?? [],
        isActive: true,
        createdById: input.createdById,
        createdByName: input.createdByName,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return {
      id: record.id,
      name: record.name,
      description: record.description,
      rpoMinutes: record.rpoMinutes,
      rtoMinutes: record.rtoMinutes,
      triggerConditions: record.triggerConditions as string[],
      recoverySteps: record.recoverySteps as DisasterRecoveryPlan['recoverySteps'],
      contacts: record.contacts as DisasterRecoveryPlan['contacts'],
      lastTestedAt: record.lastTestedAt,
      lastTestedById: record.lastTestedById,
      lastTestedByName: record.lastTestedByName,
      testResult: record.testResult as DisasterRecoveryPlan['testResult'],
      testNotes: record.testNotes,
      isActive: record.isActive,
      createdById: record.createdById,
      createdByName: record.createdByName,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  },

  async getDisasterRecoveryPlans(): Promise<DisasterRecoveryPlan[]> {
    await ensurePostgresSeeded();
    const rows = await db.select().from(disasterRecoveryPlans).orderBy(desc(disasterRecoveryPlans.createdAt));
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      rpoMinutes: r.rpoMinutes,
      rtoMinutes: r.rtoMinutes,
      triggerConditions: r.triggerConditions as string[],
      recoverySteps: r.recoverySteps as DisasterRecoveryPlan['recoverySteps'],
      contacts: r.contacts as DisasterRecoveryPlan['contacts'],
      lastTestedAt: r.lastTestedAt,
      lastTestedById: r.lastTestedById,
      lastTestedByName: r.lastTestedByName,
      testResult: r.testResult as DisasterRecoveryPlan['testResult'],
      testNotes: r.testNotes,
      isActive: r.isActive,
      createdById: r.createdById,
      createdByName: r.createdByName,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  },

  async updateDisasterRecoveryPlan(id: string, updates: Partial<DisasterRecoveryPlan>): Promise<DisasterRecoveryPlan | null> {
    await ensurePostgresSeeded();
    const [existing] = await db.select().from(disasterRecoveryPlans).where(eq(disasterRecoveryPlans.id, id)).limit(1);
    if (!existing) return null;

    const updateData: Record<string, unknown> = { updatedAt: new Date(), ...updates };
    await db.update(disasterRecoveryPlans).set(updateData).where(eq(disasterRecoveryPlans.id, id));
    const [updated] = await db.select().from(disasterRecoveryPlans).where(eq(disasterRecoveryPlans.id, id)).limit(1);
    return updated ? {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      rpoMinutes: updated.rpoMinutes,
      rtoMinutes: updated.rtoMinutes,
      triggerConditions: updated.triggerConditions as string[],
      recoverySteps: updated.recoverySteps as DisasterRecoveryPlan['recoverySteps'],
      contacts: updated.contacts as DisasterRecoveryPlan['contacts'],
      lastTestedAt: updated.lastTestedAt,
      lastTestedById: updated.lastTestedById,
      lastTestedByName: updated.lastTestedByName,
      testResult: updated.testResult as DisasterRecoveryPlan['testResult'],
      testNotes: updated.testNotes,
      isActive: updated.isActive,
      createdById: updated.createdById,
      createdByName: updated.createdByName,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    } : null;
  },

  // Compliance Policies
  async createCompliancePolicy(input: CompliancePolicyInput): Promise<CompliancePolicy> {
    await ensurePostgresSeeded();

    const id = generateId('cpl');
    const now = new Date();

    const [record] = await db
      .insert(compliancePolicies)
      .values({
        id,
        code: input.code,
        name: input.name,
        description: input.description,
        framework: input.framework,
        version: input.version ?? '1.0',
        status: 'DRAFT',
        effectiveDate: input.effectiveDate ?? null,
        reviewDate: input.reviewDate ?? null,
        requirements: input.requirements ?? [],
        ownerRole: input.ownerRole,
        ownerId: input.ownerId ?? null,
        createdById: input.createdById,
        createdByName: input.createdByName,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return {
      id: record.id,
      code: record.code,
      name: record.name,
      description: record.description,
      framework: record.framework as CompliancePolicy['framework'],
      version: record.version,
      status: record.status as CompliancePolicy['status'],
      effectiveDate: record.effectiveDate,
      reviewDate: record.reviewDate,
      requirements: record.requirements as CompliancePolicy['requirements'],
      ownerRole: record.ownerRole,
      ownerId: record.ownerId,
      createdById: record.createdById,
      createdByName: record.createdByName,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  },

  async getCompliancePolicies(): Promise<CompliancePolicy[]> {
    await ensurePostgresSeeded();
    const rows = await db.select().from(compliancePolicies).orderBy(desc(compliancePolicies.createdAt));
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      framework: r.framework as CompliancePolicy['framework'],
      version: r.version,
      status: r.status as CompliancePolicy['status'],
      effectiveDate: r.effectiveDate,
      reviewDate: r.reviewDate,
      requirements: r.requirements as CompliancePolicy['requirements'],
      ownerRole: r.ownerRole,
      ownerId: r.ownerId,
      createdById: r.createdById,
      createdByName: r.createdByName,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  },

  async updateCompliancePolicy(id: string, updates: Partial<CompliancePolicy>): Promise<CompliancePolicy | null> {
    await ensurePostgresSeeded();
    const [existing] = await db.select().from(compliancePolicies).where(eq(compliancePolicies.id, id)).limit(1);
    if (!existing) return null;

    const updateData: Record<string, unknown> = { updatedAt: new Date(), ...updates };
    await db.update(compliancePolicies).set(updateData).where(eq(compliancePolicies.id, id));
    const [updated] = await db.select().from(compliancePolicies).where(eq(compliancePolicies.id, id)).limit(1);
    return updated ? {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      description: updated.description,
      framework: updated.framework as CompliancePolicy['framework'],
      version: updated.version,
      status: updated.status as CompliancePolicy['status'],
      effectiveDate: updated.effectiveDate,
      reviewDate: updated.reviewDate,
      requirements: updated.requirements as CompliancePolicy['requirements'],
      ownerRole: updated.ownerRole,
      ownerId: updated.ownerId,
      createdById: updated.createdById,
      createdByName: updated.createdByName,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    } : null;
  },

  // Compliance Assessments
  async createComplianceAssessment(input: ComplianceAssessmentInput): Promise<ComplianceAssessment> {
    await ensurePostgresSeeded();

    const id = generateId('cma');
    const now = new Date();

    const compliantCount = input.findings?.filter((f) => f.status === 'COMPLIANT').length ?? 0;
    const totalCount = input.findings?.length ?? 0;
    const score = totalCount > 0 ? Math.round((compliantCount / totalCount) * 100) : null;

    const [record] = await db
      .insert(complianceAssessments)
      .values({
        id,
        policyId: input.policyId,
        status: 'COMPLETED',
        score,
        findings: input.findings ?? [],
        assessedById: input.assessedById,
        assessedByName: input.assessedByName,
        assessedAt: input.assessedAt,
        nextAssessmentDue: input.nextAssessmentDue ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return {
      id: record.id,
      policyId: record.policyId,
      status: record.status as ComplianceAssessment['status'],
      score: record.score,
      findings: record.findings as ComplianceAssessment['findings'],
      assessedById: record.assessedById,
      assessedByName: record.assessedByName,
      assessedAt: record.assessedAt,
      nextAssessmentDue: record.nextAssessmentDue,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  },

  async getComplianceAssessments(policyId?: string): Promise<ComplianceAssessment[]> {
    await ensurePostgresSeeded();
    const conditions = policyId ? [eq(complianceAssessments.policyId, policyId)] : [];
    const rows = await db
      .select()
      .from(complianceAssessments)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(complianceAssessments.assessedAt));
    return rows.map((r) => ({
      id: r.id,
      policyId: r.policyId,
      status: r.status as ComplianceAssessment['status'],
      score: r.score,
      findings: r.findings as ComplianceAssessment['findings'],
      assessedById: r.assessedById,
      assessedByName: r.assessedByName,
      assessedAt: r.assessedAt,
      nextAssessmentDue: r.nextAssessmentDue,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  },

  // Security Configurations
  async getSecurityConfigurations(category?: ConfigCategory): Promise<SecurityConfiguration[]> {
    await ensurePostgresSeeded();
    const conditions = category ? [eq(securityConfigurations.category, category)] : [];
    const rows = await db
      .select()
      .from(securityConfigurations)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(securityConfigurations.category, securityConfigurations.configKey);
    return rows.map((r) => ({
      id: r.id,
      configKey: r.configKey,
      configValue: r.configValue,
      dataType: r.dataType as ConfigDataType,
      description: r.description,
      category: r.category as ConfigCategory,
      isEditable: r.isEditable,
      requiresRestart: r.requiresRestart,
      updatedById: r.updatedById,
      updatedByName: r.updatedByName,
      updatedAt: r.updatedAt,
      createdAt: r.createdAt,
    }));
  },

  async getSecurityConfiguration(key: string): Promise<SecurityConfiguration | null> {
    await ensurePostgresSeeded();
    const [row] = await db.select().from(securityConfigurations).where(eq(securityConfigurations.configKey, key)).limit(1);
    if (!row) return null;
    return {
      id: row.id,
      configKey: row.configKey,
      configValue: row.configValue,
      dataType: row.dataType as ConfigDataType,
      description: row.description,
      category: row.category as ConfigCategory,
      isEditable: row.isEditable,
      requiresRestart: row.requiresRestart,
      updatedById: row.updatedById,
      updatedByName: row.updatedByName,
      updatedAt: row.updatedAt,
      createdAt: row.createdAt,
    };
  },

  async updateSecurityConfiguration(
    key: string,
    value: string,
    updatedById: number | null,
    updatedByName: string | null
  ): Promise<SecurityConfiguration | null> {
    await ensurePostgresSeeded();
    const [existing] = await db.select().from(securityConfigurations).where(eq(securityConfigurations.configKey, key)).limit(1);
    if (!existing) return null;
    if (!existing.isEditable) throw new Error(`Configuration ${key} is not editable`);

    const now = new Date();
    await db
      .update(securityConfigurations)
      .set({ configValue: value, updatedById, updatedByName, updatedAt: now })
      .where(eq(securityConfigurations.configKey, key));

    await this.recordEvent({
      eventType: 'SYSTEM_CONFIGURATION_CHANGED',
      severity: 'MEDIUM',
      actorUserId: updatedById,
      resourceType: 'CONFIGURATION',
      resourceId: key,
      description: `Security configuration updated: ${key} = ${value}`,
      metadata: { configKey: key, oldValue: existing.configValue, newValue: value },
    });

    const [updated] = await db.select().from(securityConfigurations).where(eq(securityConfigurations.configKey, key)).limit(1);
    return updated ? {
      id: updated.id,
      configKey: updated.configKey,
      configValue: updated.configValue,
      dataType: updated.dataType as ConfigDataType,
      description: updated.description,
      category: updated.category as ConfigCategory,
      isEditable: updated.isEditable,
      requiresRestart: updated.requiresRestart,
      updatedById: updated.updatedById,
      updatedByName: updated.updatedByName,
      updatedAt: updated.updatedAt,
      createdAt: updated.createdAt,
    } : null;
  },

  async seedDefaultConfigurations(): Promise<void> {
    await ensurePostgresSeeded();

    const defaults: SecurityConfigurationInput[] = [
      { configKey: 'FAILED_LOGIN_THRESHOLD', configValue: '5', dataType: 'NUMBER', description: 'Maximum failed login attempts before account lockout', category: 'AUTHENTICATION' },
      { configKey: 'ACCOUNT_LOCKOUT_DURATION_MINUTES', configValue: '30', dataType: 'NUMBER', description: 'Duration of account lockout after failed attempts', category: 'AUTHENTICATION' },
      { configKey: 'SESSION_TIMEOUT_MINUTES', configValue: '720', dataType: 'NUMBER', description: 'Default session timeout (12 hours)', category: 'SESSION' },
      { configKey: 'REMEMBER_ME_SESSION_DAYS', configValue: '14', dataType: 'NUMBER', description: 'Remember me session duration', category: 'SESSION' },
      { configKey: 'PASSWORD_MIN_LENGTH', configValue: '12', dataType: 'NUMBER', description: 'Minimum password length', category: 'PASSWORD' },
      { configKey: 'PASSWORD_REQUIRE_UPPERCASE', configValue: 'true', dataType: 'BOOLEAN', description: 'Require uppercase letter in password', category: 'PASSWORD' },
      { configKey: 'PASSWORD_REQUIRE_LOWERCASE', configValue: 'true', dataType: 'BOOLEAN', description: 'Require lowercase letter in password', category: 'PASSWORD' },
      { configKey: 'PASSWORD_REQUIRE_NUMBER', configValue: 'true', dataType: 'BOOLEAN', description: 'Require number in password', category: 'PASSWORD' },
      { configKey: 'PASSWORD_REQUIRE_SYMBOL', configValue: 'true', dataType: 'BOOLEAN', description: 'Require symbol in password', category: 'PASSWORD' },
      { configKey: 'PASSWORD_MAX_AGE_DAYS', configValue: '90', dataType: 'NUMBER', description: 'Maximum password age before forced rotation', category: 'PASSWORD' },
      { configKey: 'MFA_ENFORCED_ROLES', configValue: '["ADMIN","PRINCIPAL","FINANCE_OFFICER","HR","REGISTRAR","EXAMINATIONS_OFFICER"]', dataType: 'ARRAY', description: 'Roles that must have MFA enabled', category: 'MFA' },
      { configKey: 'DEVICE_TRUST_DURATION_DAYS', configValue: '30', dataType: 'NUMBER', description: 'Trusted device validity period', category: 'DEVICE' },
      { configKey: 'BACKUP_RETENTION_DAYS', configValue: '30', dataType: 'NUMBER', description: 'Default backup retention period', category: 'BACKUP' },
      { configKey: 'BACKUP_VERIFICATION_REQUIRED', configValue: 'true', dataType: 'BOOLEAN', description: 'Require backup verification after completion', category: 'BACKUP' },
      { configKey: 'ENCRYPTION_ALGORITHM', configValue: 'AES-256-GCM', dataType: 'STRING', description: 'Default encryption algorithm for sensitive data', category: 'ENCRYPTION' },
      { configKey: 'API_RATE_LIMIT_REQUESTS_PER_MINUTE', configValue: '100', dataType: 'NUMBER', description: 'Default API rate limit', category: 'API' },
      { configKey: 'AUDIT_LOG_RETENTION_DAYS', configValue: '2555', dataType: 'NUMBER', description: 'Audit log retention period (7 years)', category: 'AUDIT' },
    ];

    for (const config of defaults) {
      const existing = await this.getSecurityConfiguration(config.configKey);
      if (!existing) {
        const id = generateId('scfg');
        await db.insert(securityConfigurations).values({
          id,
          configKey: config.configKey,
          configValue: config.configValue,
          dataType: config.dataType,
          description: config.description,
          category: config.category,
          isEditable: true,
          requiresRestart: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    }
  },
};