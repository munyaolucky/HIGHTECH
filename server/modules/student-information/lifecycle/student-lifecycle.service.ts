import crypto from 'node:crypto';
import type { PortalDatabase } from '../../../data/store.ts';
import { resolveStudentDirectory } from '../student-information.search.ts';
import {
  ensureSisSlice,
  type LifecycleActionType,
  type SisLifecycleRequestRecord,
} from '../student-information.types.ts';
import {
  isValidLifecycleTransition,
  LIFECYCLE_TRANSITIONS,
} from '../student-information.validation.ts';

export class SisLifecycleError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function requestLifecycleTransition(
  store: PortalDatabase,
  input: {
    studentKey: string;
    action: LifecycleActionType;
    reason: string;
    expectedReturnDate?: string | null;
    actorId: string;
    actorName: string;
  }
): SisLifecycleRequestRecord {
  const reason = input.reason.trim();
  if (!reason) throw new SisLifecycleError('A reason is required for lifecycle transitions.');

  const students = resolveStudentDirectory(store);
  const student = students.find(
    (s) =>
      s.studentKey === input.studentKey ||
      s.registrationNumber.toUpperCase() === input.studentKey.toUpperCase()
  );
  if (!student) throw new SisLifecycleError('Student record not found.', 404);

  if (!isValidLifecycleTransition(student.status, input.action)) {
    throw new SisLifecycleError(
      `Cannot perform ${input.action} while student status is ${student.status}.`,
      409
    );
  }

  const slice = ensureSisSlice(store);
  const rule = LIFECYCLE_TRANSITIONS[input.action];
  const now = new Date().toISOString();

  const request: SisLifecycleRequestRecord = {
    id: `lcr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    studentKey: student.studentKey,
    registrationNumber: student.registrationNumber,
    studentName: student.fullName,
    campusId: student.campusId,
    action: input.action,
    fromStatus: student.status,
    toStatus: rule.toStatus,
    reason,
    expectedReturnDate: input.expectedReturnDate ?? null,
    status: 'PENDING',
    requestedById: input.actorId,
    requestedByName: input.actorName,
    createdAt: now,
  };

  slice.lifecycleRequests.unshift(request);
  slice.auditLogs.unshift({
    id: `sisaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    studentKey: student.studentKey,
    registrationNumber: student.registrationNumber,
    campusId: student.campusId,
    action: `LIFECYCLE_${input.action}_REQUESTED`,
    detail: `Requested ${input.action} (${student.status} -> ${rule.toStatus}): ${reason}`,
    actorId: input.actorId,
    actorName: input.actorName,
    createdAt: now,
  });

  return request;
}

export function reviewLifecycleRequest(
  store: PortalDatabase,
  input: {
    requestId: string;
    decision: 'APPROVED' | 'REJECTED';
    reviewNotes?: string;
    actorId: string;
    actorName: string;
  }
): SisLifecycleRequestRecord {
  const slice = ensureSisSlice(store);
  const request = slice.lifecycleRequests.find((r) => r.id === input.requestId);
  if (!request) throw new SisLifecycleError('Lifecycle request not found.', 404);
  if (request.status !== 'PENDING') {
    throw new SisLifecycleError('Lifecycle request has already been reviewed.', 409);
  }
  if (request.requestedById === input.actorId) {
    throw new SisLifecycleError(
      'Segregation of duties violation: requester cannot approve or reject their own lifecycle request.',
      403
    );
  }

  const now = new Date().toISOString();

  if (input.decision === 'APPROVED') {
    // Always recheck current student status at approval time to prevent stale/concurrent transitions.
    const student = resolveStudentDirectory(store).find((s) => s.studentKey === request.studentKey);
    if (!student) throw new SisLifecycleError('Student record no longer exists.', 404);
    if (!isValidLifecycleTransition(student.status, request.action)) {
      throw new SisLifecycleError(
        `Student status changed to ${student.status}; ${request.action} is no longer valid.`,
        409
      );
    }

    const existingOverride = slice.studentOverrides[student.studentKey];
    slice.studentOverrides[student.studentKey] = {
      studentKey: student.studentKey,
      registrationNumber: student.registrationNumber,
      fullName: student.fullName,
      status: request.toStatus,
      phoneNumber: existingOverride?.phoneNumber ?? student.phoneNumber,
      email: existingOverride?.email ?? student.email,
      address: existingOverride?.address ?? student.address,
      emergencyContactName: existingOverride?.emergencyContactName ?? student.emergencyContactName,
      emergencyContactPhone: existingOverride?.emergencyContactPhone ?? student.emergencyContactPhone,
      campusId: student.campusId,
      programmeId: student.programmeId,
      programmeName: student.programmeName,
      intake: student.intake,
      updatedAt: now,
    };

    slice.statusHistory.unshift({
      id: `sthist-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      studentKey: student.studentKey,
      registrationNumber: student.registrationNumber,
      previousStatus: student.status,
      newStatus: request.toStatus,
      action: request.action,
      reason: request.reason,
      actorId: input.actorId,
      actorName: input.actorName,
      requestId: request.id,
      effectiveAt: now,
    });
  }

  request.status = input.decision;
  request.reviewedById = input.actorId;
  request.reviewedByName = input.actorName;
  request.reviewNotes = input.reviewNotes?.trim() || undefined;
  request.reviewedAt = now;

  slice.auditLogs.unshift({
    id: `sisaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    studentKey: request.studentKey,
    registrationNumber: request.registrationNumber,
    campusId: request.campusId,
    action: `LIFECYCLE_${request.action}_${input.decision}`,
    detail: `${input.decision} ${request.action} (${request.fromStatus} -> ${request.toStatus})${
      request.reviewNotes ? ` — ${request.reviewNotes}` : ''
    }`,
    actorId: input.actorId,
    actorName: input.actorName,
    createdAt: now,
  });

  return request;
}
