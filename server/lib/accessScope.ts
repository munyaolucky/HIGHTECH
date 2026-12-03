import type { Request } from 'express';
import type { AuthenticatedSessionUser, PortalSessionContext } from '../middleware/auth.ts';
import type { StaffPermission } from '../modules/staff/staff.permissions.ts';

const INSTITUTION_WIDE_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ACADEMIC_DEAN',
  'REGISTRAR',
  'QUALITY_ASSURANCE',
]);

export function hasAnyStaffPermission(
  user: AuthenticatedSessionUser | undefined,
  permissions: (StaffPermission | string)[]
): boolean {
  if (!user) return false;
  return permissions.some((p) => user.permissions.includes(p));
}

export function isInstitutionWideUser(user: AuthenticatedSessionUser | undefined): boolean {
  if (!user) return false;
  return INSTITUTION_WIDE_ROLES.has(user.role);
}

export function canAccessCampus(
  user: AuthenticatedSessionUser | undefined,
  campus: string | null | undefined
): boolean {
  if (!user) return false;
  if (isInstitutionWideUser(user) || !campus) return true;
  if (user.campus === campus || user.campusId === campus) return true;
  return user.allowedCampuses.includes(campus);
}

export function canAccessDepartment(
  user: AuthenticatedSessionUser | undefined,
  departmentId: string | null | undefined
): boolean {
  if (!user) return false;
  if (isInstitutionWideUser(user) || !departmentId) return true;
  return user.departmentId === departmentId;
}

export interface ActorIdentity {
  id: string;
  name: string;
  role: string;
  regNo: string | null;
  email: string | null;
  isStaff: boolean;
  campus: string | null;
  departmentId: string | null;
}

export function resolveActorIdentity(req: Request): ActorIdentity | null {
  const staff: AuthenticatedSessionUser | undefined = req.staffUser;
  const portal: PortalSessionContext | undefined = req.portalUser;

  if (staff) {
    return {
      id: staff.id,
      name: staff.fullName,
      role: staff.role,
      regNo: portal?.registrationNumber ?? staff.employeeNumber ?? null,
      email: staff.email,
      isStaff: true,
      campus: staff.campus,
      departmentId: staff.departmentId,
    };
  }
  if (portal) {
    return {
      id: portal.uid,
      name: portal.fullName,
      role: portal.primaryRole.toUpperCase(),
      regNo: portal.registrationNumber,
      email: portal.email,
      isStaff: false,
      campus: portal.campusId,
      departmentId: portal.departmentId,
    };
  }
  return null;
}
