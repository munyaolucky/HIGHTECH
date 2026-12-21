import type { PortalNavigationItemConfig, PortalRole } from '../types/portal';

const sharedNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/portal',
    icon: 'LayoutDashboard',
    description: 'Portal overview',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'profile',
    label: 'My Profile',
    path: '/portal/profile',
    icon: 'UserRound',
    description: 'Personal information',
  },
  {
    id: 'calendar',
    label: 'Calendar',
    path: '/portal/calendar',
    icon: 'CalendarDays',
    description: 'College calendar and activities',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    path: '/portal/notifications',
    icon: 'Bell',
    description: 'Messages and alerts',
    bottomNavigation: true,
  },
  {
    id: 'support',
    label: 'Help & Support',
    path: '/portal/support',
    icon: 'Headset',
    description: 'Get assistance',
    permissions: ['support.view'],
  },
];

const studentNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'my-academics',
    label: 'My Academics',
    path: '/portal/academics',
    icon: 'GraduationCap',
    children: [
      {
        id: 'my-programme',
        label: 'My Programme',
        path: '/portal/academics/programme',
        icon: 'BookOpen',
      },
      {
        id: 'my-units',
        label: 'Registered Units',
        path: '/portal/academics/units',
        icon: 'BookMarked',
      },
      {
        id: 'registration',
        label: 'Unit Registration',
        path: '/portal/academics/registration',
        icon: 'ClipboardList',
        permissions: ['registration.view'],
      },
      {
        id: 'timetable',
        label: 'Timetable',
        path: '/portal/academics/timetable',
        icon: 'CalendarClock',
      },
      {
        id: 'progression',
        label: 'Academic Progress',
        path: '/portal/academics/progression',
        icon: 'TrendingUp',
      },
    ],
  },
  {
    id: 'learning',
    label: 'Learning Centre',
    path: '/portal/learning',
    icon: 'BookOpenCheck',
    bottomNavigation: true,
    children: [
      {
        id: 'courses',
        label: 'My Courses',
        path: '/portal/learning/courses',
        icon: 'Library',
      },
      {
        id: 'materials',
        label: 'Learning Materials',
        path: '/portal/learning/materials',
        icon: 'Files',
      },
      {
        id: 'assignments',
        label: 'Assignments',
        path: '/portal/learning/assignments',
        icon: 'ClipboardCheck',
      },
      {
        id: 'discussions',
        label: 'Discussions',
        path: '/portal/learning/discussions',
        icon: 'MessagesSquare',
      },
    ],
  },
  {
    id: 'examinations',
    label: 'Examinations',
    path: '/portal/examinations',
    icon: 'FileCheck2',
    children: [
      {
        id: 'exam-schedule',
        label: 'Exam Timetable',
        path: '/portal/examinations/timetable',
        icon: 'CalendarDays',
      },
      {
        id: 'online-exams',
        label: 'Online Examinations',
        path: '/portal/examinations/online',
        icon: 'Monitor',
      },
      {
        id: 'results',
        label: 'My Results',
        path: '/portal/examinations/results',
        icon: 'ChartNoAxesCombined',
      },
    ],
  },
  {
    id: 'fees',
    label: 'Fees & Payments',
    path: '/portal/finance',
    icon: 'Wallet',
    bottomNavigation: true,
    children: [
      {
        id: 'fee-statement',
        label: 'Fee Statement',
        path: '/portal/finance/statement',
        icon: 'ReceiptText',
      },
      {
        id: 'make-payment',
        label: 'Make Payment',
        path: '/portal/finance/pay',
        icon: 'CreditCard',
      },
      {
        id: 'payment-history',
        label: 'Payment History',
        path: '/portal/finance/history',
        icon: 'History',
      },
      {
        id: 'receipts',
        label: 'Receipts',
        path: '/portal/finance/receipts',
        icon: 'FileText',
      },
    ],
  },
  {
    id: 'certificates',
    label: 'Certificates',
    path: '/portal/certificates',
    icon: 'Award',
  },
  {
    id: 'library',
    label: 'Library',
    path: '/portal/library',
    icon: 'LibraryBig',
  },
  {
    id: 'hostel',
    label: 'Hostel Services',
    path: '/portal/hostel',
    icon: 'BedDouble',
  },
  {
    id: 'welfare',
    label: 'Student Welfare',
    path: '/portal/welfare',
    icon: 'HeartHandshake',
  },
];

const lecturerNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'teaching',
    label: 'Teaching',
    path: '/portal/teaching',
    icon: 'Presentation',
    bottomNavigation: true,
    children: [
      {
        id: 'my-classes',
        label: 'My Classes',
        path: '/portal/teaching/classes',
        icon: 'Users',
      },
      {
        id: 'my-units',
        label: 'Assigned Units',
        path: '/portal/teaching/units',
        icon: 'BookOpen',
      },
      {
        id: 'lesson-plans',
        label: 'Lesson Plans',
        path: '/portal/teaching/lessons',
        icon: 'NotebookPen',
      },
      {
        id: 'teaching-materials',
        label: 'Teaching Materials',
        path: '/portal/teaching/materials',
        icon: 'FolderOpen',
      },
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    path: '/portal/attendance',
    icon: 'ClipboardCheck',
    permissions: ['attendance.manage'],
  },
  {
    id: 'assignments',
    label: 'Assignments',
    path: '/portal/assignments',
    icon: 'FilePenLine',
  },
  {
    id: 'examination-management',
    label: 'Examinations',
    path: '/portal/examinations',
    icon: 'FileCheck2',
    permissions: ['examinations.view'],
    children: [
      {
        id: 'question-bank',
        label: 'Question Bank',
        path: '/portal/examinations/questions',
        icon: 'Database',
        permissions: ['examinations.manage'],
      },
      {
        id: 'exam-builder',
        label: 'Exam Builder',
        path: '/portal/examinations/builder',
        icon: 'FilePlus2',
        permissions: ['examinations.manage'],
      },
      {
        id: 'marking',
        label: 'Marking',
        path: '/portal/examinations/marking',
        icon: 'CheckCheck',
        permissions: ['examinations.mark'],
      },
      {
        id: 'moderation',
        label: 'Moderation',
        path: '/portal/examinations/moderation',
        icon: 'ShieldCheck',
        permissions: ['examinations.approve'],
      },
    ],
  },
  {
    id: 'student-management',
    label: 'My Students',
    path: '/portal/teaching/students',
    icon: 'ContactRound',
    permissions: ['students.view'],
  },
  {
    id: 'academic-calendar',
    label: 'Academic Calendar',
    path: '/portal/calendar/academic',
    icon: 'CalendarDays',
  },
];

const financeNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'finance-overview',
    label: 'Finance Overview',
    path: '/portal/finance',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'fee-management',
    label: 'Fee Management',
    path: '/portal/finance/fees',
    icon: 'Wallet',
    children: [
      {
        id: 'fee-structures',
        label: 'Fee Structures',
        path: '/portal/finance/structures',
        icon: 'ListChecks',
      },
      {
        id: 'student-fees',
        label: 'Student Accounts',
        path: '/portal/finance/students',
        icon: 'Users',
      },
      {
        id: 'invoices',
        label: 'Invoices',
        path: '/portal/finance/invoices',
        icon: 'FileText',
      },
    ],
  },
  {
    id: 'payments',
    label: 'Payments',
    path: '/portal/finance/payments',
    icon: 'CreditCard',
    children: [
      {
        id: 'mpesa',
        label: 'M-Pesa Transactions',
        path: '/portal/finance/mpesa',
        icon: 'Smartphone',
      },
      {
        id: 'bank-payments',
        label: 'Bank Payments',
        path: '/portal/finance/bank',
        icon: 'Landmark',
      },
      {
        id: 'cash-payments',
        label: 'Cash Payments',
        path: '/portal/finance/cash',
        icon: 'Banknote',
      },
      {
        id: 'reconciliation',
        label: 'Reconciliation',
        path: '/portal/finance/reconciliation',
        icon: 'Scale',
      },
    ],
  },
  {
    id: 'receipts',
    label: 'Receipts',
    path: '/portal/finance/receipts',
    icon: 'Receipt',
  },
  {
    id: 'refunds',
    label: 'Refunds',
    path: '/portal/finance/refunds',
    icon: 'Undo2',
  },
  {
    id: 'finance-reports',
    label: 'Finance Reports',
    path: '/portal/finance/reports',
    icon: 'ChartColumn',
    permissions: ['finance.reports.view'],
  },
];

const registrarNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'registrar-overview',
    label: 'Registrar Overview',
    path: '/portal/registrar',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'admissions',
    label: 'Admissions',
    path: '/portal/admissions',
    icon: 'UserPlus',
    permissions: ['admissions.view'],
  },
  {
    id: 'students',
    label: 'Student Records',
    path: '/portal/registrar/students',
    icon: 'Users',
    permissions: ['students.view'],
  },
  {
    id: 'academic-structure',
    label: 'Academic Structure',
    path: '/portal/registrar/academics',
    icon: 'GraduationCap',
    permissions: ['academics.view'],
    children: [
      {
        id: 'departments',
        label: 'Departments',
        path: '/portal/registrar/departments',
        icon: 'Building2',
      },
      {
        id: 'programmes',
        label: 'Programmes',
        path: '/portal/registrar/programmes',
        icon: 'BookOpen',
      },
      {
        id: 'units',
        label: 'Units',
        path: '/portal/registrar/units',
        icon: 'BookMarked',
      },
      {
        id: 'intakes',
        label: 'Intakes',
        path: '/portal/registrar/intakes',
        icon: 'CalendarRange',
      },
    ],
  },
  {
    id: 'registration-management',
    label: 'Registration Management',
    path: '/portal/registrar/registration',
    icon: 'ClipboardList',
    permissions: ['registration.manage'],
  },
  {
    id: 'exams-management',
    label: 'Examination Records',
    path: '/portal/registrar/examinations',
    icon: 'FileCheck2',
    permissions: ['examinations.view'],
  },
  {
    id: 'certification',
    label: 'Certification',
    path: '/portal/registrar/certification',
    icon: 'Award',
    permissions: ['certificates.view'],
  },
  {
    id: 'registrar-reports',
    label: 'Reports',
    path: '/portal/registrar/reports',
    icon: 'ChartNoAxesCombined',
    permissions: ['reports.view'],
  },
];

const hrNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'hr-overview',
    label: 'HR Overview',
    path: '/portal/hr',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'employees',
    label: 'Employees',
    path: '/portal/hr/employees',
    icon: 'Users',
    permissions: ['hr.view'],
  },
  {
    id: 'recruitment',
    label: 'Recruitment',
    path: '/portal/hr/recruitment',
    icon: 'UserRoundPlus',
    permissions: ['hr.manage'],
  },
  {
    id: 'leave',
    label: 'Leave Management',
    path: '/portal/hr/leave',
    icon: 'CalendarCheck',
    permissions: ['hr.view'],
  },
  {
    id: 'payroll',
    label: 'Payroll',
    path: '/portal/hr/payroll',
    icon: 'Wallet',
    permissions: ['hr.payroll.view'],
  },
  {
    id: 'performance',
    label: 'Performance',
    path: '/portal/hr/performance',
    icon: 'ChartLine',
    permissions: ['hr.manage'],
  },
];

const librarianNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'library-overview',
    label: 'Library Overview',
    path: '/portal/library',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'catalogue',
    label: 'Book Catalogue',
    path: '/portal/library/catalogue',
    icon: 'BookOpen',
  },
  {
    id: 'circulation',
    label: 'Circulation',
    path: '/portal/library/circulation',
    icon: 'ArrowLeftRight',
    permissions: ['library.manage'],
  },
  {
    id: 'members',
    label: 'Library Members',
    path: '/portal/library/members',
    icon: 'Users',
    permissions: ['library.manage'],
  },
  {
    id: 'library-resources',
    label: 'Digital Resources',
    path: '/portal/library/digital',
    icon: 'Files',
  },
  {
    id: 'library-reports',
    label: 'Library Reports',
    path: '/portal/library/reports',
    icon: 'ChartColumn',
    permissions: ['reports.view'],
  },
];

const principalNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'principal-overview',
    label: 'Institution Overview',
    path: '/portal/principal',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'academic-performance',
    label: 'Academic Performance',
    path: '/portal/principal/academics',
    icon: 'GraduationCap',
  },
  {
    id: 'staff-performance',
    label: 'Staff Performance',
    path: '/portal/principal/staff',
    icon: 'Users',
  },
  {
    id: 'institution-finance',
    label: 'Financial Overview',
    path: '/portal/principal/finance',
    icon: 'ChartNoAxesCombined',
    permissions: ['finance.reports.view'],
  },
  {
    id: 'institution-reports',
    label: 'Institution Reports',
    path: '/portal/principal/reports',
    icon: 'FileBarChart',
    permissions: ['reports.view'],
  },
  {
    id: 'institution-events',
    label: 'College Events',
    path: '/portal/principal/events',
    icon: 'CalendarDays',
    permissions: ['events.view'],
  },
];

const adminNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'admin-overview',
    label: 'Administration',
    path: '/portal/admin',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'user-management',
    label: 'User Management',
    path: '/portal/admin/users',
    icon: 'Users',
    permissions: ['users.manage'],
  },
  {
    id: 'role-management',
    label: 'Roles & Permissions',
    path: '/portal/admin/roles',
    icon: 'ShieldCheck',
    permissions: ['roles.manage'],
  },
  {
    id: 'system-configuration',
    label: 'System Configuration',
    path: '/portal/admin/configuration',
    icon: 'Settings',
    permissions: ['settings.manage'],
  },
  {
    id: 'audit-logs',
    label: 'Audit Logs',
    path: '/portal/admin/audit',
    icon: 'ClipboardList',
    permissions: ['audit.view'],
  },
  {
    id: 'system-reports',
    label: 'System Reports',
    path: '/portal/admin/reports',
    icon: 'ChartNoAxesCombined',
    permissions: ['reports.view'],
  },
];

// Intentionally scoped to platform configuration and account administration only;
// does not grant automatic navigation to confidential student, finance, HR, or welfare records.
const superAdminNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'platform-overview',
    label: 'Platform Overview',
    path: '/platform',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'platform-settings',
    label: 'Platform Configuration',
    path: '/platform/settings',
    icon: 'Settings',
    permissions: ['settings.manage'],
  },
  {
    id: 'platform-users',
    label: 'Platform Accounts',
    path: '/platform/accounts',
    icon: 'Users',
    permissions: ['users.manage'],
  },
  {
    id: 'platform-roles',
    label: 'Platform Roles',
    path: '/platform/roles',
    icon: 'Shield',
    permissions: ['roles.manage'],
  },
  {
    id: 'platform-audit',
    label: 'Platform Audit',
    path: '/platform/audit',
    icon: 'ScrollText',
    permissions: ['audit.view'],
  },
];

const parentNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'parent-overview',
    label: 'Parent Overview',
    path: '/portal/parent',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'children',
    label: 'My Children',
    path: '/portal/parent/children',
    icon: 'Users',
  },
  {
    id: 'child-academics',
    label: 'Academic Progress',
    path: '/portal/parent/academics',
    icon: 'GraduationCap',
  },
  {
    id: 'child-attendance',
    label: 'Attendance',
    path: '/portal/parent/attendance',
    icon: 'ClipboardCheck',
  },
  {
    id: 'parent-finance',
    label: 'Fees & Payments',
    path: '/portal/parent/finance',
    icon: 'Wallet',
  },
  {
    id: 'parent-communication',
    label: 'Communication',
    path: '/portal/parent/messages',
    icon: 'MessagesSquare',
  },
];

const guestNavigation: PortalNavigationItemConfig[] = [
  {
    id: 'guest-overview',
    label: 'Overview',
    path: '/portal/guest',
    icon: 'LayoutDashboard',
    bottomNavigation: true,
    exact: true,
  },
  {
    id: 'public-courses',
    label: 'Courses',
    path: '/portal/guest/courses',
    icon: 'BookOpen',
  },
  {
    id: 'public-admissions',
    label: 'Admissions',
    path: '/portal/guest/admissions',
    icon: 'UserPlus',
  },
  {
    id: 'public-events',
    label: 'Events',
    path: '/portal/guest/events',
    icon: 'CalendarDays',
  },
];

export const roleNavigation: Record<PortalRole, PortalNavigationItemConfig[]> = {
  SUPER_ADMIN: superAdminNavigation,
  ADMIN: adminNavigation,
  PRINCIPAL: principalNavigation,
  REGISTRAR: registrarNavigation,
  FINANCE_OFFICER: financeNavigation,
  HR: hrNavigation,
  LECTURER: lecturerNavigation,
  LIBRARIAN: librarianNavigation,
  STUDENT: studentNavigation,
  PARENT: parentNavigation,
  GUEST: guestNavigation,
};

export function getPortalNavigation(role: PortalRole): PortalNavigationItemConfig[] {
  return [...sharedNavigation, ...roleNavigation[role]];
}

export function isNavigationPathActive(
  currentPath: string,
  item: PortalNavigationItemConfig
): boolean {
  const normalizedCurrent = currentPath.replace(/\/+$/, '') || '/';
  const normalizedTarget = item.path.replace(/\/+$/, '') || '/';

  if (normalizedCurrent === normalizedTarget) return true;

  if (!item.exact && normalizedCurrent.startsWith(`${normalizedTarget}/`)) {
    return true;
  }

  return item.children?.some((child) => isNavigationPathActive(normalizedCurrent, child)) ?? false;
}
