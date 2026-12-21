import crypto from 'node:crypto';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { learningCommunicationAuditLogs } from '../../../src/db/schema.ts';
import { saveDb, getDb } from '../../data/store.ts';
import { ensureLearningCommunicationTables, getLCStoreSlice } from './learningCommunication.bootstrap.ts';
import type { LCActor } from './learningCommunication.permissions.ts';

export type LCAuditModule =
  | 'DISCUSSION'
  | 'LEARNING'
  | 'EXAMINATION'
  | 'CHAT'
  | 'NOTIFICATION'
  | 'ALERT';

export async function recordLCAudit(input: {
  actor: LCActor;
  module: LCAuditModule;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const id = `lcaud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const createdAt = new Date();
  const details = input.details ?? {};

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    await db.insert(learningCommunicationAuditLogs).values({
      id,
      actorUserId: input.actor.userId,
      actorName: input.actor.fullName,
      actorRole: input.actor.role,
      module: input.module,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      details,
      createdAt,
    });
    return;
  }

  const slice = getLCStoreSlice();
  slice.auditLogs.unshift({
    id,
    actorUserId: input.actor.userId,
    actorName: input.actor.fullName,
    actorRole: input.actor.role,
    module: input.module,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    details,
    createdAt: createdAt.toISOString(),
  });
  if (slice.auditLogs.length > 1000) slice.auditLogs.length = 1000;
  saveDb(getDb());
}
