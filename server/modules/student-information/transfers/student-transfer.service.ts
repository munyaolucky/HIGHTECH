import crypto from 'node:crypto';
import type { PortalDatabase } from '../../../data/store.ts';
import { resolveStudentDirectory } from '../student-information.search.ts';
import {
  ensureSisSlice,
  type SisTransferHistoryRecord,
  type SisTransferRequestRecord,
} from '../student-information.types.ts';

export class SisTransferError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function requestStudentTransfer(
  store: PortalDatabase,
  input: {
    studentKey: string;
    toCampusId: string;
    toProgrammeId: string;
    toProgrammeName?: string;
    toIntake: string;
    reason: string;
    actorId: string;
    actorName: string;
  }
): SisTransferRequestRecord {
  const reason = input.reason.trim();
  if (!reason) throw new SisTransferError('Transfer reason is required.');

  const student = resolveStudentDirectory(store).find(
    (s) =>
      s.studentKey === input.studentKey ||
      s.registrationNumber.toUpperCase() === input.studentKey.toUpperCase()
  );
  if (!student) throw new SisTransferError('Student record not found.', 404);
  if (student.status === 'WITHDRAWN' || student.status === 'GRADUATED') {
    throw new SisTransferError(`Cannot transfer a ${student.status} student.`, 409);
  }

  const prog = store.programmes.find((p) => p.id === input.toProgrammeId);
  const targetProgName = (input.toProgrammeName || prog?.name || input.toProgrammeId).trim();
  const targetCampusId = input.toCampusId.trim();
  const targetIntake = input.toIntake.trim() || student.intake;

  if (
    targetCampusId === student.campusId &&
    input.toProgrammeId === student.programmeId &&
    targetIntake === student.intake
  ) {
    throw new SisTransferError('Target transfer assignment must differ from current assignment.');
  }

  const slice = ensureSisSlice(store);
  const now = new Date().toISOString();

  const request: SisTransferRequestRecord = {
    id: `trf-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    studentKey: student.studentKey,
    registrationNumber: student.registrationNumber,
    studentName: student.fullName,
    fromCampusId: student.campusId,
    fromProgrammeId: student.programmeId,
    fromProgrammeName: student.programmeName,
    fromIntake: student.intake,
    toCampusId: targetCampusId,
    toProgrammeId: input.toProgrammeId.trim(),
    toProgrammeName: targetProgName,
    toIntake: targetIntake,
    reason,
    status: 'PENDING',
    requestedById: input.actorId,
    requestedByName: input.actorName,
    createdAt: now,
  };

  slice.transferRequests.unshift(request);
  slice.auditLogs.unshift({
    id: `sisaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    studentKey: student.studentKey,
    registrationNumber: student.registrationNumber,
    campusId: student.campusId,
    action: 'TRANSFER_REQUESTED',
    detail: `Requested transfer from ${student.programmeName} (${student.campusId}) to ${targetProgName} (${targetCampusId}).`,
    actorId: input.actorId,
    actorName: input.actorName,
    createdAt: now,
  });

  return request;
}

export function reviewStudentTransfer(
  store: PortalDatabase,
  input: {
    transferId: string;
    decision: 'APPROVED' | 'REJECTED';
    reviewNotes?: string;
    actorId: string;
    actorName: string;
  }
): { request: SisTransferRequestRecord; historyEntry?: SisTransferHistoryRecord } {
  const slice = ensureSisSlice(store);
  const request = slice.transferRequests.find((r) => r.id === input.transferId);
  if (!request) throw new SisTransferError('Transfer request not found.', 404);
  if (request.status !== 'PENDING') {
    throw new SisTransferError('Transfer request has already been reviewed.', 409);
  }
  if (request.requestedById === input.actorId) {
    throw new SisTransferError(
      'Segregation of duties violation: requester cannot approve their own transfer request.',
      403
    );
  }

  const now = new Date().toISOString();
  let historyEntry: SisTransferHistoryRecord | undefined;

  if (input.decision === 'APPROVED') {
    const student = resolveStudentDirectory(store).find((s) => s.studentKey === request.studentKey);
    if (!student) throw new SisTransferError('Student record not found.', 404);

    if (
      student.campusId !== request.fromCampusId ||
      student.programmeId !== request.fromProgrammeId
    ) {
      throw new SisTransferError(
        'Student assignment changed since this transfer was requested. Submit a new transfer request.',
        409
      );
    }

    const existingOverride = slice.studentOverrides[student.studentKey];
    slice.studentOverrides[student.studentKey] = {
      studentKey: student.studentKey,
      registrationNumber: student.registrationNumber, // Preserves official registration number!
      fullName: student.fullName,
      status: student.status,
      phoneNumber: existingOverride?.phoneNumber ?? student.phoneNumber,
      email: existingOverride?.email ?? student.email,
      address: existingOverride?.address ?? student.address,
      emergencyContactName: existingOverride?.emergencyContactName ?? student.emergencyContactName,
      emergencyContactPhone: existingOverride?.emergencyContactPhone ?? student.emergencyContactPhone,
      campusId: request.toCampusId,
      programmeId: request.toProgrammeId,
      programmeName: request.toProgrammeName,
      intake: request.toIntake,
      updatedAt: now,
    };

    historyEntry = {
      id: `trfh-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      studentKey: student.studentKey,
      previousRegistrationNumber: student.registrationNumber,
      registrationNumber: student.registrationNumber,
      fromCampusId: request.fromCampusId,
      toCampusId: request.toCampusId,
      fromProgrammeId: request.fromProgrammeId,
      fromProgrammeName: request.fromProgrammeName,
      toProgrammeId: request.toProgrammeId,
      toProgrammeName: request.toProgrammeName,
      fromIntake: request.fromIntake,
      toIntake: request.toIntake,
      reason: request.reason,
      approvedById: input.actorId,
      approvedByName: input.actorName,
      transferRequestId: request.id,
      transferredAt: now,
    };
    slice.transferHistory.unshift(historyEntry);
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
    campusId: request.toCampusId,
    action: `TRANSFER_${input.decision}`,
    detail: `${input.decision} transfer to ${request.toProgrammeName} (${request.toCampusId}).`,
    actorId: input.actorId,
    actorName: input.actorName,
    createdAt: now,
  });

  return { request, historyEntry };
}
