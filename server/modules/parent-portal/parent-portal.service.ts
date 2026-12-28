import crypto from 'node:crypto';
import type { PortalDatabase } from '../../data/store.ts';
import { resolveStudentDirectory } from '../student-information/student-information.search.ts';
import {
  ensureParentPortalSlice,
  type GuardianRelationship,
  type ParentLinkPermissions,
  type ParentLinkRequestRecord,
} from './parent-portal.types.ts';

export class ParentPortalError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function getDefaultPermissionsForRelationship(
  relationship: GuardianRelationship
): ParentLinkPermissions {
  // Sponsors default strictly to finance-only access — never auto-grant exam results or attendance.
  if (relationship === 'SPONSOR') {
    return {
      viewProfile: true,
      viewAttendance: false,
      viewAcademicProgress: false,
      viewResults: false,
      viewFees: true,
      makePayments: true,
      receiveNotifications: true,
    };
  }
  return {
    viewProfile: true,
    viewAttendance: true,
    viewAcademicProgress: true,
    viewResults: false, // Requires explicit approval
    viewFees: true,
    makePayments: true,
    receiveNotifications: true,
  };
}

export function submitParentLinkRequest(
  store: PortalDatabase,
  input: {
    parentUserId: string;
    parentName: string;
    parentEmail: string;
    studentRegistrationNumber: string;
    relationship: GuardianRelationship;
    notes?: string;
  }
): {
  request: ParentLinkRequestRecord;
  message: string;
} {
  const regNo = input.studentRegistrationNumber.trim().toUpperCase();
  if (!regNo) {
    throw new ParentPortalError('Student registration number is required.');
  }

  const slice = ensureParentPortalSlice(store);
  const existing = slice.linkRequests.find(
    (r) =>
      r.parentUserId === input.parentUserId &&
      r.studentRegistrationNumber === regNo &&
      (r.status === 'PENDING' || r.status === 'UNDER_REVIEW' || r.status === 'APPROVED')
  );
  if (existing) {
    throw new ParentPortalError(
      'A link request or active link for this registration number already exists.',
      409
    );
  }

  // Look up silently internally — never leak whether a registration number exists to prevent enumeration.
  const matchedStudent = resolveStudentDirectory(store).find(
    (s) => s.registrationNumber.toUpperCase() === regNo
  );

  const request: ParentLinkRequestRecord = {
    id: `plnk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    parentUserId: input.parentUserId,
    parentName: input.parentName,
    parentEmail: input.parentEmail,
    studentRegistrationNumber: regNo,
    studentKey: matchedStudent?.studentKey ?? null,
    studentName: matchedStudent?.fullName ?? null,
    relationship: input.relationship,
    notes: input.notes?.trim() || undefined,
    status: 'PENDING',
    permissions: getDefaultPermissionsForRelationship(input.relationship),
    requestedAt: new Date().toISOString(),
  };

  slice.linkRequests.unshift(request);
  return {
    request,
    message:
      'Your link request has been received and queued for Academic Registry verification.',
  };
}

export function reviewParentLinkRequest(
  store: PortalDatabase,
  input: {
    requestId: string;
    decision: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'REVOKED';
    permissions?: Partial<ParentLinkPermissions>;
    reviewNotes?: string;
    actorId: string;
    actorName: string;
  }
): ParentLinkRequestRecord {
  const slice = ensureParentPortalSlice(store);
  const request = slice.linkRequests.find((r) => r.id === input.requestId);
  if (!request) throw new ParentPortalError('Parent link request not found.', 404);

  const now = new Date().toISOString();

  if (input.decision === 'APPROVED') {
    const matchedStudent = resolveStudentDirectory(store).find(
      (s) => s.registrationNumber.toUpperCase() === request.studentRegistrationNumber.toUpperCase()
    );
    if (!matchedStudent) {
      throw new ParentPortalError(
        'Cannot approve link: registration number does not match any enrolled student record.',
        409
      );
    }
    request.studentKey = matchedStudent.studentKey;
    request.studentName = matchedStudent.fullName;

    // Preserve explicit permission toggles; sponsors stay strictly restricted unless explicitly granted.
    const basePerms = getDefaultPermissionsForRelationship(request.relationship);
    request.permissions = {
      viewProfile: Boolean(input.permissions?.viewProfile ?? basePerms.viewProfile),
      viewAttendance: Boolean(input.permissions?.viewAttendance ?? basePerms.viewAttendance),
      viewAcademicProgress: Boolean(
        input.permissions?.viewAcademicProgress ?? basePerms.viewAcademicProgress
      ),
      viewResults: Boolean(input.permissions?.viewResults ?? basePerms.viewResults),
      viewFees: Boolean(input.permissions?.viewFees ?? basePerms.viewFees),
      makePayments: Boolean(input.permissions?.makePayments ?? basePerms.makePayments),
      receiveNotifications: Boolean(
        input.permissions?.receiveNotifications ?? basePerms.receiveNotifications
      ),
    };
  }

  if (input.decision === 'REVOKED') {
    request.revokedAt = now;
    request.permissions = {
      viewProfile: false,
      viewAttendance: false,
      viewAcademicProgress: false,
      viewResults: false,
      viewFees: false,
      makePayments: false,
      receiveNotifications: false,
    };
  }

  request.status = input.decision;
  request.reviewedById = input.actorId;
  request.reviewedByName = input.actorName;
  request.reviewNotes = input.reviewNotes?.trim() || undefined;
  request.reviewedAt = now;

  return request;
}

export function assertApprovedParentAccess(
  store: PortalDatabase,
  parentUserId: string,
  studentRegistrationNumber: string,
  requiredPermission: keyof ParentLinkPermissions
): ParentLinkRequestRecord {
  const regNo = studentRegistrationNumber.trim().toUpperCase();
  const slice = ensureParentPortalSlice(store);
  const link = slice.linkRequests.find(
    (r) =>
      r.parentUserId === parentUserId &&
      r.studentRegistrationNumber === regNo &&
      r.status === 'APPROVED'
  );
  if (!link) {
    throw new ParentPortalError(
      'You do not have an approved link to view this student record.',
      403
    );
  }
  if (!link.permissions[requiredPermission]) {
    throw new ParentPortalError(
      `Your guardian link does not grant permission for ${requiredPermission}.`,
      403
    );
  }
  return link;
}
