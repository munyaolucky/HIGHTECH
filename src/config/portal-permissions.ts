import type { PortalUser as AuthPortalUser } from '../auth/auth-types';
import type {
  PortalNavigationItemConfig,
  PortalPermission,
  PortalRole,
  PortalUser,
} from '../types/portal';

export const PORTAL_ROLE_LABELS: Record<PortalRole, string> = {
  SUPER_ADMIN: 'Platform Administrator',
  ADMIN: 'College Administrator',
  PRINCIPAL: 'Principal',
  REGISTRAR: 'Registrar',
  FINANCE_OFFICER: 'Finance Officer',
  HR: 'Human Resources',
  LECTURER: 'Lecturer',
  LIBRARIAN: 'Librarian',
  STUDENT: 'Student',
  PARENT: 'Parent / Guardian',
  GUEST: 'Guest',
};

const ALL_PORTAL_PERMISSIONS: ReadonlySet<string> = new Set<PortalPermission>([
  'dashboard.view',
  'students.view',
  'students.create',
  'students.update',
  'students.delete',
  'admissions.view',
  'admissions.manage',
  'academics.view',
  'academics.manage',
  'registration.view',
  'registration.manage',
  'attendance.view',
  'attendance.manage',
  'examinations.view',
  'examinations.manage',
  'examinations.mark',
  'examinations.approve',
  'finance.view',
  'finance.manage',
  'finance.payments.view',
  'finance.payments.manage',
  'finance.reports.view',
  'hr.view',
  'hr.manage',
  'hr.payroll.view',
  'hr.payroll.manage',
  'library.view',
  'library.manage',
  'elearning.view',
  'elearning.manage',
  'certificates.view',
  'certificates.issue',
  'reports.view',
  'reports.export',
  'settings.view',
  'settings.manage',
  'users.manage',
  'roles.manage',
  'audit.view',
  'hostel.view',
  'hostel.manage',
  'welfare.view',
  'welfare.manage',
  'events.view',
  'events.manage',
  'parent.view',
  'support.view',
  'support.manage',
]);

export function hasPermission(user: PortalUser, permission: PortalPermission): boolean {
  return user.permissions.includes(permission);
}

export function hasAllPermissions(
  user: PortalUser,
  permissions: readonly PortalPermission[]
): boolean {
  return permissions.every((permission) => hasPermission(user, permission));
}

export function hasAnyPermission(
  user: PortalUser,
  permissions: readonly PortalPermission[]
): boolean {
  return permissions.some((permission) => hasPermission(user, permission));
}

export function isRoleAllowed(role: PortalRole, allowedRoles?: readonly PortalRole[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) {
    return true;
  }
  return allowedRoles.includes(role);
}

export function canDisplayNavigationItem(
  item: PortalNavigationItemConfig,
  user: PortalUser
): boolean {
  if (!isRoleAllowed(user.role, item.roles)) {
    return false;
  }

  if (item.permissions && !hasAllPermissions(user, item.permissions)) {
    return false;
  }

  if (!item.children?.length) {
    return true;
  }

  return filterNavigation(item.children, user).length > 0;
}

export function filterNavigation(
  items: readonly PortalNavigationItemConfig[],
  user: PortalUser
): PortalNavigationItemConfig[] {
  return items
    .filter((item) => canDisplayNavigationItem(item, user))
    .map((item) => ({
      ...item,
      children: item.children ? filterNavigation(item.children, user) : undefined,
    }));
}

export function canAccessPath(
  user: PortalUser,
  requiredPermissions: readonly PortalPermission[]
): boolean {
  return hasAllPermissions(user, requiredPermissions);
}

export function mapUserRoleToPortalRole(role: string | null | undefined): PortalRole {
  const normalized = String(role ?? '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  switch (normalized) {
    case 'SUPER_ADMIN':
    case 'PLATFORM_ADMIN':
      return 'SUPER_ADMIN';
    case 'ADMIN':
    case 'SYSTEM_ADMIN':
    case 'ICT_ADMIN':
    case 'COLLEGE_ADMIN':
      return 'ADMIN';
    case 'PRINCIPAL':
    case 'DEPUTY_PRINCIPAL':
    case 'DIRECTOR':
      return 'PRINCIPAL';
    case 'REGISTRAR':
    case 'ACADEMIC_REGISTRAR':
    case 'ADMISSIONS_OFFICER':
    case 'EXAM_OFFICER':
    case 'EXAMINATIONS_OFFICER':
      return 'REGISTRAR';
    case 'FINANCE_OFFICER':
    case 'FINANCE':
    case 'ACCOUNTANT':
    case 'BURSAR':
      return 'FINANCE_OFFICER';
    case 'HR':
    case 'HR_OFFICER':
    case 'HR_MANAGER':
    case 'HUMAN_RESOURCES':
      return 'HR';
    case 'LECTURER':
    case 'TRAINER':
    case 'HOD':
    case 'INSTRUCTOR':
      return 'LECTURER';
    case 'LIBRARIAN':
    case 'LIBRARY_OFFICER':
      return 'LIBRARIAN';
    case 'STUDENT':
      return 'STUDENT';
    case 'PARENT':
    case 'GUARDIAN':
      return 'PARENT';
    default:
      return 'GUEST';
  }
}

/**
 * Adapts an authenticated session user from `useAuth()` into the shared portal
 * shell user contract without fabricating or expanding server-issued permissions.
 */
export function toShellPortalUser(authUser: AuthPortalUser): PortalUser {
  const role = mapUserRoleToPortalRole(authUser.primaryRole);
  const permissions = Array.isArray(authUser.permissions)
    ? authUser.permissions.filter((perm): perm is PortalPermission =>
        ALL_PORTAL_PERMISSIONS.has(perm)
      )
    : [];

  return {
    id: authUser.id || authUser.uid,
    name: authUser.fullName,
    email: authUser.email,
    role,
    permissions,
    department: authUser.department,
    admissionNumber: role === 'STUDENT' ? (authUser.registrationNumber ?? undefined) : undefined,
    staffNumber: role !== 'STUDENT' ? (authUser.registrationNumber ?? undefined) : undefined,
  };
}
