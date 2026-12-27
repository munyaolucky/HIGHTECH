import type { Request, Response, NextFunction } from 'express';

export type ExaminationRole =
  | 'LECTURER'
  | 'EXAMINATIONS_OFFICER'
  | 'HEAD_OF_DEPARTMENT'
  | 'REGISTRAR'
  | 'PRINCIPAL'
  | 'ADMIN'
  | 'SUPER_ADMIN'
  | 'STUDENT';

export const EXAMINATION_PERMISSIONS = {
  VIEW: 'examination.view',
  CREATE: 'examination.create',
  UPDATE: 'examination.update',
  SCHEDULE: 'examination.schedule',
  CANCEL: 'examination.cancel',
  QUESTION_VIEW: 'examination.question.view',
  QUESTION_CREATE: 'examination.question.create',
  QUESTION_UPDATE: 'examination.question.update',
  PAPER_CREATE: 'examination.paper.create',
  PAPER_APPROVE: 'examination.paper.approve',
  ROOM_MANAGE: 'examination.room.manage',
  INVIGILATOR_MANAGE: 'examination.invigilator.manage',
  MARKING_VIEW: 'examination.marking.view',
  MARKING_SUBMIT: 'examination.marking.submit',
  MARKING_MODERATE: 'examination.marking.moderate',
  RESULTS_APPROVE: 'examination.results.approve',
  RESULTS_PUBLISH: 'examination.results.publish',
  RESULTS_VIEW: 'examination.results.view',
  AUDIT_VIEW: 'examination.audit.view',
  PRACTICAL_VIEW: 'examination.practical.view',
  PRACTICAL_CREATE: 'examination.practical.create',
  PRACTICAL_MANAGE: 'examination.practical.manage',
  PRACTICAL_ATTENDANCE: 'examination.practical.attendance',
  PRACTICAL_MARK: 'examination.practical.mark',
  PRACTICAL_REVIEW: 'examination.practical.review',
  PRACTICAL_SUBMIT: 'examination.practical.submit',
} as const;

export type ExaminationPermission =
  (typeof EXAMINATION_PERMISSIONS)[keyof typeof EXAMINATION_PERMISSIONS];

const ALL_PERMISSIONS: ExaminationPermission[] = Object.values(EXAMINATION_PERMISSIONS);

const ROLE_PERMISSION_MATRIX: Record<ExaminationRole, readonly ExaminationPermission[]> = {
  LECTURER: [
    EXAMINATION_PERMISSIONS.VIEW,
    EXAMINATION_PERMISSIONS.QUESTION_VIEW,
    EXAMINATION_PERMISSIONS.QUESTION_CREATE,
    EXAMINATION_PERMISSIONS.QUESTION_UPDATE,
    EXAMINATION_PERMISSIONS.PAPER_CREATE,
    EXAMINATION_PERMISSIONS.MARKING_VIEW,
    EXAMINATION_PERMISSIONS.MARKING_SUBMIT,
    EXAMINATION_PERMISSIONS.PRACTICAL_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_CREATE,
    EXAMINATION_PERMISSIONS.PRACTICAL_ATTENDANCE,
    EXAMINATION_PERMISSIONS.PRACTICAL_MARK,
    EXAMINATION_PERMISSIONS.PRACTICAL_REVIEW,
  ],
  EXAMINATIONS_OFFICER: [
    EXAMINATION_PERMISSIONS.VIEW,
    EXAMINATION_PERMISSIONS.CREATE,
    EXAMINATION_PERMISSIONS.UPDATE,
    EXAMINATION_PERMISSIONS.SCHEDULE,
    EXAMINATION_PERMISSIONS.CANCEL,
    EXAMINATION_PERMISSIONS.QUESTION_VIEW,
    EXAMINATION_PERMISSIONS.QUESTION_CREATE,
    EXAMINATION_PERMISSIONS.QUESTION_UPDATE,
    EXAMINATION_PERMISSIONS.PAPER_CREATE,
    EXAMINATION_PERMISSIONS.PAPER_APPROVE,
    EXAMINATION_PERMISSIONS.ROOM_MANAGE,
    EXAMINATION_PERMISSIONS.INVIGILATOR_MANAGE,
    EXAMINATION_PERMISSIONS.MARKING_VIEW,
    EXAMINATION_PERMISSIONS.MARKING_MODERATE,
    EXAMINATION_PERMISSIONS.RESULTS_VIEW,
    EXAMINATION_PERMISSIONS.AUDIT_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_CREATE,
    EXAMINATION_PERMISSIONS.PRACTICAL_MANAGE,
    EXAMINATION_PERMISSIONS.PRACTICAL_ATTENDANCE,
    EXAMINATION_PERMISSIONS.PRACTICAL_MARK,
    EXAMINATION_PERMISSIONS.PRACTICAL_REVIEW,
  ],
  HEAD_OF_DEPARTMENT: [
    EXAMINATION_PERMISSIONS.VIEW,
    EXAMINATION_PERMISSIONS.QUESTION_VIEW,
    EXAMINATION_PERMISSIONS.PAPER_CREATE,
    EXAMINATION_PERMISSIONS.PAPER_APPROVE,
    EXAMINATION_PERMISSIONS.MARKING_VIEW,
    EXAMINATION_PERMISSIONS.MARKING_MODERATE,
    EXAMINATION_PERMISSIONS.RESULTS_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_MANAGE,
    EXAMINATION_PERMISSIONS.PRACTICAL_REVIEW,
  ],
  REGISTRAR: [
    EXAMINATION_PERMISSIONS.VIEW,
    EXAMINATION_PERMISSIONS.SCHEDULE,
    EXAMINATION_PERMISSIONS.MARKING_VIEW,
    EXAMINATION_PERMISSIONS.RESULTS_VIEW,
    EXAMINATION_PERMISSIONS.RESULTS_APPROVE,
    EXAMINATION_PERMISSIONS.AUDIT_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_REVIEW,
  ],
  PRINCIPAL: [
    EXAMINATION_PERMISSIONS.VIEW,
    EXAMINATION_PERMISSIONS.RESULTS_VIEW,
    EXAMINATION_PERMISSIONS.RESULTS_APPROVE,
    EXAMINATION_PERMISSIONS.RESULTS_PUBLISH,
    EXAMINATION_PERMISSIONS.AUDIT_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_VIEW,
  ],
  ADMIN: ALL_PERMISSIONS,
  SUPER_ADMIN: ALL_PERMISSIONS,
  STUDENT: [
    EXAMINATION_PERMISSIONS.RESULTS_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_VIEW,
    EXAMINATION_PERMISSIONS.PRACTICAL_SUBMIT,
  ],
};

/**
 * Normalizes existing portal/staff role codes into the Examination role matrix.
 */
export function normalizeExaminationRole(rawRole: string | undefined | null): ExaminationRole | null {
  if (!rawRole) return null;
  const upper = rawRole.trim().toUpperCase();
  if (upper === 'HOD' || upper === 'HEAD_OF_DEPARTMENT' || upper === 'ACADEMIC_DEAN') {
    return 'HEAD_OF_DEPARTMENT';
  }
  if (upper === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (upper === 'ADMIN') return 'ADMIN';
  if (upper === 'PRINCIPAL' || upper === 'DEPUTY_PRINCIPAL') return 'PRINCIPAL';
  if (upper === 'REGISTRAR') return 'REGISTRAR';
  if (upper === 'EXAMINATIONS_OFFICER') return 'EXAMINATIONS_OFFICER';
  if (upper === 'LECTURER') return 'LECTURER';
  if (upper === 'STUDENT') return 'STUDENT';
  return null;
}

export function hasExaminationPermission(
  role: ExaminationRole | string | undefined | null,
  permission: ExaminationPermission
): boolean {
  const normalized = normalizeExaminationRole(role);
  if (!normalized) return false;
  return ROLE_PERMISSION_MATRIX[normalized].includes(permission);
}

export function getExaminationPermissions(
  role: ExaminationRole | string | undefined | null
): ExaminationPermission[] {
  const normalized = normalizeExaminationRole(role);
  if (!normalized) return [];
  return [...ROLE_PERMISSION_MATRIX[normalized]];
}

/**
 * Resolves authenticated identity from the existing portal/staff middleware
 * without introducing a parallel auth system.
 */
export function resolveExamActor(req: Request): {
  id: string;
  fullName: string;
  email: string;
  role: ExaminationRole | null;
  rawRole: string;
  departmentId: string | null;
  isStaff: boolean;
} | null {
  if (req.staffUser) {
    return {
      id: req.staffUser.id,
      fullName: req.staffUser.fullName,
      email: req.staffUser.email,
      role: normalizeExaminationRole(req.staffUser.role),
      rawRole: req.staffUser.role,
      departmentId: req.staffUser.departmentId ?? null,
      isStaff: true,
    };
  }
  if (req.portalUser) {
    const role = normalizeExaminationRole(req.portalUser.primaryRole);
    return {
      id: req.portalUser.uid,
      fullName: req.portalUser.fullName,
      email: req.portalUser.email,
      role,
      rawRole: req.portalUser.primaryRole,
      departmentId: req.portalUser.departmentId ?? null,
      isStaff: role !== null && role !== 'STUDENT',
    };
  }
  return null;
}

/**
 * Express middleware guarding routes against the unified examination permission matrix.
 * Must be placed after existing `requireAuth` or `requirePortalAuth`.
 */
export function requireExaminationPermission(permission: ExaminationPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const actor = resolveExamActor(req);
    if (!actor) {
      res.status(401).json({
        success: false,
        error: 'Authentication required. Please sign in to continue.',
      });
      return;
    }
    if (!actor.role || !hasExaminationPermission(actor.role, permission)) {
      res.status(403).json({
        success: false,
        error: `Access denied: requires ${permission} permission.`,
      });
      return;
    }
    next();
  };
}
