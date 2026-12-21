export type PortalRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'PRINCIPAL'
  | 'REGISTRAR'
  | 'FINANCE_OFFICER'
  | 'HR'
  | 'LECTURER'
  | 'LIBRARIAN'
  | 'STUDENT'
  | 'PARENT'
  | 'GUEST';

export type PortalPermission =
  | 'dashboard.view'
  | 'students.view'
  | 'students.create'
  | 'students.update'
  | 'students.delete'
  | 'admissions.view'
  | 'admissions.manage'
  | 'academics.view'
  | 'academics.manage'
  | 'registration.view'
  | 'registration.manage'
  | 'attendance.view'
  | 'attendance.manage'
  | 'examinations.view'
  | 'examinations.manage'
  | 'examinations.mark'
  | 'examinations.approve'
  | 'finance.view'
  | 'finance.manage'
  | 'finance.payments.view'
  | 'finance.payments.manage'
  | 'finance.reports.view'
  | 'hr.view'
  | 'hr.manage'
  | 'hr.payroll.view'
  | 'hr.payroll.manage'
  | 'library.view'
  | 'library.manage'
  | 'elearning.view'
  | 'elearning.manage'
  | 'certificates.view'
  | 'certificates.issue'
  | 'reports.view'
  | 'reports.export'
  | 'settings.view'
  | 'settings.manage'
  | 'users.manage'
  | 'roles.manage'
  | 'audit.view'
  | 'hostel.view'
  | 'hostel.manage'
  | 'welfare.view'
  | 'welfare.manage'
  | 'events.view'
  | 'events.manage'
  | 'parent.view'
  | 'support.view'
  | 'support.manage';

export interface PortalUser {
  id: string;
  name: string;
  email: string;
  role: PortalRole;
  avatarUrl?: string;
  permissions: PortalPermission[];
  department?: string;
  admissionNumber?: string;
  staffNumber?: string;
}

export interface PortalNavigationItemConfig {
  id: string;
  label: string;
  path: string;
  icon: string;
  description?: string;
  permissions?: PortalPermission[];
  roles?: PortalRole[];
  children?: PortalNavigationItemConfig[];
  badge?: string;
  external?: boolean;
  bottomNavigation?: boolean;
  exact?: boolean;
}

export interface PortalNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  category: 'academic' | 'finance' | 'system' | 'announcement' | 'general';
  href?: string;
}

export interface PortalBreadcrumbItem {
  label: string;
  href?: string;
}

export interface PortalPageMeta {
  title: string;
  description?: string;
  breadcrumbs?: PortalBreadcrumbItem[];
}
