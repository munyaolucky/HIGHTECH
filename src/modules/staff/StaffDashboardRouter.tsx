import type { ElementType, ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  Bed,
  Bell,
  BookMarked,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  Bus,
  Calendar,
  CalendarDays,
  CheckCircle,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  FolderCheck,
  Gauge,
  Globe,
  GraduationCap,
  HeartHandshake,
  Laptop,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Monitor,
  Package,
  PackageCheck,
  Settings,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Truck,
  UserPlus,
  Users,
  Vote,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  DEFAULT_WIDGET_ORDER,
  type DashboardWidgetId,
  type NavNode,
  type UserUiPreferences,
} from '../../config/navigationTree';
import {
  getStaffNavigation,
  hasStaffPermission,
  MODULE_PATH_TO_PORTAL_ROLE,
  STAFF_ACCOUNTS,
  type StaffRole,
  type StaffUserAccount,
} from '../../config/staff-navigation';
import type { PortalRole } from '../../types';
import RegistrationGeneratorPortal from '../../components/RegistrationGeneratorPortal';
import AdmissionsPortal from '../admissions/AdmissionsPortal';
import IntegrationCentrePage from './integrations/IntegrationCentrePage';
import AIGovernancePortal from '../ai-governance/AIGovernancePortal';
import AISupportCentrePortal from '../ai-support/AISupportCentrePortal';
import CampusServicesPortal from '../campus-services/CampusServicesPortal';
import ChatbotAdminPortal from '../chatbot/ChatbotAdminPortal';
import ElectionsCommunityPortal from '../community/ElectionsCommunityPortal';
import DocumentManagementPortal from '../documents/DocumentManagementPortal';
import EngagementHubPortal from '../engagement/EngagementHubPortal';
import ExaminationPortal from '../examination/ExaminationPortal';
import FinancePortal from '../finance/FinancePortal';
import HostelsServicesPortal from '../hostels/HostelsServicesPortal';
import HRStaffPortal from '../hr/HRStaffPortal';
import LecturerPortal from '../lecturer/LecturerPortal';
import LibraryPortal from '../library/LibraryPortal';
import QualityReportsPortal from '../quality/QualityReportsPortal';
import ManualPortalRegistration from '../registration/ManualPortalRegistration';
import RegistrationWorkspace from '../registration/RegistrationWorkspace';
import RegistrarPortal from '../registrar/RegistrarPortal';
import NotificationCenterPage from '../notifications/NotificationCenterPage';
import CommunicationDashboard from '../communications/CommunicationDashboard';
import CollegeConnectPortal from '../communications/CollegeConnectPortal';
import LearningCommunicationHub from '../learning-communication/LearningCommunicationHub';
import AccountSecurityPage from '../security/AccountSecurityPage';
import SignatureWorkspace from '../signatures/SignatureWorkspace';
import StudentManagementPage from '../sis/StudentManagementPage';
import PlatformBaselineWorkspace from '../catalogue/PlatformBaselineWorkspace';
import WebsiteCmsWorkspace from './website-cms/WebsiteCmsWorkspace';
import StaffEventsWorkspace, { type StaffEventsSection } from './events/StaffEventsWorkspace';
import HODAttendanceMonitor from './teaching/HODAttendanceMonitor';
import PrincipalAttendanceOversight from './teaching/PrincipalAttendanceOversight';
import AdminAttendancePolicyView from './teaching/AdminAttendancePolicyView';
import AdminCertificationWorkspace, { type AdminCertTab } from '../certification/AdminCertificationWorkspace';
import InvigilatorPortalWorkspace from '../examination/InvigilatorPortalWorkspace';
import QrManagementWorkspace from '../qr/QrManagementWorkspace';
import CollegeCalendarPage from '../calendar/pages/CollegeCalendarPage';
import TimetableDashboard from '../timetable/pages/TimetableDashboard';
import AcademicCalendarDashboard from '../academic-calendar/pages/AcademicCalendarDashboard';
import AcademicAnalyticsWorkspace from '../analytics/AcademicAnalyticsWorkspace';
import AcademicInterventionWorkspace from '../interventions/AcademicInterventionWorkspace';
import {
  DashboardEmpty,
  DashboardError,
  DashboardLoading,
} from './components/DashboardStates';
import StaffAdminDashboard from './components/StaffAdminDashboard';
import AdminDashboard from '../portal/AdminDashboard';
import ServerHealthBanner from './components/ServerHealthBanner';
import {
  StaffButton,
  StaffPageHeader,
  StaffPermissionNotice,
  StaffTaskList,
} from './components/StaffDashboardUI';
import {
  PortalHeroBanner,
  PortalMetricTile,
  PortalQuickTile,
  type PortalMetricTone,
} from '../../components/portal/PortalDashboardCards';
import campusHeroUrl from '../../assets/images/campus_hero_banner_1794587290452.jpg';
import { useStaffDashboard } from './hooks/useStaffDashboard';
import {
  StaffAccessDeniedView,
  StaffExecutiveApprovalsView,
  StaffOperationalModuleView,
} from './StaffOperationalViews';
import AccountRoleWorkspace from '../../components/portal/AccountRoleWorkspace';
import CollegeRoleDashboard from '../portal/CollegeRoleDashboard';
import StaffAdminNavigationPage from './StaffAdminNavigationPage';
import {
  PlatformGovernancePanel,
  StaffActivityView,
  StaffApprovalsView,
  StaffHelpCentreView,
  StaffReportsView,
} from './StaffPortalModules';
import WorkflowAutomationPage from '../workflows/WorkflowAutomationPage';
import {
  StaffMessagesPage,
  StaffProfilePage,
  StaffSettingsPage,
  StaffSupportPage,
  StaffTasksPage,
} from './StaffSharedPages';

const statIconMap: Record<string, ElementType> = {
  Users,
  Building2,
  ClipboardCheck,
  Monitor,
  GraduationCap,
  BriefcaseBusiness,
  BookOpen,
  Wallet,
  CreditCard,
  UserPlus,
  AlertTriangle,
  Award,
  ShieldCheck,
  FolderCheck,
  HeartHandshake,
  Vote,
  Bed,
  CheckCircle,
  Wrench,
  Laptop,
  Calendar,
  ShoppingCart,
  Truck,
  Package,
  PackageCheck,
  Megaphone,
  MessageSquare,
  CalendarDays,
  Bell,
  Clock,
  Bus,
  Gauge,
  Globe,
  BookMarked,
};

const ROLE_DASHBOARD_META: Record<
  StaffRole,
  { title: string; description: string; primaryActionLabel?: string; primaryActionPath?: string }
> = {
  ADMIN: {
    title: 'Administration Dashboard',
    description: 'Manage authorized college operations, user roles, campuses, and institutional services.',
    primaryActionLabel: 'Users & Role Access',
    primaryActionPath: '/staff/admin/users',
  },
  PRINCIPAL: {
    title: 'Principal Dashboard',
    description: 'Monitor institutional performance, accreditation readiness, and executive approvals.',
    primaryActionLabel: 'Executive Approvals',
    primaryActionPath: '/staff/principal/approvals',
  },
  REGISTRAR: {
    title: 'Registrar Dashboard',
    description: 'Manage student records, admissions verification, academic registration, and official transcripts.',
    primaryActionLabel: 'Open Registrar Desk',
    primaryActionPath: '/staff/module/registrar',
  },
  FINANCE_OFFICER: {
    title: 'Finance Dashboard',
    description: 'Manage student accounts, M-Pesa reconciliation, receipts, and maker-checker approvals.',
    primaryActionLabel: 'Open Finance Ledger',
    primaryActionPath: '/staff/module/finance',
  },
  HR: {
    title: 'Human Resources Dashboard',
    description: 'Manage authorized employee records, independent-review contracts, leave, and attendance.',
    primaryActionLabel: 'Open HR Registry',
    primaryActionPath: '/staff/module/hr',
  },
  LECTURER: {
    title: 'Lecturer Dashboard',
    description: 'Manage assigned teaching units, lesson plans, student attendance, and CAT assessments.',
    primaryActionLabel: 'Open Teaching Workspace',
    primaryActionPath: '/staff/module/lecturer',
  },
  LIBRARIAN: {
    title: 'Library Dashboard',
    description: 'Manage physical book circulation, barcodes, reservations, and digital repository resources.',
    primaryActionLabel: 'Open Library Desk',
    primaryActionPath: '/staff/module/library',
  },
  IT_SUPPORT: {
    title: 'IT Support Dashboard',
    description: 'Manage Help Centre tickets, ICT assets, AI governance quotas, and knowledge policies.',
    primaryActionLabel: 'Open Help Centre',
    primaryActionPath: '/staff/module/ai-support',
  },
  HOD: {
    title: 'Head of Department Dashboard',
    description: 'Oversee department teaching workloads, scheme compliance, and assessment moderation.',
    primaryActionLabel: 'Review Teaching Roster',
    primaryActionPath: '/staff/module/lecturer',
  },
  ADMISSIONS_OFFICER: {
    title: 'Admissions Officer Dashboard',
    description: 'Verify applicant checklists, extend admission offers, and convert accepted applicants.',
    primaryActionLabel: 'Open Admissions Pipeline',
    primaryActionPath: '/staff/module/admissions',
  },
  EXAMINATIONS_OFFICER: {
    title: 'Examinations Officer Dashboard',
    description: 'Coordinate CBT assessments, conflict-free venue seating, incidents, and results release.',
    primaryActionLabel: 'Open Examinations Engine',
    primaryActionPath: '/staff/module/examination',
  },
  QUALITY_ASSURANCE: {
    title: 'Quality Assurance Dashboard',
    description: 'Track TVETA compliance frameworks, audit cycles, corrective actions, and evidence review.',
    primaryActionLabel: 'Open Quality & Audits',
    primaryActionPath: '/staff/module/quality-reports',
  },
  STUDENT_AFFAIRS: {
    title: 'Student Affairs Dashboard',
    description: 'Manage student welfare counselling cases, SRC elections, clubs, and career services.',
    primaryActionLabel: 'Open Welfare & Support',
    primaryActionPath: '/staff/module/hostels',
  },
  HOSTEL_OFFICER: {
    title: 'Hostel Officer Dashboard',
    description: 'Manage residences, bed allocations, resident check-in/out, visitors, and charge drafts.',
    primaryActionLabel: 'Open Hostels Desk',
    primaryActionPath: '/staff/module/hostels',
  },
  ICT_TECHNICIAN: {
    title: 'ICT & Lab Technician Dashboard',
    description: 'Monitor laboratory workstation readiness, hardware faults, and support escalations.',
    primaryActionLabel: 'Log Lab Inspection',
    primaryActionPath: '/staff/tech/labs',
  },
  PROCUREMENT_OFFICER: {
    title: 'Procurement Officer Dashboard',
    description: 'Manage purchase requisitions, local purchase orders (LPO), and prequalified vendors.',
    primaryActionLabel: 'Open Requisitions & LPOs',
    primaryActionPath: '/staff/procurement/orders',
  },
  STORES_OFFICER: {
    title: 'Stores Officer Dashboard',
    description: 'Record goods received notes (GRN), stock balances, and departmental consumables issues.',
    primaryActionLabel: 'Open Stock & GRNs',
    primaryActionPath: '/staff/stores/inventory',
  },
  COMMUNICATIONS_OFFICER: {
    title: 'Communications Dashboard',
    description: 'Publish college-wide bulletins, event updates, and stakeholder notifications.',
    primaryActionLabel: 'Open Notices & Broadcasts',
    primaryActionPath: '/staff/module/engagement',
  },
  RECEPTIONIST: {
    title: 'Front Office & Reception Dashboard',
    description: 'Log campus visitors, capture walk-in enquiries, and manage office appointments.',
    primaryActionLabel: 'Open Visitor Register',
    primaryActionPath: '/staff/reception/visitors',
  },
  SECURITY_OFFICER: {
    title: 'Campus Security Dashboard',
    description: 'Monitor gate access logs, hostel visitor verification, night escorts, and incident reports.',
    primaryActionLabel: 'Open Gate & Incident Log',
    primaryActionPath: '/staff/security/incidents',
  },
  TRANSPORT_OFFICER: {
    title: 'Transport & Fleet Dashboard',
    description: 'Coordinate inter-campus shuttles, vehicle trip logs, and fleet maintenance tracking.',
    primaryActionLabel: 'Open Fleet & Trips',
    primaryActionPath: '/staff/transport/fleet',
  },
};

const EXTENDED_ROLE_DASHBOARD_META: Record<
  string,
  { title: string; description: string; primaryActionLabel?: string; primaryActionPath?: string }
> = {
  SUPER_ADMIN: {
    title: 'Super Administrator Dashboard',
    description: 'Govern platform security, system flags, menu structure, and audit compliance across campuses.',
    primaryActionLabel: 'Platform Governance',
    primaryActionPath: '/staff/admin/platform',
  },
  DEPUTY_PRINCIPAL: {
    title: 'Deputy Principal Dashboard',
    description: 'Oversee academic delivery, lesson attendance compliance, and executive approvals.',
    primaryActionLabel: 'Deputy Principal Desk',
    primaryActionPath: '/staff/deputy/overview',
  },
  ACADEMIC_DEAN: {
    title: 'Academic Dean Dashboard',
    description: 'Coordinate academic programmes, examination analytics, and curriculum standards.',
    primaryActionLabel: 'Academic Dean Desk',
    primaryActionPath: '/staff/academic/dean',
  },
  FINANCE_MANAGER: {
    title: 'Finance Manager Dashboard',
    description: 'Oversee institutional budgets, fee ledgers, M-Pesa reconciliation, and refund approvals.',
    primaryActionLabel: 'Open Finance Ledger',
    primaryActionPath: '/staff/module/finance',
  },
  ACCOUNTANT: {
    title: 'Accountant Dashboard',
    description: 'Maintain general ledger journals, bank reconciliations, and financial statements.',
    primaryActionLabel: 'Open Accounting & Journals',
    primaryActionPath: '/staff/finance/accounting',
  },
  CASHIER: {
    title: 'Cashier Collection Desk',
    description: 'Record student payments, issue verified receipts, and reconcile daily collection shifts.',
    primaryActionLabel: 'Open Cashier Desk',
    primaryActionPath: '/staff/finance/cashier',
  },
  TRAINER: {
    title: 'Practical Trainer Dashboard',
    description: 'Deliver practical lessons, track workshop attendance, and assess competency rubrics.',
    primaryActionLabel: 'Open Teaching Workspace',
    primaryActionPath: '/staff/module/lecturer',
  },
};

const SUPER_ADMIN_BLOCKED_PORTALS = new Set<PortalRole>([
  'registrar',
  'admissions',
  'generator',
  'finance',
  'hr',
  'lecturer',
  'library',
  'examination',
  'hostels',
  'community',
  'engagement',
]);

export default function StaffDashboardRouter({
  role,
  actualRole,
  user,
  activePath,
  activeCampus,
  preferences,
  badgesByPath = {},
  permittedItems,
  onUpdatePreferences,
  onNavigationConfigChanged,
  onNavigate,
  onSwitchPortal,
  onOpenActivationPage,
  onOpenPublicPreview,
  onRequestLogout,
}: {
  role: StaffRole | 'UNCONFIGURED';
  actualRole?: string;
  user: StaffUserAccount | null;
  activePath: string;
  activeCampus: string;
  preferences?: UserUiPreferences;
  badgesByPath?: Record<string, number>;
  permittedItems?: NavNode[];
  onUpdatePreferences?: (patch: Partial<UserUiPreferences>) => Promise<void>;
  onNavigationConfigChanged?: () => void;
  onNavigate: (path: string) => void;
  onSwitchPortal?: (role: PortalRole) => void;
  onOpenActivationPage?: (token?: string) => void;
  onOpenPublicPreview?: (publicPath: string) => void;
  onRequestLogout?: () => void;
}) {
  const { data: dashboardData, loading, error, refetch } = useStaffDashboard(role);

  const effectiveRole = (actualRole || (user?.role ?? role)).toUpperCase();
  const isSuperAdmin = effectiveRole === 'SUPER_ADMIN';
  const isCashier = effectiveRole === 'CASHIER';

  const handleInternalPortalSwitch = (targetPortal: PortalRole) => {
    const matchingEntry = Object.entries(MODULE_PATH_TO_PORTAL_ROLE).find(
      ([, meta]) => meta.portal === targetPortal
    );
    if (matchingEntry) {
      onNavigate(matchingEntry[0]);
      return;
    }
    onSwitchPortal?.(targetPortal);
  };

  const handleCollegeDashboardNavigate = (targetPath: string) => {
    if (targetPath === '/portal/security') {
      onNavigate('/staff/security');
      return;
    }
    if (targetPath.startsWith('/staff/')) {
      onNavigate(targetPath);
      return;
    }
    if (targetPath.startsWith('/portal/')) {
      const seg = targetPath.slice('/portal/'.length).split('/')[0] as PortalRole;
      handleInternalPortalSwitch(seg);
      return;
    }
    onNavigate(targetPath);
  };

  if (activePath === '/staff/role-dashboard' || activePath === '/staff/portal-overview') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StaffButton variant="secondary" onClick={() => onNavigate('/staff/dashboard')}>
            Back to Role Dashboard
          </StaffButton>
          <StaffButton variant="secondary" onClick={() => onNavigate('/staff/duties')}>
            <span>Duties &amp; Permissions Matrix</span>
            <ArrowRight size={14} />
          </StaffButton>
        </div>
        <CollegeRoleDashboard
          onNavigate={handleCollegeDashboardNavigate}
          onLogout={onRequestLogout}
        />
      </div>
    );
  }

  // Handle unconfigured or missing role safely
  if (role === 'UNCONFIGURED' || !user || !STAFF_ACCOUNTS[role]) {
    return (
      <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 p-6 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-amber-900 dark:text-amber-300">
            Dashboard not configured
          </h1>
          <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">
            Your account role does not yet have a dedicated dashboard or active permission scope.
            Contact the system administrator or open the live role capability overview.
          </p>
        </div>
        <div>
          <StaffButton variant="secondary" onClick={() => onNavigate('/staff/role-dashboard')}>
            <span>Open Role Capability Overview</span>
            <ArrowRight size={14} />
          </StaffButton>
        </div>
      </div>
    );
  }

  // Shared staff pages
  if (activePath === '/staff/profile') return <StaffProfilePage user={user} />;
  if (activePath === '/staff/duties') {
    return (
      <div className="space-y-6">
        <StaffPageHeader
          title="My Duties, Events, Properties & Permissions"
          description={`Complete operational duties, live event feeds, account properties, and categorized RBAC grants for ${user.roleTitle}.`}
          breadcrumb="My Duties & Permissions"
          actions={
            <StaffButton variant="secondary" onClick={() => onNavigate('/staff/dashboard')}>
              Back to Role Dashboard
            </StaffButton>
          }
        />
        <AccountRoleWorkspace
          roleOverride={user.role}
          onNavigatePath={onNavigate}
          onSwitchPortal={handleInternalPortalSwitch}
        />
      </div>
    );
  }
  if (activePath === '/staff/tasks' || activePath === '/staff/tasks/performance') {
    return <StaffTasksPage user={user} initialShowPerformance={true} />;
  }
  if (activePath === '/staff/workflows') {
    return <WorkflowAutomationPage user={user} onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/calendar') {
    return <CollegeCalendarPage />;
  }
  if (activePath === '/staff/timetable') {
    return <TimetableDashboard />;
  }
  if (activePath === '/staff/academic-calendar') {
    return <AcademicCalendarDashboard />;
  }
  if (activePath === '/staff/approvals') {
    return (
      <StaffApprovalsView
        onNavigate={onNavigate}
        onBack={() => onNavigate('/staff/dashboard')}
      />
    );
  }
  if (activePath === '/staff/activity') {
    return (
      <StaffActivityView
        user={user}
        onBack={() => onNavigate('/staff/dashboard')}
      />
    );
  }
  if (activePath === '/staff/reports') {
    return (
      <StaffReportsView
        user={user}
        permittedItems={permittedItems ?? []}
        onNavigate={onNavigate}
        onBack={() => onNavigate('/staff/dashboard')}
      />
    );
  }
  if (activePath === '/staff/help') {
    return (
      <StaffHelpCentreView
        user={user}
        onNavigate={onNavigate}
        onBack={() => onNavigate('/staff/dashboard')}
      />
    );
  }
  if (activePath === '/staff/messages') return <CollegeConnectPortal displayName={user.fullName} />;
  if (activePath === '/staff/learning-communication') {
    return <LearningCommunicationHub initialTab="discussions" />;
  }
  if (activePath === '/staff/notifications') {
    return <NotificationCenterPage onNavigatePath={onNavigate} />;
  }
  if (activePath === '/staff/security') {
    return <AccountSecurityPage />;
  }
  if (activePath === '/staff/platform/integrations') {
    if (!hasStaffPermission(user.permissions, 'platform.integrations.manage')) {
      return (
        <StaffAccessDeniedView
          message="Integration Centre requires platform.integrations.manage permission (Admin role)."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <IntegrationCentrePage />;
  }
  if (activePath === '/staff/communications') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'comms.broadcast.manage')) {
      return (
        <StaffAccessDeniedView
          message="Institutional broadcasts require Communications, Registrar, Student Affairs, IT Support, Principal, or Admin role."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <CommunicationDashboard user={user} />;
  }
  if (
    activePath === '/staff/website' ||
    activePath === '/staff/website/media' ||
    activePath === '/staff/website/pages' ||
    activePath === '/staff/website/library' ||
    activePath === '/staff/website/homepage' ||
    activePath === '/staff/website/staff' ||
    activePath === '/staff/website/departments' ||
    activePath === '/staff/website/programmes' ||
    activePath === '/staff/website/publishing' ||
    activePath === '/staff/website/approvals' ||
    activePath === '/staff/website/newsletter' ||
    activePath === '/staff/website/analytics' ||
    activePath === '/staff/website/audit'
  ) {
    if (!hasStaffPermission(user.permissions, 'website.content.view')) {
      return (
        <StaffAccessDeniedView
          message="Website Staff & Department Content Management requires Admin, Principal, Registrar, HR, HOD, or Communications privileges."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    const cmsTab =
      activePath === '/staff/website/media'
        ? 'media'
        : activePath === '/staff/website/pages'
        ? 'pages'
        : activePath === '/staff/website/library'
        ? 'library'
        : activePath === '/staff/website/homepage'
        ? 'homepage'
        : activePath === '/staff/website/staff'
        ? 'staff'
        : activePath === '/staff/website/departments'
        ? 'departments'
        : activePath === '/staff/website/programmes'
        ? 'programmes'
        : activePath === '/staff/website/publishing'
        ? 'publishing'
        : activePath === '/staff/website/approvals'
        ? 'approvals'
        : activePath === '/staff/website/newsletter'
        ? 'newsletter'
        : activePath === '/staff/website/analytics'
        ? 'analytics'
        : activePath === '/staff/website/audit'
        ? 'audit'
        : 'overview';
    return (
      <WebsiteCmsWorkspace
        user={user}
        initialTab={cmsTab}
        onNavigate={onNavigate}
        onOpenPublicPreview={onOpenPublicPreview}
      />
    );
  }
  if (activePath === '/staff/events' || activePath.startsWith('/staff/events/')) {
    if (!hasStaffPermission(user.permissions, 'event.view')) {
      return (
        <StaffAccessDeniedView
          message="College Events Management & Check-In requires event.view authorization."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    const subSegment = activePath.replace(/^\/staff\/events\/?/, '').split('/')[0] || 'overview';
    const sectionMap: Record<string, StaffEventsSection> = {
      overview: 'overview',
      coordinator: 'coordinator',
      approvals: 'approvals',
      'pending-approval': 'approvals',
      calendar: 'calendar',
      all: 'events',
      events: 'events',
      create: 'create',
      programme: 'programme',
      speakers: 'programme',
      registrations: 'registrations',
      checkin: 'checkin',
      'check-in': 'checkin',
      venues: 'venues',
      payments: 'payments',
      invitations: 'invitations',
      communications: 'communications',
      certificates: 'certificates',
      feedback: 'feedback',
      media: 'media',
      reports: 'reports',
      settings: 'settings',
      logs: 'logs',
      audit: 'logs',
    };
    const initialSection: StaffEventsSection = sectionMap[subSegment] || 'overview';
    return (
      <StaffEventsWorkspace
        user={user}
        initialSection={initialSection}
        onBack={() => onNavigate('/staff/dashboard')}
        onOpenPublicPreview={onOpenPublicPreview}
      />
    );
  }
  if (activePath === '/staff/sis') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'sis.students.read')) {
      return (
        <StaffAccessDeniedView
          message="Your role does not have authorization to view Student Information System master records."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <StudentManagementPage user={user} />;
  }
  if (activePath === '/staff/signatures') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'staff.documents.read')) {
      return (
        <StaffAccessDeniedView
          message="Your account lacks permission to access Digital Signatures."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <SignatureWorkspace user={user} />;
  }
  if (activePath === '/staff/documents') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'staff.documents.read')) {
      return (
        <StaffAccessDeniedView
          message="Your account lacks permission to access College Documents."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <DocumentManagementPortal user={user} />;
  }
  if (activePath === '/staff/admin/document-config') {
    if (
      isSuperAdmin ||
      (!hasStaffPermission(user.permissions, 'teaching.policy.configure') &&
        !hasStaffPermission(user.permissions, 'qa.frameworks.manage'))
    ) {
      return (
        <StaffAccessDeniedView
          message="Document System Configuration requires Administrator, Principal, or Quality Assurance privileges."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <DocumentManagementPortal user={user} initialTab="config" />;
  }
  if (activePath === '/staff/registration') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'staff.registration.view')) {
      return (
        <StaffAccessDeniedView
          message="Your role does not have permission to access Central User Registration & Onboarding."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <RegistrationWorkspace user={user} onOpenActivationPage={onOpenActivationPage} />;
  }
  if (activePath === '/staff/admin/users/manual-registration') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'staff.registration.view')) {
      return (
        <StaffAccessDeniedView
          message="Manual Portal User Registration requires authorized registration permissions."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return (
      <ManualPortalRegistration
        userRole={user.role}
        onNavigateToApprovals={() => onNavigate('/staff/registration')}
        onCancel={() => onNavigate('/staff/dashboard')}
      />
    );
  }
  if (activePath === '/staff/support') {
    if (!hasStaffPermission(user.permissions, 'staff.support.access')) {
      return (
        <StaffAccessDeniedView
          message="Your account lacks permission to access the Staff Support Centre."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <StaffSupportPage user={user} />;
  }
  if (activePath === '/staff/settings') {
    return (
      <StaffSettingsPage
        user={user}
        preferences={preferences}
        permittedItems={permittedItems}
        onSavePreferences={onUpdatePreferences}
      />
    );
  }

  // Navigation customization administration (/staff/admin/navigation)
  if (activePath === '/staff/admin/navigation') {
    const canManageNav =
      isSuperAdmin ||
      user.role === 'ADMIN' ||
      hasStaffPermission(user.permissions, 'admin.users.manage') ||
      hasStaffPermission(user.permissions, 'platform.config.manage');
    if (!canManageNav) {
      return (
        <StaffAccessDeniedView
          message="Menu & navigation customization requires Administrator or Super Administrator privileges."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return (
      <StaffAdminNavigationPage
        user={user}
        onSaved={onNavigationConfigChanged}
        onBack={() => onNavigate('/staff/dashboard')}
      />
    );
  }

  // Role-specific Governance & Operational views
  if (
    activePath === '/staff/admin/users' ||
    activePath === '/staff/admin/campuses' ||
    activePath === '/staff/admin/approvals' ||
    activePath === '/staff/admin/audit'
  ) {
    if (
      (activePath === '/staff/admin/approvals' && isSuperAdmin) ||
      (!hasStaffPermission(user.permissions, 'admin.users.manage') &&
        !hasStaffPermission(user.permissions, 'admin.campuses.read') &&
        !hasStaffPermission(user.permissions, 'admin.audit.read'))
    ) {
      return (
        <StaffAccessDeniedView
          message="Administration governance views require explicit authorized ADMIN privileges."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    const adminTab =
      activePath === '/staff/admin/campuses'
        ? 'campuses'
        : activePath === '/staff/admin/approvals'
        ? 'approvals'
        : activePath === '/staff/admin/audit'
        ? 'audit'
        : 'users';
    return <StaffAdminDashboard user={user} initialTab={adminTab} onChanged={refetch} />;
  }
  if (
    activePath === '/staff/admin/candidates' ||
    activePath === '/staff/admin/classes' ||
    activePath === '/staff/admin/modules' ||
    activePath === '/staff/admin/credits' ||
    activePath === '/staff/admin/progression' ||
    activePath === '/staff/admin/question-bank' ||
    activePath === '/staff/admin/results-certificates' ||
    activePath === '/staff/admin/awarding-bodies' ||
    activePath === '/staff/admin/skills-studio'
  ) {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'admin.certification.manage')) {
      return (
        <StaffAccessDeniedView
          message="Certification, Credit Ledger, and Question Bank management requires authorized Administration or Examinations privileges."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    const certTabMap: Record<string, AdminCertTab> = {
      '/staff/admin/candidates': 'candidates',
      '/staff/admin/classes': 'academic',
      '/staff/admin/modules': 'academic',
      '/staff/admin/credits': 'credits',
      '/staff/admin/progression': 'progression',
      '/staff/admin/question-bank': 'question-bank',
      '/staff/admin/results-certificates': 'results-certificates',
      '/staff/admin/awarding-bodies': 'awarding-bodies',
      '/staff/admin/skills-studio': 'skills-studio',
    };
    return (
      <AdminCertificationWorkspace
        initialTab={certTabMap[activePath] || 'overview'}
        userRole={user.role}
        userName={user.fullName}
        onBack={() => onNavigate('/staff/dashboard')}
      />
    );
  }
  if (activePath === '/staff/analytics') {
    if (!hasStaffPermission(user.permissions, 'analytics.exams.view')) {
      return (
        <StaffAccessDeniedView
          message="Official Examination Analytics requires authorized academic, examinations, or quality assurance permissions."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <AcademicAnalyticsWorkspace onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/interventions') {
    if (
      !hasStaffPermission(user.permissions, 'interventions.plan.manage') &&
      !hasStaffPermission(user.permissions, 'interventions.referral.create') &&
      !hasStaffPermission(user.permissions, 'interventions.referral.review')
    ) {
      return (
        <StaffAccessDeniedView
          message="Academic Interventions require Lecturer, HOD, Registrar, Principal, or Administrator authorization."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <AcademicInterventionWorkspace onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/invigilator') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'exams.invigilate.sessions')) {
      return (
        <StaffAccessDeniedView
          message="Invigilator Examination Operations require explicit exams.invigilate.sessions permission."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <InvigilatorPortalWorkspace onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/qr-codes') {
    return <QrManagementWorkspace user={user} onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/admin/baseline') {
    if (!hasStaffPermission(user.permissions, 'platform.baseline.read')) {
      return (
        <StaffAccessDeniedView
          message="Access to the 84-Module Central Feature Register and Sprint 1 Baseline requires Administrator, Principal, Registrar, Quality Assurance, or IT Support privileges."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return (
      <div className="space-y-6">
        <StaffPageHeader
          title="Central Feature Register & Sprint 1 Baseline"
          description="Reconciled 12 Systems (A–L), 84 functional modules, 44 PostgreSQL domains, and institutional academic structure governance."
          breadcrumb="Governance / Feature Register"
          actions={
            <StaffButton variant="secondary" onClick={() => onNavigate('/staff/dashboard')}>
              Back to Role Dashboard
            </StaffButton>
          }
        />
        <PlatformBaselineWorkspace />
      </div>
    );
  }
  if (activePath === '/staff/principal/approvals') {
    return (
      <StaffExecutiveApprovalsView user={user} onBack={() => onNavigate('/staff/dashboard')} />
    );
  }
  if (activePath === '/staff/principal/overview' || activePath === '/staff/principal/performance') {
    if (
      effectiveRole !== 'PRINCIPAL' &&
      effectiveRole !== 'DEPUTY_PRINCIPAL' &&
      !hasStaffPermission(user.permissions, 'principal.performance.read')
    ) {
      return (
        <StaffAccessDeniedView
          message="Institutional performance overview requires principal.performance.read permission."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <QualityReportsPortal />;
  }
  if (activePath === '/staff/deputy/overview') {
    if (
      effectiveRole !== 'DEPUTY_PRINCIPAL' &&
      effectiveRole !== 'PRINCIPAL' &&
      !hasStaffPermission(user.permissions, 'principal.performance.read')
    ) {
      return (
        <StaffAccessDeniedView
          message="Deputy Principal Desk requires Deputy Principal or Principal authorization."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <PrincipalAttendanceOversight user={user} onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/academic/dean') {
    if (
      effectiveRole !== 'ACADEMIC_DEAN' &&
      effectiveRole !== 'REGISTRAR' &&
      effectiveRole !== 'PRINCIPAL' &&
      !hasStaffPermission(user.permissions, 'registrar.records.manage') &&
      !hasStaffPermission(user.permissions, 'analytics.exams.view')
    ) {
      return (
        <StaffAccessDeniedView
          message="Academic Dean Overview requires Academic Dean, Registrar, or Principal authorization."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <AcademicAnalyticsWorkspace onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/hr/operations' || activePath === '/staff/hr/attendance') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'hr.staff.read')) {
      return (
        <StaffAccessDeniedView
          message="HR operations require hr.staff.read permission."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <HRStaffPortal />;
  }
  if (activePath === '/staff/hod/overview') {
    if (!hasStaffPermission(user.permissions, 'hod.department.read')) {
      return (
        <StaffAccessDeniedView
          message="Department overview requires hod.department.read permission."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <ExaminationPortal />;
  }
  if (activePath === '/staff/hod/attendance') {
    if (!hasStaffPermission(user.permissions, 'teaching.reports.view')) {
      return (
        <StaffAccessDeniedView
          message="Department Teaching & Attendance Monitor requires HOD or authorized teaching.reports.view permission."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <HODAttendanceMonitor user={user} onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/principal/attendance') {
    if (!hasStaffPermission(user.permissions, 'teaching.reports.view')) {
      return (
        <StaffAccessDeniedView
          message="Institutional Teaching & Attendance Oversight requires Principal or Registrar reporting permission."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <PrincipalAttendanceOversight user={user} onBack={() => onNavigate('/staff/dashboard')} />;
  }
  if (activePath === '/staff/admin/attendance-policy') {
    if (isSuperAdmin || !hasStaffPermission(user.permissions, 'teaching.policy.configure')) {
      return (
        <StaffAccessDeniedView
          message="Attendance & Escalation Policy governance requires teaching.policy.configure permission."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <AdminAttendancePolicyView user={user} onBack={() => onNavigate('/staff/dashboard')} />;
  }

  if (activePath === '/staff/admin/platform') {
    if (
      !isSuperAdmin &&
      !hasStaffPermission(user.permissions, 'platform.baseline.read') &&
      !hasStaffPermission(user.permissions, 'admin.users.manage') &&
      !hasStaffPermission(user.permissions, 'platform.config.read')
    ) {
      return (
        <StaffAccessDeniedView
          message="Platform configuration governance requires Super Administrator or Administrator privileges."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    const canEditPlatform =
      isSuperAdmin ||
      user.role === 'ADMIN' ||
      hasStaffPermission(user.permissions, 'admin.users.manage') ||
      hasStaffPermission(user.permissions, 'platform.config.manage');
    return (
      <div className="space-y-6">
        <StaffPageHeader
          title="Platform Configuration & System Baseline"
          description="Identity security, maintenance controls, retention policies, feature flags, and module baseline."
          breadcrumb="Platform Governance"
          actions={
            <div className="flex flex-wrap gap-2">
              <StaffButton variant="secondary" onClick={() => onNavigate('/staff/admin/navigation')}>
                Menu Customization
              </StaffButton>
              <StaffButton variant="secondary" onClick={() => onNavigate('/staff/dashboard')}>
                Back to Role Dashboard
              </StaffButton>
            </div>
          }
        />
        <PlatformGovernancePanel
          canEdit={canEditPlatform}
          onSaved={onNavigationConfigChanged}
        />
        <PlatformBaselineWorkspace />
      </div>
    );
  }
  if (activePath === '/staff/finance/accounting' || activePath === '/staff/finance/cashier') {
    if (
      isSuperAdmin ||
      (activePath === '/staff/finance/accounting' && isCashier) ||
      (!hasStaffPermission(user.permissions, 'finance.accounts.read') &&
        !hasStaffPermission(user.permissions, 'finance.view') &&
        !hasStaffPermission(user.permissions, 'finance.manage'))
    ) {
      return (
        <StaffAccessDeniedView
          message="Finance, cashier, and ledger workspaces require authorized role-scoped Finance permissions."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <FinancePortal onSwitchPortal={handleInternalPortalSwitch} />;
  }
  if (activePath === '/staff/it/dashboard' || activePath === '/staff/it/tickets') {
    if (
      !hasStaffPermission(user.permissions, 'it.tickets.manage') &&
      !hasStaffPermission(user.permissions, 'it.support.manage') &&
      !hasStaffPermission(user.permissions, 'staff.support.access')
    ) {
      return (
        <StaffAccessDeniedView
          message="ICT Help Centre and ticket operations require IT Support or ICT Technician authorization."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <AISupportCentrePortal />;
  }
  if (activePath === '/staff/student-affairs') {
    if (
      !hasStaffPermission(user.permissions, 'welfare.cases.manage') &&
      !hasStaffPermission(user.permissions, 'community.elections.manage') &&
      !hasStaffPermission(user.permissions, 'students.view')
    ) {
      return (
        <StaffAccessDeniedView
          message="Student Affairs workspace requires Student Affairs, Registrar, Principal, or Admin authorization."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <ElectionsCommunityPortal />;
  }
  if (activePath === '/staff/module/quality') {
    if (
      !hasStaffPermission(user.permissions, 'qa.audits.manage') &&
      !hasStaffPermission(user.permissions, 'principal.reports.read') &&
      !hasStaffPermission(user.permissions, 'reports.view')
    ) {
      return (
        <StaffAccessDeniedView
          message="Quality Assurance workspace requires Quality Assurance, Principal, or Admin authorization."
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }
    return <QualityReportsPortal />;
  }

  // Generic operational logs (Procurement, Stores, Fleet, Security, Reception, Lab Tech, IT Assets)
  const operationalAliasMap: Record<string, string> = {
    '/staff/procurement': '/staff/procurement/orders',
    '/staff/stores': '/staff/stores/inventory',
    '/staff/front-office': '/staff/reception/visitors',
    '/staff/transport': '/staff/transport/fleet',
  };
  const resolvedOperationalPath = operationalAliasMap[activePath] ?? activePath;
  if (
    resolvedOperationalPath.startsWith('/staff/it/') ||
    resolvedOperationalPath.startsWith('/staff/tech/') ||
    resolvedOperationalPath.startsWith('/staff/procurement/') ||
    resolvedOperationalPath.startsWith('/staff/stores/') ||
    resolvedOperationalPath.startsWith('/staff/reception/') ||
    resolvedOperationalPath.startsWith('/staff/security/') ||
    resolvedOperationalPath.startsWith('/staff/transport/')
  ) {
    return (
      <StaffOperationalModuleView
        path={resolvedOperationalPath}
        user={user}
        activeCampus={activeCampus}
        onBack={() => onNavigate('/staff/dashboard')}
      />
    );
  }

  // Embedded ERP Domain Modules (permission-checked against role's authorized nav!)
  const moduleMeta = MODULE_PATH_TO_PORTAL_ROLE[activePath];
  if (moduleMeta) {
    const { roleItems } = getStaffNavigation(user.role, user.permissions);
    const navMatch = roleItems.find((item) => item.path === activePath);
    const blockedForExtendedRole =
      (isSuperAdmin && SUPER_ADMIN_BLOCKED_PORTALS.has(moduleMeta.portal)) ||
      (isCashier && moduleMeta.portal === 'finance');

    if (
      blockedForExtendedRole ||
      !navMatch ||
      !hasStaffPermission(user.permissions, navMatch.permission)
    ) {
      return (
        <StaffAccessDeniedView
          message={`Access denied: ${user.roleTitle} does not have authorization to open ${moduleMeta.title}.`}
          onBack={() => onNavigate('/staff/dashboard')}
        />
      );
    }

    const renderModule = () => {
      switch (moduleMeta.portal) {
        case 'registrar':
          return <RegistrarPortal onSwitchPortal={handleInternalPortalSwitch} />;
        case 'admissions':
          return <AdmissionsPortal onSwitchPortal={handleInternalPortalSwitch} />;
        case 'generator':
          return <RegistrationGeneratorPortal />;
        case 'finance':
          return <FinancePortal onSwitchPortal={handleInternalPortalSwitch} />;
        case 'hr':
          return <HRStaffPortal />;
        case 'lecturer':
          return <LecturerPortal />;
        case 'library':
          return <LibraryPortal onSwitchPortal={handleInternalPortalSwitch} />;
        case 'examination':
          return <ExaminationPortal />;
        case 'hostels':
          return <HostelsServicesPortal />;
        case 'quality-reports':
          return <QualityReportsPortal />;
        case 'ai-support':
          return <AISupportCentrePortal />;
        case 'ai-governance':
          return <AIGovernancePortal />;
        case 'chatbot-admin':
          return <ChatbotAdminPortal />;
        case 'campus-services':
          return <CampusServicesPortal />;
        case 'community':
          return <ElectionsCommunityPortal />;
        case 'engagement':
          return <EngagementHubPortal />;
        default:
          return null;
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-[#102D50] dark:text-white">{moduleMeta.title}</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Scoped to {user.roleTitle}</span>
          </div>
          <StaffButton variant="secondary" onClick={() => onNavigate('/staff/dashboard')}>
            Back to Role Dashboard
          </StaffButton>
        </div>
        {renderModule()}
      </div>
    );
  }

  // Default: Authenticated Role-aware Dashboard (/staff/dashboard)
  // Render the dedicated aggregated AdminDashboard strictly for ADMIN (not SUPER_ADMIN or other staff roles).
  if (
    user.role === 'ADMIN' &&
    !isSuperAdmin &&
    hasStaffPermission(user.permissions, 'staff.dashboard.view') &&
    hasStaffPermission(user.permissions, 'users.view')
  ) {
    return (
      <div className="space-y-5">
        <ServerHealthBanner />
        <AdminDashboard displayName={user.fullName} onNavigate={onNavigate} />
        <StaffPermissionNotice
          roleTitle={user.roleTitle}
          dataScopeSummary={user.dataScopeSummary}
          restrictedFrom={user.restrictedFrom}
        />
      </div>
    );
  }

  const config = EXTENDED_ROLE_DASHBOARD_META[effectiveRole] ?? ROLE_DASHBOARD_META[user.role];

  if (loading && !dashboardData) return <DashboardLoading />;
  if (error) return <DashboardError message={error} onRetry={refetch} />;
  if (!dashboardData) {
    return (
      <DashboardEmpty
        title="No dashboard summary available"
        description="Your account does not currently have summary data returned from the server."
      />
    );
  }

  const statIconKeyMap: Record<string, ElementType> = {
    staff_accounts: Users,
    student_accounts: GraduationCap,
    campuses: Building2,
    workflows: ClipboardCheck,
    departments: Building2,
    staff_headcount: Users,
    pending_approvals: ClipboardCheck,
    issued_docs: Award,
    registered_students: Users,
    open_tasks: ClipboardCheck,
    fee_statements: Wallet,
    reconciled_batches: CreditCard,
    active_staff: Users,
    pending_invites: UserPlus,
    hr_contracts: BriefcaseBusiness,
    assigned_units: GraduationCap,
    authored_docs: BookOpen,
    campus_scope: Building2,
    dept_staff: Users,
    dept_approvals: ClipboardCheck,
    my_documents: BookOpen,
    dept_documents: FolderCheck,
  };

  const formattedActivities = dashboardData.activities.map((a) => ({
    id: a.id,
    title: `${a.action.replaceAll('_', ' ')} · ${a.description}`,
    time: a.createdAt.slice(0, 16).replace('T', ' '),
    type: a.action.includes('REJECT') || a.action.includes('DELETE')
      ? ('alert' as const)
      : a.action.includes('APPROV') || a.action.includes('ISSUE') || a.action.includes('CREATE')
      ? ('success' as const)
      : ('pending' as const),
  }));

  const { roleItems } = getStaffNavigation(user.role, user.permissions);
  const authorizedItems =
    permittedItems && permittedItems.length > 0
      ? permittedItems.filter((item) => item.path !== '/staff/dashboard')
      : roleItems
          .filter((item) => item.path !== '/staff/dashboard')
          .map((item) => ({
            id: item.path,
            label: item.label,
            path: item.path,
            icon: item.icon,
            group: 'dashboard' as const,
            description: item.label,
            keywords: [],
          }));
  const quickActionItems = authorizedItems.slice(0, 8);
  const favoriteNodes = (preferences?.favorites ?? [])
    .map((favPath) => authorizedItems.find((n) => n.path === favPath))
    .filter((n): n is NavNode => Boolean(n));

  const quickIconMap: Record<string, ElementType> = {
    LayoutDashboard,
    Gauge,
    ShieldCheck,
    ClipboardCheck,
    Users,
    GraduationCap,
    Building2,
    Wallet,
    CreditCard,
    FileText,
    BarChart3,
    ChartNoAxesCombined: BarChart3,
    Calendar,
    CalendarDays,
    Megaphone,
    MessageSquare,
    Bell,
    Settings,
    SlidersHorizontal,
    BookOpen,
    BookMarked,
    Award,
    BriefcaseBusiness,
    FolderCheck,
    Globe,
    Laptop,
    Monitor,
    Package,
    PackageCheck,
    ShoppingCart,
    Truck,
    UserPlus,
    Vote,
    Wrench,
    Bed,
    Bus,
    HeartHandshake,
    Clock,
    AlertTriangle,
    CheckCircle,
  };
  const metricTones: PortalMetricTone[] = ['blue', 'sky', 'emerald', 'teal', 'amber', 'indigo'];
  const quickTones: PortalMetricTone[] = [
    'blue',
    'sky',
    'emerald',
    'indigo',
    'amber',
    'teal',
    'blue',
    'rose',
  ];

  const formatCalendarDateBadge = (rawDue: string) => {
    const parsed = new Date(rawDue);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        day: String(parsed.getDate()).padStart(2, '0'),
        month: parsed.toLocaleString('en-US', { month: 'short' }),
      };
    }
    const parts = rawDue.split(/[-/\s]/).filter(Boolean);
    return {
      day: (parts[2] ?? parts[0] ?? '—').slice(0, 2),
      month: (parts[1] ?? 'DUE').slice(0, 3),
    };
  };

  const hiddenSet = new Set<DashboardWidgetId>(preferences?.hiddenWidgets ?? []);
  const widgetOrder: DashboardWidgetId[] =
    preferences?.widgetOrder && preferences.widgetOrder.length > 0
      ? preferences.widgetOrder
      : DEFAULT_WIDGET_ORDER;

  const totalTasks = dashboardData.tasks.length;
  const completedTasks = dashboardData.tasks.filter((t) => t.status === 'COMPLETED').length;
  const taskCompletionPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const numericMetrics = dashboardData.statistics
    .map((stat) => ({
      key: stat.key,
      label: stat.label,
      rawValue: stat.value,
      numeric: Number(String(stat.value).replace(/[^0-9.]/g, '')) || 0,
    }))
    .slice(0, 4);
  const maxMetricValue = Math.max(1, ...numericMetrics.map((m) => m.numeric));

  const calendarTasks = dashboardData.tasks
    .filter((t) => t.dueAt && t.status !== 'COMPLETED')
    .slice(0, 4);

  const workflowCards = [
    {
      label: 'Pending Tasks',
      count: badgesByPath['/staff/tasks'] ?? dashboardData.tasks.filter((t) => t.status !== 'COMPLETED').length,
      path: '/staff/tasks',
    },
    {
      label: 'Pending Approvals',
      count: badgesByPath['/staff/approvals'] ?? 0,
      path: '/staff/approvals',
    },
    {
      label: 'Unread Notifications',
      count: badgesByPath['/staff/notifications'] ?? 0,
      path: '/staff/notifications',
    },
    {
      label: 'Support & Tickets',
      count: badgesByPath['/staff/support'] ?? 0,
      path: '/staff/support',
    },
  ];

  const widgetRenderers: Record<DashboardWidgetId, ReactNode> = {
    stats: (
      <section key="widget-stats" aria-label="Workspace overview metrics">
        <div className="portal-card-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {dashboardData.statistics.map((stat, idx) => {
            const Icon = statIconKeyMap[stat.key] ?? statIconMap[stat.key] ?? Monitor;
            return (
              <PortalMetricTile
                key={stat.key}
                label={stat.label}
                value={stat.value}
                description={stat.description ?? undefined}
                icon={Icon}
                tone={metricTones[idx % metricTones.length]}
              />
            );
          })}
        </div>
      </section>
    ),

    workflow_indicators: (
      <section
        key="widget-workflow"
        aria-label="Live workflow queues"
        className="portal-card-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {workflowCards.map((card) => (
          <button
            key={card.path}
            type="button"
            onClick={() => onNavigate(card.path)}
            className="portal-card flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 text-left hover:border-[#1769AA]"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#102D50] dark:text-white tabular-nums">
                {card.count}
              </p>
            </div>
            <ArrowRight size={15} className="shrink-0 text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
          </button>
        ))}
      </section>
    ),

    performance_chart: (
      <section
        key="widget-performance"
        className="portal-panel rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <BarChart3 size={17} className="text-[#1769AA] dark:text-blue-400" />
              Role Workload &amp; Key Metrics Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live comparison across current server indicators and task completion progress.
            </p>
          </div>
          <span className="rounded-lg bg-[#eef4fd] dark:bg-slate-800 px-2.5 py-1 font-mono text-xs font-bold text-[#102D50] dark:text-blue-300 tabular-nums">
            Tasks Done: {taskCompletionPct}% ({completedTasks}/{totalTasks})
          </span>
        </div>

        <svg
          role="img"
          aria-label={`Metrics comparison chart showing ${numericMetrics
            .map((m) => `${m.label}: ${m.rawValue}`)
            .join(', ')}`}
          viewBox="0 0 640 168"
          className="w-full h-auto"
        >
          {numericMetrics.map((metric, idx) => {
            const y = idx * 40 + 8;
            const barWidth = Math.max(12, Math.round((metric.numeric / maxMetricValue) * 320));
            return (
              <g key={metric.key} transform={`translate(0, ${y})`}>
                <text
                  x="0"
                  y="16"
                  className="fill-slate-700 dark:fill-slate-300 text-[12px] font-semibold"
                >
                  {metric.label.slice(0, 28)}
                </text>
                <rect
                  x="220"
                  y="4"
                  width="320"
                  height="16"
                  rx="6"
                  className="fill-slate-100 dark:fill-slate-800"
                />
                <rect
                  x="220"
                  y="4"
                  width={barWidth}
                  height="16"
                  rx="6"
                  className="fill-[#1769AA] dark:fill-blue-500"
                />
                <text
                  x="552"
                  y="16"
                  className="fill-[#102D50] dark:fill-white font-mono text-[12px] font-bold"
                >
                  {String(metric.rawValue)}
                </text>
              </g>
            );
          })}
        </svg>
      </section>
    ),

    tasks: (
      <StaffTaskList
        key="widget-tasks"
        tasks={dashboardData.tasks}
        onViewAll={() => onNavigate('/staff/tasks')}
        onQuickCreate={() => onNavigate('/staff/tasks')}
        onUpdateStatus={async (taskId, status) => {
          await fetch(`/api/staff/tasks/${taskId}`, {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
          });
          refetch();
        }}
      />
    ),

    activity: (
      <section
        key="widget-activity"
        className="portal-panel flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
            Recent Activities
          </h2>
          <button
            type="button"
            onClick={() =>
              onNavigate(
                hasStaffPermission(user.permissions, 'security.audit.read')
                  ? '/staff/admin/audit'
                  : '/staff/notifications'
              )
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline dark:text-blue-400 whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>

        {formattedActivities.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No recent activity recorded for your account scope yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {formattedActivities.slice(0, 5).map((item) => {
              const toneClass =
                item.type === 'alert'
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : item.type === 'success'
                  ? 'bg-emerald-50 text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-blue-50 text-[#1769AA] dark:bg-blue-950/60 dark:text-blue-300';
              const Icon =
                item.type === 'alert'
                  ? AlertTriangle
                  : item.type === 'success'
                  ? CheckCircle
                  : Activity;
              return (
                <div key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${toneClass}`}
                    aria-hidden="true"
                  >
                    <Icon size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100 line-clamp-2">
                      {item.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.time}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    ),

    calendar: (
      <section
        key="widget-calendar"
        className="portal-panel flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
            College Calendar
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/staff/calendar')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline dark:text-blue-400 whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
        {calendarTasks.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <CalendarDays size={18} aria-hidden="true" />
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No immediate task due dates assigned.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {calendarTasks.map((t) => {
              const badge = formatCalendarDateBadge(t.dueAt ?? '');
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onNavigate('/staff/calendar')}
                  className="flex w-full items-center gap-3 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:opacity-85"
                >
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-[#eef4fd] text-[#102D50] dark:bg-blue-950/60 dark:text-blue-200">
                    <span className="font-mono text-sm font-extrabold leading-none tabular-nums">
                      {badge.day}
                    </span>
                    <span className="mt-0.5 text-[10px] font-bold uppercase leading-none text-[#1769AA] dark:text-blue-400">
                      {badge.month}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#102D50] dark:text-slate-100">
                      {t.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {dashboardData.staff.campus ?? activeCampus}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    ),

    approvals: (
      <section
        key="widget-approvals"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <CheckCircle size={17} className="text-[#1769AA] dark:text-blue-400" />
            Pending Role Approvals Queue
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {badgesByPath['/staff/approvals']
              ? `${badgesByPath['/staff/approvals']} pending item(s) await your authorized decision.`
              : 'Review workflow, document, registration, and leave requests scoped to your role.'}
          </p>
        </div>
        <StaffButton onClick={() => onNavigate('/staff/approvals')}>
          <span>Open Approvals Queue</span>
          <ArrowRight size={14} />
        </StaffButton>
      </section>
    ),

    documents: (
      <section
        key="widget-documents"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <FileText size={17} className="text-[#1769AA] dark:text-blue-400" />
            Documents &amp; Authorized Reports
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Access policy circulars, signed approvals, and role-scoped CSV exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isSuperAdmin && hasStaffPermission(user.permissions, 'staff.documents.read') && (
            <StaffButton variant="secondary" onClick={() => onNavigate('/staff/documents')}>
              Documents ({badgesByPath['/staff/documents'] ?? 0})
            </StaffButton>
          )}
          <StaffButton variant="secondary" onClick={() => onNavigate('/staff/reports')}>
            Authorized Reports
          </StaffButton>
        </div>
      </section>
    ),

    quick_actions: (
      <section
        key="widget-quick-actions"
        aria-labelledby="staff-quick-actions-heading"
        className="portal-panel flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="staff-quick-actions-heading"
            className="text-sm font-bold text-[#102D50] dark:text-white"
          >
            Quick Actions
          </h2>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {quickActionItems.length} modules
          </span>
        </div>

        {favoriteNodes.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {favoriteNodes.slice(0, 4).map((fav) => (
              <button
                key={fav.id}
                type="button"
                onClick={() => onNavigate(fav.path)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:bg-amber-900/40 whitespace-nowrap"
              >
                <Star size={11} className="fill-amber-500 text-amber-500" aria-hidden="true" />
                <span>{fav.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {quickActionItems.map((action, idx) => {
            const Icon = quickIconMap[action.icon] ?? LayoutDashboard;
            return (
              <PortalQuickTile
                key={action.id}
                label={action.label}
                icon={Icon}
                tone={quickTones[idx % quickTones.length]}
                onClick={() => onNavigate(action.path)}
                title={action.description || action.label}
              />
            );
          })}
        </div>
      </section>
    ),
  };

  const bentoIds: DashboardWidgetId[] = ['quick_actions', 'activity', 'calendar'];
  const visibleOrdered = widgetOrder.filter((widgetId) => !hiddenSet.has(widgetId));
  const visibleBentoIds = bentoIds.filter((id) => visibleOrdered.includes(id));
  const renderBentoGroup = visibleBentoIds.length >= 2;
  const bentoInserted = { done: false };
  const portalBadgeLabel = isSuperAdmin
    ? 'Super Admin Portal'
    : user.role === 'ADMIN'
    ? 'Admin Portal'
    : user.roleTitle;

  return (
    <div className="space-y-5">
      {(isSuperAdmin || user.role === 'ADMIN' || user.role === 'PRINCIPAL') && (
        <ServerHealthBanner />
      )}

      <PortalHeroBanner
        variant="admin"
        eyebrow={`${dashboardData.staff.campus ?? activeCampus} · ${dashboardData.staff.employeeNumber}`}
        title={`Welcome back, ${dashboardData.staff.fullName}`}
        subtitle={`${config.title} · ${config.description}`}
        portalLabel={portalBadgeLabel}
        backgroundImage={campusHeroUrl}
        imageAlt="HIGHTECH INTERNATIONAL COLLEGE campus"
        actions={
          <>
            {config.primaryActionPath && config.primaryActionLabel && (
              <button
                type="button"
                onClick={() => onNavigate(config.primaryActionPath!)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#047857] whitespace-nowrap"
              >
                <span>{config.primaryActionLabel}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/staff/settings')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25 whitespace-nowrap"
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              <span>Customize Widgets</span>
            </button>
          </>
        }
      />

      {visibleOrdered.map((widgetId) => {
        if (renderBentoGroup && bentoIds.includes(widgetId)) {
          if (bentoInserted.done) return null;
          bentoInserted.done = true;
          const colsClass =
            visibleBentoIds.length === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-2';
          return (
            <div
              key="widget-bento-row"
              className={`grid grid-cols-1 gap-5 items-stretch ${colsClass}`}
            >
              {visibleBentoIds.map((id) => widgetRenderers[id])}
            </div>
          );
        }
        return widgetRenderers[widgetId];
      })}

      <div className="space-y-3">
        <StaffPermissionNotice
          roleTitle={user.roleTitle}
          dataScopeSummary={user.dataScopeSummary}
          restrictedFrom={user.restrictedFrom}
        />
        <div className="flex flex-wrap justify-end gap-2.5">
          <StaffButton variant="secondary" onClick={() => onNavigate('/staff/role-dashboard')}>
            <span>Open Role Portal Overview</span>
            <ArrowRight size={14} />
          </StaffButton>
          <StaffButton variant="secondary" onClick={() => onNavigate('/staff/duties')}>
            <span>Inspect All Duties, Events, Properties &amp; Permissions</span>
            <ArrowRight size={14} />
          </StaffButton>
        </div>
      </div>
    </div>
  );
}
