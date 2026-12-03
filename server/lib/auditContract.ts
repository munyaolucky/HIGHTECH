import crypto from 'node:crypto';
import type { PortalDatabase, StaffAuditLogRecord } from '../data/store.ts';

export function appendStaffAuditLog(
  db: PortalDatabase,
  input: {
    actorId: string;
    actorName: string;
    actorRole: StaffAuditLogRecord['actorRole'] | string;
    action: string;
    description: string;
    departmentId?: string | null;
    campusId?: string | null;
    isConfidential?: boolean;
    confidentialScope?: StaffAuditLogRecord['confidentialScope'];
  }
): void {
  db.staffAuditLogs.unshift({
    id: `sal-${crypto.randomUUID().slice(0, 8)}`,
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: (input.actorRole || 'UNCONFIGURED') as StaffAuditLogRecord['actorRole'],
    action: input.action,
    description: input.description,
    departmentId: input.departmentId ?? undefined,
    campusId: input.campusId ?? undefined,
    isConfidential: Boolean(input.isConfidential),
    confidentialScope: input.confidentialScope,
    createdAt: new Date().toISOString(),
  });
  if (db.staffAuditLogs.length > 500) {
    db.staffAuditLogs.length = 500;
  }
}
