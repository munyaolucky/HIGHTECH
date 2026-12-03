import type { InstitutionalRoleCode } from './institutional-role-matrix';
import {
  getStaffNavigation,
  ROLE_STAFF_NAV,
  SHARED_STAFF_NAV,
  STAFF_ACCOUNTS,
  type StaffRole,
} from './staff-navigation';

export type NavGroupId =
  | 'dashboard'
  | 'workspace'
  | 'academic'
  | 'teaching'
  | 'examinations'
  | 'certification'
  | 'finance'
  | 'hr'
  | 'student_services'
  | 'administration'
  | 'reports'
  | 'help'
  | 'settings';

export interface NavGroupMeta {
  id: NavGroupId;
  label: string;
  description: string;
  icon: string;
  order: number;
}

export const NAV_GROUPS: NavGroupMeta[] = [
  { id: 'dashboard', label: 'Dashboard', description: 'Role home and institutional overview', icon: 'LayoutDashboard', order: 1 },
  { id: 'workspace', label: 'My Workspace', description: 'Profile, tasks, approvals, calendar, and notices', icon: 'BriefcaseBusiness', order: 2 },
  { id: 'academic', label: 'Academic Management', description: 'Admissions, SIS, programmes, units, and timetables', icon: 'GraduationCap', order: 3 },
  { id: 'teaching', label: 'Teaching & Learning', description: 'Classes, lesson plans, attendance, and library', icon: 'Presentation', order: 4 },
  { id: 'examinations', label: 'Examination Centre', description: 'Exam scheduling, CBT, invigilation, and scripts', icon: 'ClipboardCheck', order: 5 },
  { id: 'certification', label: 'Certification Centre', description: 'Qualifications, credits, rubrics, and QR certificates', icon: 'Award', order: 6 },
  { id: 'finance', label: 'Finance & Supply', description: 'Fee ledgers, M-Pesa, cashiering, procurement, and stores', icon: 'Wallet', order: 7 },
  { id: 'hr', label: 'Human Resources', description: 'Staff files, contracts, leave, and workloads', icon: 'Users', order: 8 },
  { id: 'student_services', label: 'Student Services', description: 'Welfare, hostels, SRC elections, events, and front desk', icon: 'HeartHandshake', order: 9 },
  { id: 'administration', label: 'Administration & Operations', description: 'Platform settings, users, CMS, ICT, fleet, and security', icon: 'ShieldCheck', order: 10 },
  { id: 'reports', label: 'Reports & Analytics', description: 'Academic analytics, TVETA quality, and CSV exports', icon: 'ChartNoAxesCombined', order: 11 },
  { id: 'help', label: 'Help & Support', description: 'Help centre, keyboard shortcuts, and support desk', icon: 'LifeBuoy', order: 12 },
  { id: 'settings', label: 'Account Settings', description: 'Workspace personalization, language, MFA, and security', icon: 'Settings', order: 13 },
];

export type NavBadgeKey =
  | 'unreadNotifications'
  | 'pendingTasks'
  | 'overdueTasks'
  | 'pendingApprovals'
  | 'pendingAdmissions'
  | 'pendingRegistrations'
  | 'pendingDocuments'
  | 'unmarkedScripts'
  | 'examIncidents'
  | 'unreconciledPayments'
  | 'pendingLeave'
  | 'unresolvedTickets';

export interface NavNode {
  id: string;
  label: string;
  path: string;
  icon: string;
  group: NavGroupId;
  description: string;
  keywords: string[];
  permission?: string;
  anyPermissions?: string[];
  allowedRoles?: string[];
  excludedRoles?: string[];
  badgeKey?: NavBadgeKey;
  children?: NavNode[];
}

export type DashboardWidgetId =
  | 'stats'
  | 'workflow_indicators'
  | 'performance_chart'
  | 'tasks'
  | 'activity'
  | 'calendar'
  | 'approvals'
  | 'documents'
  | 'quick_actions';

export const DEFAULT_WIDGET_ORDER: DashboardWidgetId[] = [
  'stats',
  'workflow_indicators',
  'performance_chart',
  'tasks',
  'activity',
  'calendar',
  'approvals',
  'documents',
  'quick_actions',
];

export interface RecentPageEntry {
  path: string;
  label: string;
  visitedAt: string;
}

export interface UserUiPreferences {
  userId: string;
  sidebarCollapsed: boolean;
  sidebarWidth: 'standard' | 'wide';
  density: 'comfortable' | 'compact';
  language: 'en' | 'sw';
  themeMode: 'light' | 'dark' | 'system';
  defaultLandingPath: string;
  favorites: string[];
  recentPages: RecentPageEntry[];
  expandedGroups: NavGroupId[];
  hiddenWidgets: DashboardWidgetId[];
  widgetOrder: DashboardWidgetId[];
  updatedAt: string;
}

export interface NavigationAdminConfig {
  disabledPathsByRole: Record<string, string[]>;
  labelOverrides: Record<string, string>;
  descriptionOverrides: Record<string, string>;
  groupOverrides: Record<string, NavGroupId>;
  defaultLandingByRole: Record<string, string>;
  updatedAt: string;
  updatedBy: string;
}

export interface NavigationAuditRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: 'MENU_CUSTOMIZATION_UPDATED' | 'PLATFORM_CONFIG_UPDATED';
  detail: string;
  createdAt: string;
}

export interface PlatformSystemConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  sessionTimeoutMinutes: number;
  sessionWarningMinutes: number;
  dataRetentionDays: number;
  mfaRequiredForPrivileged: boolean;
  featureFlags: {
    commandPalette: boolean;
    mpesaAutoReconcile: boolean;
    aiAssessmentStudio: boolean;
    selfRegistration: boolean;
    multiLanguageSwahili: boolean;
    examPdfWatermarking: boolean;
  };
  updatedAt: string;
  updatedBy: string;
}

export function createDefaultNavigationAdminConfig(): NavigationAdminConfig {
  return {
    disabledPathsByRole: {},
    labelOverrides: {},
    descriptionOverrides: {},
    groupOverrides: {},
    defaultLandingByRole: {
      SUPER_ADMIN: '/staff/admin/platform',
      DEPUTY_PRINCIPAL: '/staff/deputy/overview',
      ACADEMIC_DEAN: '/staff/academic/dean',
      PRINCIPAL: '/staff/dashboard',
    },
    updatedAt: '2026-01-10T08:00:00.000Z',
    updatedBy: 'System Baseline',
  };
}

export function createDefaultPlatformSystemConfig(): PlatformSystemConfig {
  return {
    maintenanceMode: false,
    maintenanceMessage: 'Scheduled institutional maintenance is underway. Authorised administrators retain access.',
    sessionTimeoutMinutes: 720,
    sessionWarningMinutes: 15,
    dataRetentionDays: 2555,
    mfaRequiredForPrivileged: true,
    featureFlags: {
      commandPalette: true,
      mpesaAutoReconcile: true,
      aiAssessmentStudio: true,
      selfRegistration: true,
      multiLanguageSwahili: true,
      examPdfWatermarking: true,
    },
    updatedAt: '2026-01-10T08:00:00.000Z',
    updatedBy: 'System Baseline',
  };
}

export function createDefaultUserUiPreferences(userId: string): UserUiPreferences {
  return {
    userId,
    sidebarCollapsed: false,
    sidebarWidth: 'standard',
    density: 'comfortable',
    language: 'en',
    themeMode: 'system',
    defaultLandingPath: '/staff/dashboard',
    favorites: ['/staff/dashboard', '/staff/tasks', '/staff/approvals', '/staff/calendar'],
    recentPages: [],
    expandedGroups: ['dashboard', 'workspace', 'academic', 'administration'],
    hiddenWidgets: [],
    widgetOrder: [...DEFAULT_WIDGET_ORDER],
    updatedAt: new Date().toISOString(),
  };
}

export const MASTER_NAV_NODES: NavNode[] = [
  // 1. Dashboard
  {
    id: 'nav-dashboard',
    label: 'Dashboard Home',
    path: '/staff/dashboard',
    icon: 'LayoutDashboard',
    group: 'dashboard',
    description: 'Role-specific KPI summary, pending tasks, and real-time operational widgets',
    keywords: ['home', 'overview', 'kpi', 'stats', 'summary'],
  },
  {
    id: 'nav-role-overview',
    label: 'Role Portal Overview',
    path: '/staff/role-dashboard',
    icon: 'Gauge',
    group: 'dashboard',
    description: 'Interactive cross-module portal directory and live capability summary',
    keywords: ['portals', 'directory', 'capabilities'],
  },
  {
    id: 'nav-principal-overview',
    label: 'Executive Principal Desk',
    path: '/staff/principal/overview',
    icon: 'ShieldCheck',
    group: 'dashboard',
    description: 'College-wide strategic oversight for the Office of the Principal',
    keywords: ['principal', 'executive', 'strategic'],
    allowedRoles: ['PRINCIPAL', 'DEPUTY_PRINCIPAL'],
  },
  {
    id: 'nav-deputy-overview',
    label: 'Deputy Principal Desk',
    path: '/staff/deputy/overview',
    icon: 'ClipboardCheck',
    group: 'dashboard',
    description: 'Delegated academic supervision, attendance oversight, and staff compliance',
    keywords: ['deputy', 'delegated', 'supervision'],
    allowedRoles: ['DEPUTY_PRINCIPAL', 'PRINCIPAL'],
  },
  {
    id: 'nav-academic-dean',
    label: 'Academic Dean Overview',
    path: '/staff/academic/dean',
    icon: 'GraduationCap',
    group: 'dashboard',
    description: 'Curriculum standards, timetables, assessment review, and programme boards',
    keywords: ['dean', 'curriculum', 'programmes'],
    allowedRoles: ['ACADEMIC_DEAN', 'REGISTRAR', 'PRINCIPAL'],
  },

  // 2. My Workspace
  {
    id: 'nav-profile',
    label: 'My Profile',
    path: '/staff/profile',
    icon: 'User',
    group: 'workspace',
    description: 'View and update staff contact profile, office location, and credentials',
    keywords: ['account', 'bio', 'phone', 'employee'],
  },
  {
    id: 'nav-duties',
    label: 'My Duties & Permissions',
    path: '/staff/duties',
    icon: 'ShieldCheck',
    group: 'workspace',
    description: 'Review assigned responsibilities, restrictions, and active RBAC grants',
    keywords: ['rbac', 'access', 'rights', 'scope'],
  },
  {
    id: 'nav-tasks',
    label: 'My Tasks & Deadlines',
    path: '/staff/tasks',
    icon: 'ClipboardList',
    group: 'workspace',
    description: 'Track assigned tasks, escalations, and SLA completion performance',
    keywords: ['todo', 'assignments', 'sla', 'deadlines'],
    badgeKey: 'pendingTasks',
  },
  {
    id: 'nav-approvals',
    label: 'Approvals Queue',
    path: '/staff/approvals',
    icon: 'CheckCircle',
    group: 'workspace',
    description: 'Unified pending approvals across registrations, documents, leave, and governance',
    keywords: ['approve', 'workflow', 'signoff', 'pending'],
    badgeKey: 'pendingApprovals',
  },
  {
    id: 'nav-calendar',
    label: 'Institutional Calendar',
    path: '/staff/calendar',
    icon: 'CalendarDays',
    group: 'workspace',
    description: 'Academic dates, examination schedules, college events, and task deadlines',
    keywords: ['schedule', 'events', 'dates', 'timetable'],
  },
  {
    id: 'nav-messages',
    label: 'Messages',
    path: '/staff/messages',
    icon: 'MessageSquare',
    group: 'workspace',
    description: 'Direct internal staff correspondence and departmental threads',
    keywords: ['inbox', 'chat', 'internal mail'],
  },
  {
    id: 'nav-notifications',
    label: 'Notifications',
    path: '/staff/notifications',
    icon: 'Bell',
    group: 'workspace',
    description: 'System alerts, approval triggers, and official institutional notices',
    keywords: ['alerts', 'notices', 'bell'],
    badgeKey: 'unreadNotifications',
  },
  {
    id: 'nav-documents',
    label: 'Documents',
    path: '/staff/documents',
    icon: 'Folder',
    group: 'workspace',
    description: 'Authorized institutional circulars, departmental files, and official templates',
    keywords: ['files', 'pdf', 'policies', 'letters'],
    permission: 'staff.documents.read',
    badgeKey: 'pendingDocuments',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-signatures',
    label: 'Digital Signatures',
    path: '/staff/signatures',
    icon: 'FilePenLine',
    group: 'workspace',
    description: 'Cryptographic signing workflow and signatory audit verification',
    keywords: ['sign', 'seal', 'digest'],
    permission: 'staff.documents.read',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-activity',
    label: 'Activity History',
    path: '/staff/activity',
    icon: 'Clock',
    group: 'workspace',
    description: 'Personal session logins, recent operational actions, and security timeline',
    keywords: ['history', 'logins', 'audit', 'recent'],
  },

  // 3. Academic Management
  {
    id: 'nav-sis',
    label: 'Student Information (SIS)',
    path: '/staff/sis',
    icon: 'GraduationCap',
    group: 'academic',
    description: 'Authorized student master records, enrolment status, and academic history',
    keywords: ['students', 'records', 'enrolment', 'profiles'],
    permission: 'sis.students.read',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-admissions',
    label: 'Admissions & Enrolment',
    path: '/staff/module/admissions',
    icon: 'UserPlus',
    group: 'academic',
    description: 'Applicant review, offers, document verification, and student conversion',
    keywords: ['applicants', 'intake', 'offers', 'crm'],
    anyPermissions: ['registrar.admissions.manage', 'admissions.applications.manage'],
    badgeKey: 'pendingAdmissions',
  },
  {
    id: 'nav-registrar',
    label: 'Registrar & Transcripts',
    path: '/staff/module/registrar',
    icon: 'FileText',
    group: 'academic',
    description: 'Unit registrations, graduation clearance, and official TRX transcripts',
    keywords: ['transcript', 'clearance', 'graduation'],
    anyPermissions: ['registrar.transcripts.issue', 'exams.moderation.manage'],
  },
  {
    id: 'nav-generator',
    label: 'Central Reg Generator',
    path: '/staff/module/generator',
    icon: 'Network',
    group: 'academic',
    description: 'Atomic institutional registration and staff number sequence control',
    keywords: ['sequence', 'reg number', 'admission number'],
    permission: 'erp.generator.access',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-hod-overview',
    label: 'Department Overview (HOD)',
    path: '/staff/hod/overview',
    icon: 'Building',
    group: 'academic',
    description: 'Departmental unit allocations, lecturer roster, and academic performance',
    keywords: ['department', 'hod', 'units'],
    permission: 'hod.department.read',
  },
  {
    id: 'nav-hod-attendance',
    label: 'Dept Attendance Monitor',
    path: '/staff/hod/attendance',
    icon: 'ClipboardCheck',
    group: 'academic',
    description: 'Departmental lesson delivery, registers, and absence escalations',
    keywords: ['attendance', 'department', 'monitor'],
    permission: 'hod.department.read',
  },
  {
    id: 'nav-principal-attendance',
    label: 'Institutional Attendance Oversight',
    path: '/staff/principal/attendance',
    icon: 'ClipboardCheck',
    group: 'academic',
    description: 'College-wide lecture delivery compliance and absence escalation resolution',
    keywords: ['oversight', 'attendance', 'teaching'],
    anyPermissions: ['principal.performance.read', 'registrar.records.manage'],
  },

  // 4. Teaching & Learning
  {
    id: 'nav-lecturer',
    label: 'Teaching, Lessons & Absence',
    path: '/staff/module/lecturer',
    icon: 'Presentation',
    group: 'teaching',
    description: 'Allocated units, schemes of work, lesson plans, and student attendance',
    keywords: ['classes', 'lessons', 'schemes', 'notes'],
    anyPermissions: ['lecturer.classes.read', 'hod.workloads.approve'],
  },
  {
    id: 'nav-library',
    label: 'Library & Digital Resources',
    path: '/staff/module/library',
    icon: 'Library',
    group: 'teaching',
    description: 'Book circulation, reservations, overdue clearances, and digital repository',
    keywords: ['books', 'ebooks', 'borrow', 'catalogue'],
    anyPermissions: ['library.catalogue.manage', 'lecturer.materials.manage'],
  },

  // 5. Examination Centre
  {
    id: 'nav-examination',
    label: 'CBT & Examination Engine',
    path: '/staff/module/examination',
    icon: 'GraduationCap',
    group: 'examinations',
    description: 'Exam timetables, CBT authoring, moderation, marking, and results release',
    keywords: ['exams', 'cbt', 'marking', 'moderation', 'results'],
    anyPermissions: [
      'exams.cbt.manage',
      'lecturer.assessments.manage',
      'hod.moderation.review',
      'registrar.exams.read',
    ],
    badgeKey: 'unmarkedScripts',
  },
  {
    id: 'nav-invigilator',
    label: 'Invigilator Operations',
    path: '/staff/invigilator',
    icon: 'MonitorCheck',
    group: 'examinations',
    description: 'Live exam session supervision, attendance lock, and incident logging',
    keywords: ['invigilation', 'malpractice', 'incidents', 'sessions'],
    permission: 'exams.invigilate.sessions',
    badgeKey: 'examIncidents',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-question-bank',
    label: 'Central Question Bank',
    path: '/staff/admin/question-bank',
    icon: 'ClipboardCheck',
    group: 'examinations',
    description: '63-type assessment items, rubrics, and moderated question pools',
    keywords: ['questions', 'items', 'bank'],
    permission: 'admin.certification.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-results-certificates',
    label: 'Results & QR Certificates',
    path: '/staff/admin/results-certificates',
    icon: 'Award',
    group: 'examinations',
    description: 'Moderated result release, transcript signing, and QR certificate issuance',
    keywords: ['certificates', 'qr', 'release', 'grades'],
    permission: 'admin.certification.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },

  // 6. Certification Centre
  {
    id: 'nav-cert-candidates',
    label: 'Certification Candidates',
    path: '/staff/admin/candidates',
    icon: 'Users',
    group: 'certification',
    description: 'KNEC, CDACC, KASNEB, and CISCO candidate enrolment registry',
    keywords: ['candidates', 'knec', 'cdacc', 'kasneb'],
    permission: 'admin.certification.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-cert-classes',
    label: 'Classes & Programmes',
    path: '/staff/admin/classes',
    icon: 'Layers',
    group: 'certification',
    description: 'Curriculum classes, intakes, and programme qualification mapping',
    keywords: ['classes', 'programmes', 'cohorts'],
    permission: 'admin.certification.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-cert-modules',
    label: 'Modules & Assignments',
    path: '/staff/admin/modules',
    icon: 'BookOpen',
    group: 'certification',
    description: 'Unit modules, competency outcomes, and assessment weights',
    keywords: ['modules', 'units', 'competencies'],
    permission: 'admin.certification.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-cert-credits',
    label: 'Exam Credit Ledger',
    path: '/staff/admin/credits',
    icon: 'Wallet',
    group: 'certification',
    description: 'Candidate exam token credits and assessment sitting authorizations',
    keywords: ['credits', 'tokens', 'exam fees'],
    permission: 'admin.certification.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-cert-progression',
    label: 'Student Progression',
    path: '/staff/admin/progression',
    icon: 'GraduationCap',
    group: 'certification',
    description: 'Trimester progression boards, supplementary rules, and completion status',
    keywords: ['progression', 'promotion', 'completion'],
    permission: 'admin.certification.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-cert-skills',
    label: 'Skills, Rubrics & AI Studio',
    path: '/staff/admin/skills-studio',
    icon: 'Sparkles',
    group: 'certification',
    description: 'Practical competency rubrics and structured rubric calibration tools',
    keywords: ['skills', 'rubrics', 'competency'],
    permission: 'admin.certification.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },

  // 7. Finance & Supply
  {
    id: 'nav-finance-ledger',
    label: 'Fee Accounts & M-Pesa',
    path: '/staff/module/finance',
    icon: 'Wallet',
    group: 'finance',
    description: 'Student billing, KES/USD ledgers, M-Pesa reconciliation, and fee clearance',
    keywords: ['fees', 'mpesa', 'invoices', 'receipts', 'billing'],
    permission: 'finance.accounts.read',
    badgeKey: 'unreconciledPayments',
    excludedRoles: ['CASHIER', 'SUPER_ADMIN'],
  },
  {
    id: 'nav-finance-accounting',
    label: 'Accounting & Journals',
    path: '/staff/finance/accounting',
    icon: 'Receipt',
    group: 'finance',
    description: 'General ledger reconciliation, journal entries, and bank batch controls',
    keywords: ['accounting', 'journals', 'cashbook'],
    permission: 'finance.accounts.read',
    excludedRoles: ['CASHIER', 'SUPER_ADMIN'],
  },
  {
    id: 'nav-finance-cashier',
    label: 'Cashier Collection Desk',
    path: '/staff/finance/cashier',
    icon: 'CreditCard',
    group: 'finance',
    description: 'Point-of-collection payment recording, receipts, and daily shift summary',
    keywords: ['cashier', 'receipts', 'collection', 'shift'],
    permission: 'finance.accounts.read',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-finance-hostels',
    label: 'Hostel Charge Approvals',
    path: '/staff/module/hostels',
    icon: 'CreditCard',
    group: 'finance',
    description: 'Approve hostel fee postings drafted by Residential Services',
    keywords: ['hostel fees', 'billing', 'charges'],
    permission: 'finance.approvals.manage',
    allowedRoles: ['FINANCE_OFFICER', 'FINANCE_MANAGER'],
  },
  {
    id: 'nav-procurement-orders',
    label: 'Requisitions & LPOs',
    path: '/staff/procurement/orders',
    icon: 'ShoppingCart',
    group: 'finance',
    description: 'Departmental purchase requisitions, quotes, and local purchase orders',
    keywords: ['procurement', 'lpo', 'purchases'],
    permission: 'procurement.orders.create',
  },
  {
    id: 'nav-procurement-vendors',
    label: 'Prequalified Vendors',
    path: '/staff/procurement/vendors',
    icon: 'Truck',
    group: 'finance',
    description: 'Approved supplier database and compliance verification',
    keywords: ['suppliers', 'vendors', 'tenders'],
    permission: 'procurement.vendors.manage',
  },
  {
    id: 'nav-stores-inventory',
    label: 'Stock Inventory & GRNs',
    path: '/staff/stores/inventory',
    icon: 'Package',
    group: 'finance',
    description: 'Central stores balances, Goods Received Notes, and stock audits',
    keywords: ['stores', 'grn', 'inventory', 'stock'],
    permission: 'stores.inventory.manage',
  },
  {
    id: 'nav-stores-issues',
    label: 'Department Stock Issues',
    path: '/staff/stores/issues',
    icon: 'PackageCheck',
    group: 'finance',
    description: 'Issue approved departmental stationery and laboratory consumables',
    keywords: ['dispatch', 'consumables', 'issues'],
    permission: 'stores.issues.manage',
  },

  // 8. Human Resources
  {
    id: 'nav-hr-directory',
    label: 'Staff Directory & Files',
    path: '/staff/module/hr',
    icon: 'Users',
    group: 'hr',
    description: 'Authorized staff personnel registry, documents, and onboarding files',
    keywords: ['staff', 'employees', 'personnel', 'hr'],
    permission: 'hr.staff.read',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-hr-contracts',
    label: 'Contracts & Leave Review',
    path: '/staff/hr/operations',
    icon: 'BriefcaseBusiness',
    group: 'hr',
    description: 'Contract lifecycle, recruitment approvals, and staff leave requests',
    keywords: ['contracts', 'leave', 'recruitment'],
    permission: 'hr.contracts.manage',
    badgeKey: 'pendingLeave',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-hr-attendance',
    label: 'Staff Attendance & Workloads',
    path: '/staff/hr/attendance',
    icon: 'Clock',
    group: 'hr',
    description: 'Departmental workload balancing and staff duty attendance logs',
    keywords: ['workloads', 'roster', 'hr attendance'],
    permission: 'hr.attendance.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },

  // 9. Student Services
  {
    id: 'nav-hostels',
    label: 'Hostels & Welfare Desk',
    path: '/staff/module/hostels',
    icon: 'Bed',
    group: 'student_services',
    description: 'Residence bed allocations, visitor checks, and confidential welfare intake',
    keywords: ['accommodation', 'hostels', 'counselling', 'welfare'],
    anyPermissions: ['hostels.allocations.manage', 'welfare.cases.manage', 'hostels.visitors.manage'],
  },
  {
    id: 'nav-community',
    label: 'SRC Elections & Clubs',
    path: '/staff/module/community',
    icon: 'Vote',
    group: 'student_services',
    description: 'Student governance ballots, clubs registration, and campus community',
    keywords: ['elections', 'src', 'clubs', 'societies'],
    anyPermissions: ['community.elections.manage', 'comms.events.manage'],
  },
  {
    id: 'nav-engagement',
    label: 'Guardians, Notices & Careers',
    path: '/staff/module/engagement',
    icon: 'Users',
    group: 'student_services',
    description: 'Consented guardian communications, alumni careers, and stakeholder desk',
    keywords: ['parents', 'guardians', 'careers', 'notices'],
    anyPermissions: ['welfare.cases.manage', 'comms.notices.publish'],
  },
  {
    id: 'nav-events',
    label: 'Events Management',
    path: '/staff/events',
    icon: 'CalendarDays',
    group: 'student_services',
    description: 'College events calendar, speaker schedules, tickets, and QR check-in',
    keywords: ['events', 'seminars', 'checkin'],
    permission: 'event.view',
  },
  {
    id: 'nav-reception',
    label: 'Front Desk Visitor Log',
    path: '/staff/reception/visitors',
    icon: 'BookMarked',
    group: 'student_services',
    description: 'Visitor check-in register, prospective enquiries, and appointments',
    keywords: ['reception', 'visitors', 'front office'],
    permission: 'reception.visitors.manage',
  },
  {
    id: 'nav-campus-services',
    label: 'Enquiries & Campus Services',
    path: '/staff/module/campus-services',
    icon: 'ClipboardCheck',
    group: 'student_services',
    description: 'Enquiries CRM, institutional obligations, and appointments desk',
    keywords: ['enquiries', 'crm', 'appointments', 'services'],
    anyPermissions: [
      'admissions.crm.manage',
      'qa.frameworks.manage',
      'registrar.records.manage',
      'principal.reports.read',
      'reception.appointments.view',
    ],
  },

  // 10. Administration & Operations
  {
    id: 'nav-platform-config',
    label: 'Platform Configuration & Flags',
    path: '/staff/admin/platform',
    icon: 'Gauge',
    group: 'administration',
    description: 'Maintenance mode, feature flags, retention policy, and system health',
    keywords: ['platform', 'maintenance', 'feature flags', 'super admin'],
    anyPermissions: ['platform.baseline.read', 'admin.users.manage'],
  },
  {
    id: 'nav-admin-navigation',
    label: 'Menu & Navigation Config',
    path: '/staff/admin/navigation',
    icon: 'Network',
    group: 'administration',
    description: 'Customize role menu visibility, labels, default landing pages, and audit trail',
    keywords: ['menus', 'sidebar config', 'navigation admin'],
    anyPermissions: ['admin.users.manage', 'platform.config.manage'],
  },
  {
    id: 'nav-admin-users',
    label: 'Users & Role Access',
    path: '/staff/admin/users',
    icon: 'ShieldCheck',
    group: 'administration',
    description: 'Manage staff & portal accounts, role scopes, and session revocations',
    keywords: ['users', 'roles', 'accounts', 'permissions'],
    permission: 'admin.users.manage',
  },
  {
    id: 'nav-registration',
    label: 'User Registration Queue',
    path: '/staff/registration',
    icon: 'UserPlus',
    group: 'administration',
    description: 'Review central onboarding submissions and issue activation invitations',
    keywords: ['onboarding', 'registration', 'invitations'],
    permission: 'staff.registration.view',
    badgeKey: 'pendingRegistrations',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-manual-reg',
    label: 'Manual Portal Registration',
    path: '/staff/admin/users/manual-registration',
    icon: 'UserPlus',
    group: 'administration',
    description: 'Register a verified student, staff, parent, contractor, or guest directly',
    keywords: ['manual registration', 'create user'],
    permission: 'staff.registration.view',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-admin-campuses',
    label: 'Campuses & Departments',
    path: '/staff/admin/campuses',
    icon: 'Building2',
    group: 'administration',
    description: 'Configure college campuses, academic schools, and administrative units',
    keywords: ['campuses', 'departments', 'faculties'],
    permission: 'admin.campuses.read',
  },
  {
    id: 'nav-admin-approvals',
    label: 'Workflows & Approvals',
    path: '/staff/admin/approvals',
    icon: 'CheckCircle',
    group: 'administration',
    description: 'Institutional governance workflows and calendar change approvals',
    keywords: ['workflows', 'governance'],
    permission: 'admin.workflows.approve',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-principal-approvals',
    label: 'Executive Approvals',
    path: '/staff/principal/approvals',
    icon: 'CheckCircle',
    group: 'administration',
    description: 'High-value executive sign-offs for Principal and Deputy Principal',
    keywords: ['executive', 'signoff'],
    permission: 'principal.approvals.manage',
  },
  {
    id: 'nav-doc-config',
    label: 'Document System Config',
    path: '/staff/admin/document-config',
    icon: 'FolderCheck',
    group: 'administration',
    description: 'Manage document categories, retention rules, and approval workflows',
    keywords: ['document config', 'retention', 'templates'],
    permission: 'teaching.policy.configure',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-attendance-policy',
    label: 'Attendance Escalation Policy',
    path: '/staff/admin/attendance-policy',
    icon: 'Gauge',
    group: 'administration',
    description: 'Configure absence thresholds and automatic Head of Department escalation rules',
    keywords: ['attendance policy', 'escalation'],
    permission: 'teaching.policy.configure',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-website-cms',
    label: 'Website Content CMS',
    path: '/staff/website',
    icon: 'Globe',
    group: 'administration',
    description: 'Maintain public department profiles, staff directory, and approvals',
    keywords: ['cms', 'website', 'public'],
    permission: 'website.content.view',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-broadcasts',
    label: 'Broadcasts & Circulars',
    path: '/staff/communications',
    icon: 'Megaphone',
    group: 'administration',
    description: 'Publish institutional broadcasts and targeted stakeholder notices',
    keywords: ['broadcasts', 'announcements', 'comms'],
    permission: 'comms.broadcast.manage',
    excludedRoles: ['SUPER_ADMIN'],
  },
  {
    id: 'nav-qr-codes',
    label: 'Central QR Management',
    path: '/staff/qr-codes',
    icon: 'QrCode',
    group: 'administration',
    description: 'Generate and audit official verification QR codes across certificates and events',
    keywords: ['qr', 'verification', 'scan'],
  },
  {
    id: 'nav-admin-audit',
    label: 'Audit & Governance Logs',
    path: '/staff/admin/audit',
    icon: 'ShieldCheck',
    group: 'administration',
    description: 'Inspect immutable authentication, governance, and administrative audit logs',
    keywords: ['audit', 'compliance', 'security logs'],
    anyPermissions: ['admin.audit.read', 'admin.users.manage'],
  },
  {
    id: 'nav-admin-baseline',
    label: 'Feature Register & Baseline',
    path: '/staff/admin/baseline',
    icon: 'ClipboardCheck',
    group: 'administration',
    description: '84-module institutional baseline inventory and Cloud SQL table health',
    keywords: ['baseline', 'modules', 'health'],
    permission: 'platform.baseline.read',
  },
  {
    id: 'nav-ai-governance',
    label: 'AI Governance & Quotas',
    path: '/staff/module/ai-governance',
    icon: 'MonitorCheck',
    group: 'administration',
    description: 'AI usage policy guardrails, PII redaction, and quota management',
    keywords: ['ai', 'quotas', 'pii', 'redaction'],
    permission: 'it.ai.governance',
  },
  {
    id: 'nav-chatbot-admin',
    label: 'Chatbot Knowledge Desk',
    path: '/staff/module/chatbot-admin',
    icon: 'Monitor',
    group: 'administration',
    description: 'Manage approved public FAQ and institutional knowledge base entries',
    keywords: ['faq', 'knowledge base'],
    permission: 'it.chatbot.manage',
  },
  {
    id: 'nav-it-assets',
    label: 'Assets & Network Logs',
    path: '/staff/it/assets',
    icon: 'Wrench',
    group: 'administration',
    description: 'College switches, servers, workstations, and network health registry',
    keywords: ['assets', 'hardware', 'network'],
    permission: 'it.assets.manage',
  },
  {
    id: 'nav-tech-labs',
    label: 'Lab Stations & Faults',
    path: '/staff/tech/labs',
    icon: 'Laptop',
    group: 'administration',
    description: 'Computing laboratory workstation readiness and preventative fault checks',
    keywords: ['labs', 'workstations', 'hardware'],
    permission: 'tech.labs.manage',
  },
  {
    id: 'nav-security-incidents',
    label: 'Gate Control & Incident Log',
    path: '/staff/security/incidents',
    icon: 'AlertTriangle',
    group: 'administration',
    description: 'Campus entry gates, visitor verification, night escorts, and incidents',
    keywords: ['security', 'gates', 'incidents', 'patrol'],
    permission: 'security.incidents.manage',
  },
  {
    id: 'nav-transport-fleet',
    label: 'Fleet & Inter-Campus Trips',
    path: '/staff/transport/fleet',
    icon: 'Bus',
    group: 'administration',
    description: 'College bus dispatch, shuttle schedules, fuel logs, and fleet servicing',
    keywords: ['fleet', 'transport', 'buses', 'trips'],
    permission: 'transport.fleet.manage',
  },

  // 11. Reports & Analytics
  {
    id: 'nav-exam-analytics',
    label: 'Exam Analytics',
    path: '/staff/analytics',
    icon: 'ChartNoAxesCombined',
    group: 'reports',
    description: 'Programme pass rates, cohort benchmarks, and assessment distribution analytics',
    keywords: ['analytics', 'charts', 'pass rates'],
    permission: 'analytics.exams.view',
  },
  {
    id: 'nav-interventions',
    label: 'Academic Interventions',
    path: '/staff/interventions',
    icon: 'HeartHandshake',
    group: 'reports',
    description: 'Early-warning academic support plans and student referral tracking',
    keywords: ['interventions', 'at risk', 'referrals'],
    permission: 'interventions.plan.manage',
  },
  {
    id: 'nav-reports-hub',
    label: 'Authorized Reports Centre',
    path: '/staff/reports',
    icon: 'TrendingUp',
    group: 'reports',
    description: 'Role-scoped operational reports with safe CSV export',
    keywords: ['reports', 'csv', 'export'],
  },
  {
    id: 'nav-quality-reports',
    label: 'Quality & TVETA Reports',
    path: '/staff/module/quality-reports',
    icon: 'FolderCheck',
    group: 'reports',
    description: 'TVETA accreditation audits, financial compliance, and document archives',
    keywords: ['tveta', 'quality', 'audits', 'compliance'],
    anyPermissions: ['qa.audits.manage', 'principal.reports.read', 'finance.reports.read', 'library.digital.manage'],
  },
  {
    id: 'nav-principal-performance',
    label: 'Institutional Performance',
    path: '/staff/principal/performance',
    icon: 'ChartNoAxesCombined',
    group: 'reports',
    description: 'Executive college KPIs across departments and campuses',
    keywords: ['performance', 'kpi', 'executive'],
    permission: 'principal.performance.read',
  },

  // 12. Help & Support
  {
    id: 'nav-help-centre',
    label: 'Help Centre & Guides',
    path: '/staff/help',
    icon: 'HelpCircle',
    group: 'help',
    description: 'Role quick-start guides, keyboard shortcuts, and policy handbook',
    keywords: ['help', 'guide', 'manual', 'shortcuts'],
  },
  {
    id: 'nav-support',
    label: 'Support Tickets',
    path: '/staff/support',
    icon: 'LifeBuoy',
    group: 'help',
    description: 'Submit ICT or administrative support requests and track resolution updates',
    keywords: ['tickets', 'helpdesk', 'support'],
    permission: 'staff.support.access',
    badgeKey: 'unresolvedTickets',
  },
  {
    id: 'nav-it-helpdesk',
    label: 'Help Centre Admin Queue',
    path: '/staff/module/ai-support',
    icon: 'Ticket',
    group: 'help',
    description: 'IT Support & Lab Tech internal incident resolution queue',
    keywords: ['incidents', 'it support', 'queue'],
    anyPermissions: ['it.tickets.manage', 'tech.faults.resolve'],
  },

  // 13. Account Settings
  {
    id: 'nav-settings',
    label: 'Workspace Settings',
    path: '/staff/settings',
    icon: 'Settings',
    group: 'settings',
    description: 'Theme, sidebar width, layout density, language, default page, and dashboard widgets',
    keywords: ['preferences', 'theme', 'language', 'widgets', 'layout'],
  },
  {
    id: 'nav-security',
    label: 'Account Security & MFA',
    path: '/staff/security',
    icon: 'Lock',
    group: 'settings',
    description: 'Password updates, two-factor authentication (MFA), and active sessions',
    keywords: ['password', 'mfa', '2fa', 'sessions'],
  },
];

const PROTECTED_FALLBACK_PATHS = new Set([
  '/staff/dashboard',
  '/staff/settings',
  '/staff/security',
  '/staff/admin/navigation',
]);

export interface ResolvedNavGroup {
  id: NavGroupId;
  label: string;
  description: string;
  icon: string;
  items: NavNode[];
}

export function resolveEffectiveRoleLabel(
  baseRole: StaffRole | 'UNCONFIGURED',
  actualRole?: string | null
): string {
  const upper = (actualRole || '').trim().toUpperCase();
  if (upper && upper !== 'UNCONFIGURED') return upper;
  return baseRole;
}

export function isPathSafeForPortal(path: string | undefined | null): boolean {
  if (!path || typeof path !== 'string') return false;
  const trimmed = path.trim();
  if (trimmed.length === 0 || trimmed.length > 160) return false;
  if (trimmed.includes('://') || trimmed.startsWith('//') || trimmed.toLowerCase().includes('javascript:')) {
    return false;
  }
  return trimmed.startsWith('/staff/') || trimmed.startsWith('/portal/');
}

const UI_TO_BACKEND_PERMISSION_ALIASES: Record<string, readonly string[]> = {
  'comms.broadcast.manage': ['website.content.approve', 'event.notification.manage'],
  'website.content.view': ['website.content.view'],
  'event.view': ['event.view'],
  'sis.students.read': ['students.view'],
  'staff.registration.view': ['registration.manage', 'users.create'],
  'staff.documents.read': ['staff.profile.view', 'teaching.documents.submit', 'teaching.documents.approve'],
  'staff.support.access': ['staff.profile.view'],
  'admin.users.manage': ['users.view', 'users.update'],
  'admin.certification.manage': [
    'certifications.manage',
    'certificates.issue',
    'certification.bodies.manage',
    'examinations.manage',
  ],
  'analytics.exams.view': ['analytics.exams.view'],
  'interventions.plan.manage': ['interventions.plan.manage'],
  'exams.invigilate.sessions': ['exams.invigilate'],
  'admin.campuses.read': ['users.view', 'teaching.policy.configure', 'tasks.assign.cross_campus'],
  'teaching.policy.configure': ['teaching.policy.configure'],
  'erp.generator.access': ['registration.manage', 'users.create'],
  'admin.workflows.approve': ['tasks.view.all', 'teaching.policy.configure'],
  'admin.audit.read': ['users.view', 'reports.view'],
  'platform.baseline.read': ['users.update', 'teaching.policy.configure', 'it.support.manage', 'reports.view'],
  'platform.config.manage': ['users.update', 'teaching.policy.configure'],
  'principal.performance.read': ['teaching.reports.view', 'tasks.view.all'],
  'principal.approvals.manage': ['teaching.documents.approve', 'results.approve', 'tasks.view.all'],
  'principal.reports.read': ['reports.export', 'reports.view'],
  'registrar.transcripts.issue': ['registration.manage', 'certificates.issue', 'results.approve'],
  'registrar.records.manage': ['registration.manage', 'students.view'],
  'registrar.admissions.manage': ['admissions.manage'],
  'registrar.exams.read': ['examinations.manage', 'academics.view'],
  'finance.accounts.read': ['finance.view'],
  'finance.approvals.manage': ['finance.manage', 'credits.approve'],
  'finance.reports.read': ['finance.view', 'reports.view'],
  'hr.staff.read': ['hr.view'],
  'hr.contracts.manage': ['hr.manage'],
  'hr.leave.review': ['hr.manage'],
  'hr.attendance.manage': ['hr.manage', 'hr.view'],
  'lecturer.classes.read': ['teaching.view', 'teaching.manage'],
  'lecturer.assessments.manage': ['exam.mark', 'results.manage'],
  'lecturer.materials.manage': ['teaching.view', 'teaching.documents.submit'],
  'library.catalogue.manage': ['library.manage'],
  'library.digital.manage': ['library.manage', 'reports.view'],
  'it.tickets.manage': ['it.support.manage'],
  'it.ai.governance': ['it.support.manage'],
  'it.chatbot.manage': ['it.support.manage'],
  'it.assets.manage': ['assets.manage'],
  'hod.department.read': ['teaching.view', 'tasks.view.department'],
  'hod.workloads.approve': ['teaching.documents.approve', 'tasks.view.department'],
  'hod.moderation.review': ['exam.moderate', 'exam.marks.approve'],
  'admissions.applications.manage': ['admissions.manage'],
  'admissions.crm.manage': ['admissions.manage', 'students.view'],
  'exams.cbt.manage': ['examinations.manage'],
  'exams.moderation.manage': ['exam.moderate', 'results.manage'],
  'qa.audits.manage': ['reports.view', 'teaching.reports.view'],
  'qa.frameworks.manage': ['reports.view', 'academics.view'],
  'welfare.cases.manage': ['students.view', 'teaching.absence.review'],
  'community.elections.manage': ['students.view', 'event.view'],
  'comms.events.manage': ['event.publish', 'event.view'],
  'comms.notices.publish': ['website.content.view', 'event.notification.manage'],
  'hostels.allocations.manage': ['students.view', 'assets.manage'],
  'hostels.visitors.manage': ['assets.manage', 'event.checkin'],
  'tech.labs.manage': ['it.support.manage', 'assets.manage'],
  'tech.faults.resolve': ['it.support.manage'],
  'procurement.orders.create': ['assets.manage'],
  'procurement.vendors.manage': ['assets.manage', 'reports.view'],
  'stores.inventory.manage': ['assets.manage'],
  'stores.issues.manage': ['assets.manage'],
  'reception.visitors.manage': ['event.checkin', 'event.registration.view'],
  'reception.appointments.view': ['event.view', 'event.registration.view'],
  'security.incidents.manage': ['assets.manage', 'event.checkin'],
  'transport.fleet.manage': ['assets.manage'],
};

export function hasPermissionOrBackendAlias(
  permissions: readonly string[],
  requiredPerm: string
): boolean {
  if (permissions.includes(requiredPerm)) return true;
  const aliases = UI_TO_BACKEND_PERMISSION_ALIASES[requiredPerm];
  if (!aliases) return false;
  return aliases.some((alias) => permissions.includes(alias));
}

export function buildPermittedNavigationTree(params: {
  role: StaffRole | 'UNCONFIGURED';
  actualRole?: string | null;
  permissions: string[];
  adminConfig?: NavigationAdminConfig;
}): {
  groups: ResolvedNavGroup[];
  items: NavNode[];
  defaultLandingPath: string;
} {
  const { role, actualRole, permissions, adminConfig } = params;
  const effectiveRole = resolveEffectiveRoleLabel(role, actualRole);

  if (role === 'UNCONFIGURED' || !STAFF_ACCOUNTS[role]) {
    const basicItems = MASTER_NAV_NODES.filter((n) =>
      n.path === '/staff/role-dashboard' || n.path === '/staff/help' || n.path === '/staff/security'
    );
    const groups = NAV_GROUPS.map((g) => ({
      ...g,
      items: basicItems.filter((item) => item.group === g.id),
    })).filter((g) => g.items.length > 0);
    return { groups, items: basicItems, defaultLandingPath: '/staff/role-dashboard' };
  }

  // Known paths authorized in baseline role navigation + extended role-specific routes
  const legacyNav = getStaffNavigation(role, permissions);
  const aliasedBaselinePaths = [...(ROLE_STAFF_NAV[role] ?? []), ...SHARED_STAFF_NAV]
    .filter((item) => !item.permission || hasPermissionOrBackendAlias(permissions, item.permission))
    .map((item) => item.path);
  const legacyPaths = new Set([
    ...legacyNav.roleItems.map((i) => i.path),
    ...legacyNav.sharedItems.map((i) => i.path),
    ...aliasedBaselinePaths,
  ]);

  const disabledForRole = new Set<string>([
    ...(adminConfig?.disabledPathsByRole?.[role] ?? []),
    ...(effectiveRole !== role ? adminConfig?.disabledPathsByRole?.[effectiveRole] ?? [] : []),
  ]);

  const isSuperAdmin = effectiveRole === 'SUPER_ADMIN';
  const SUPER_ADMIN_PLATFORM_PATHS = new Set([
    '/staff/admin/platform',
    '/staff/admin/navigation',
    '/staff/admin/users',
    '/staff/admin/campuses',
    '/staff/admin/audit',
    '/staff/admin/baseline',
    '/staff/module/ai-governance',
  ]);

  const permittedNodes: NavNode[] = [];
  for (const rawNode of MASTER_NAV_NODES) {
    // Enforce admin disabled menu items (except protected core pages for ADMIN/SUPER_ADMIN)
    const isAdminUser = role === 'ADMIN' || effectiveRole === 'SUPER_ADMIN';
    if (disabledForRole.has(rawNode.path) && !(isAdminUser && PROTECTED_FALLBACK_PATHS.has(rawNode.path))) {
      continue;
    }

    if (rawNode.excludedRoles && (rawNode.excludedRoles.includes(effectiveRole) || rawNode.excludedRoles.includes(role))) {
      continue;
    }

    if (rawNode.allowedRoles && !rawNode.allowedRoles.includes(effectiveRole) && !rawNode.allowedRoles.includes(role)) {
      continue;
    }

    const superAdminPlatformAllowed = isSuperAdmin && SUPER_ADMIN_PLATFORM_PATHS.has(rawNode.path);

    // Permission check (supporting both UI tokens and backend ROLE_TO_STAFF_PERMISSIONS tokens)
    if (
      rawNode.permission &&
      !superAdminPlatformAllowed &&
      !hasPermissionOrBackendAlias(permissions, rawNode.permission)
    ) {
      continue;
    }

    if (
      rawNode.anyPermissions &&
      !superAdminPlatformAllowed &&
      !rawNode.anyPermissions.some((p) => hasPermissionOrBackendAlias(permissions, p))
    ) {
      continue;
    }

    // Keep strict boundary for SUPER_ADMIN: platform/workspace/help/settings/reports overview only
    if (
      isSuperAdmin &&
      !['dashboard', 'workspace', 'administration', 'help', 'settings'].includes(rawNode.group)
    ) {
      continue;
    }

    // Also include path only if shared/unscoped OR in legacyPaths OR is a new universal workspace/governance route
    const universalOrExtendedPaths = new Set([
      '/staff/dashboard',
      '/staff/role-dashboard',
      '/staff/principal/overview',
      '/staff/deputy/overview',
      '/staff/academic/dean',
      '/staff/profile',
      '/staff/duties',
      '/staff/tasks',
      '/staff/approvals',
      '/staff/calendar',
      '/staff/messages',
      '/staff/notifications',
      '/staff/activity',
      '/staff/reports',
      '/staff/help',
      '/staff/settings',
      '/staff/security',
      '/staff/admin/platform',
      '/staff/admin/navigation',
      '/staff/finance/accounting',
      '/staff/finance/cashier',
    ]);

    if (!universalOrExtendedPaths.has(rawNode.path) && !legacyPaths.has(rawNode.path) && !isSuperAdmin) {
      // If a role has explicit permissions for an operational route (e.g. ICT_TECH / IT_SUPPORT / etc.)
      // legacyPaths already includes every item from ROLE_STAFF_NAV[role] & SHARED_STAFF_NAV.
      continue;
    }

    const customizedGroup = adminConfig?.groupOverrides?.[rawNode.path] ?? rawNode.group;
    const customizedLabel = adminConfig?.labelOverrides?.[rawNode.path]?.trim() || rawNode.label;
    const customizedDescription =
      adminConfig?.descriptionOverrides?.[rawNode.path]?.trim() || rawNode.description;

    permittedNodes.push({
      ...rawNode,
      label: customizedLabel,
      description: customizedDescription,
      group: customizedGroup,
    });
  }

  const groups: ResolvedNavGroup[] = NAV_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    description: g.description,
    icon: g.icon,
    items: permittedNodes.filter((n) => n.group === g.id),
  })).filter((g) => g.items.length > 0);

  const configuredLanding =
    adminConfig?.defaultLandingByRole?.[effectiveRole] ??
    adminConfig?.defaultLandingByRole?.[role];

  const defaultLandingPath =
    configuredLanding && permittedNodes.some((n) => n.path === configuredLanding)
      ? configuredLanding
      : isSuperAdmin
      ? '/staff/admin/platform'
      : '/staff/dashboard';

  return {
    groups,
    items: permittedNodes,
    defaultLandingPath,
  };
}

export const DEFAULT_ROLE_DISPLAY_SUBTITLES: Partial<Record<InstitutionalRoleCode, string>> = {
  SUPER_ADMIN: 'Platform & Identity Governance',
  ADMIN: 'Institutional Administration',
  PRINCIPAL: 'Office of the Principal',
  DEPUTY_PRINCIPAL: 'Deputy Principal Oversight',
  ACADEMIC_DEAN: 'Academic Programmes & Standards',
  FINANCE_MANAGER: 'Financial Control & Treasury',
  ACCOUNTANT: 'General Ledger & Reconciliation',
  CASHIER: 'Student Payment Collection Desk',
  TRAINER: 'Practical Competency Instruction',
};
