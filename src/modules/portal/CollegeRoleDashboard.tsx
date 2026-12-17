import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileCheck2,
  FileText,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Library,
  Lock,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../config/branding';

/* ============================================================
   1. TYPES
============================================================ */

export type CollegeRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'PRINCIPAL'
  | 'DEPUTY_PRINCIPAL'
  | 'ACADEMIC_DEAN'
  | 'REGISTRAR'
  | 'FINANCE_MANAGER'
  | 'FINANCE_OFFICER'
  | 'ACCOUNTANT'
  | 'CASHIER'
  | 'HR'
  | 'LECTURER'
  | 'TRAINER'
  | 'LIBRARIAN'
  | 'IT_SUPPORT'
  | 'HOD'
  | 'ADMISSIONS_OFFICER'
  | 'EXAMINATIONS_OFFICER'
  | 'QUALITY_ASSURANCE'
  | 'STUDENT_AFFAIRS'
  | 'HOSTEL_OFFICER'
  | 'ICT_TECHNICIAN'
  | 'PROCUREMENT_OFFICER'
  | 'STORES_OFFICER'
  | 'COMMUNICATIONS_OFFICER'
  | 'RECEPTIONIST'
  | 'SECURITY_OFFICER'
  | 'TRANSPORT_OFFICER'
  | 'STUDENT'
  | 'PARENT'
  | 'ALUMNI'
  | 'EMPLOYER'
  | 'CONTRACTOR'
  | 'PARTNER'
  | 'GUEST';

export type PortalSeverity =
  | 'INFO'
  | 'ACTION_REQUIRED'
  | 'CRITICAL'
  | 'SUCCESS';

export interface PortalAccount {
  uid: string;
  fullName: string;
  email: string;
  registrationNumber: string;
  primaryRole: string;
  roleTitle: string;
  accountStatus: string;
  department: string;
  campus: string;
  allowedCampuses: string[];
  emailVerified: boolean;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  requiresProfileCompletion: boolean;
  activeSessionsCount: number;
  portalDestination: string;
  studentMetrics?: {
    programmeName: string | null;
    intakeName: string | null;
    studyMode: string | null;
    feeBalanceKes: number;
    attendanceRatePct: number;
    meanGradeLabel: string | null;
    academicStatus: string;
  };
}

export interface PortalLink {
  id: string;
  label: string;
  path: string;
  portalRole: string;
  studentSection?: string;
}

export interface PortalEvent {
  id: string;
  source: string;
  eventType: string;
  title: string;
  detail: string;
  severity: PortalSeverity;
  timestampIso: string;
}

export interface PortalDuty {
  id: string;
  title: string;
  description: string;
  workflowType: string;
  targetPath: string;
  portalRole: string;
}

export interface PortalCapabilities {
  role: string;
  title: string;
  category: 'STAFF' | 'STUDENT' | 'STAKEHOLDER';
  dataScopeSummary: string;
  restrictedFrom: string[];
  accountProperties: PortalAccount;
  duties: PortalDuty[];
  roleEvents: Array<{
    id: string;
    eventType: string;
    channel: string;
    title: string;
    trigger: string;
    responsibility: string;
  }>;
  liveEvents: PortalEvent[];
  propertyDefinitions: Array<{
    key: string;
    label: string;
    category: string;
    description: string;
    defaultValue: string;
  }>;
  permissions: {
    staffPermissions: string[];
    uiNavPermissions: string[];
    documentPermissions: string[];
    registrationPermissions: string[];
    portalCapabilities: string[];
  };
  accessiblePortals: PortalLink[];
}

export interface CollegeRoleDashboardProps {
  onNavigate: (path: string) => void;
  onLogout?: () => void;
  initialData?: PortalCapabilities;
}

/* ============================================================
   2. API CONTRACTS
============================================================ */

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

const CAPABILITIES_ENDPOINT = '/api/portal/my-capabilities';

async function requestCapabilities(): Promise<PortalCapabilities> {
  const response = await fetch(CAPABILITIES_ENDPOINT, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
  });

  if (response.status === 401) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  if (response.status === 403) {
    throw new Error(
      'Your account cannot access this portal at the moment.',
    );
  }

  if (!response.ok) {
    throw new Error('Unable to retrieve your portal information.');
  }

  const result = (await response.json()) as ApiResponse<PortalCapabilities>;

  if (!result.success || !result.data) {
    throw new Error(result.error ?? 'Invalid portal response.');
  }

  return result.data;
}

/* ============================================================
   3. ROLE LABELS
============================================================ */

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Administrator',
  ADMIN: 'College Administrator',
  PRINCIPAL: 'Principal',
  DEPUTY_PRINCIPAL: 'Deputy Principal',
  ACADEMIC_DEAN: 'Academic Dean',
  REGISTRAR: 'Registrar',
  FINANCE_MANAGER: 'Finance Manager',
  FINANCE_OFFICER: 'Finance Officer',
  ACCOUNTANT: 'Accountant',
  CASHIER: 'Cashier',
  HR: 'Human Resource Officer',
  LECTURER: 'Lecturer',
  TRAINER: 'Practical Trainer',
  LIBRARIAN: 'Librarian',
  IT_SUPPORT: 'IT Support',
  HOD: 'Head of Department',
  ADMISSIONS_OFFICER: 'Admissions Officer',
  EXAMINATIONS_OFFICER: 'Examinations Officer',
  QUALITY_ASSURANCE: 'Quality Assurance Officer',
  STUDENT_AFFAIRS: 'Student Affairs Officer',
  HOSTEL_OFFICER: 'Hostel Officer',
  ICT_TECHNICIAN: 'ICT Technician',
  PROCUREMENT_OFFICER: 'Procurement Officer',
  STORES_OFFICER: 'Stores Officer',
  COMMUNICATIONS_OFFICER: 'Communications Officer',
  RECEPTIONIST: 'Receptionist',
  SECURITY_OFFICER: 'Security Officer',
  TRANSPORT_OFFICER: 'Transport Officer',
  STUDENT: 'Student',
  PARENT: 'Parent / Guardian',
  ALUMNI: 'Alumni',
  EMPLOYER: 'Verified Employer',
  CONTRACTOR: 'Contractor',
  PARTNER: 'Institutional Partner',
  GUEST: 'Guest',
};

/* ============================================================
   4. ICON RESOLUTION
============================================================ */

const PORTAL_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  student: GraduationCap,
  admissions: Users,
  registrar: ClipboardCheck,
  finance: Wallet,
  hr: Building2,
  lecturer: BookOpen,
  library: Library,
  examination: FileCheck2,
  documents: FileText,
  events: CalendarDays,
  notifications: Bell,
  community: HeartHandshake,
  security: ShieldCheck,
  support: MessageSquare,
  certification: Award,
  payments: CreditCard,
  activities: Activity,
};

function getPortalIcon(portal: PortalLink): LucideIcon {
  const id = portal.id.toLowerCase();

  if (id.includes('student')) return GraduationCap;
  if (id.includes('admission')) return Users;
  if (id.includes('registr')) return ClipboardCheck;
  if (id.includes('finance')) return Wallet;
  if (id.includes('hr')) return Building2;
  if (id.includes('lecturer')) return BookOpen;
  if (id.includes('library')) return Library;
  if (id.includes('exam')) return FileCheck2;
  if (id.includes('document')) return FileText;
  if (id.includes('event')) return CalendarDays;
  if (id.includes('notification')) return Bell;
  if (id.includes('community')) return HeartHandshake;
  if (id.includes('security') || id.includes('audit')) return ShieldCheck;
  if (id.includes('support')) return MessageSquare;
  if (id.includes('certification')) return Award;

  return PORTAL_ICONS.dashboard;
}

/* ============================================================
   5. DATE & CURRENCY FORMATTING
============================================================ */

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(value);
}

/* ============================================================
   6. SEVERITY CONFIGURATION
============================================================ */

const SEVERITY_CONFIG: Record<
  PortalSeverity,
  {
    label: string;
    iconClass: string;
    badgeClass: string;
  }
> = {
  INFO: {
    label: 'Information',
    iconClass: 'text-[#1769AA] dark:text-blue-400',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/60 text-[#1769AA] dark:text-blue-300 border-blue-200 dark:border-blue-800',
  },
  ACTION_REQUIRED: {
    label: 'Action required',
    iconClass: 'text-amber-600 dark:text-amber-400',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  CRITICAL: {
    label: 'Critical',
    iconClass: 'text-red-600 dark:text-red-400',
    badgeClass: 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
  },
  SUCCESS: {
    label: 'Completed',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
};

/* ============================================================
   7. LOADING COMPONENT
============================================================ */

function PortalLoading() {
  return (
    <div
      className="space-y-5 rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-6"
      aria-busy="true"
      aria-label="Loading your college portal"
    >
      <div className="h-24 rounded-xl hitech-skeleton" />
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="h-24 rounded-xl hitech-skeleton" />
        ))}
      </div>
      <div className="flex items-center justify-center gap-2 pt-2 text-xs font-medium text-[var(--ht-text-muted)]">
        <RefreshCw
          size={15}
          className="animate-spin text-[var(--ht-accent)]"
          aria-hidden="true"
        />
        <span>Loading your college portal...</span>
      </div>
    </div>
  );
}

/* ============================================================
   8. ERROR COMPONENT
============================================================ */

function PortalError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center min-h-[300px] gap-3.5 rounded-2xl border border-[var(--ht-danger)] bg-[var(--ht-surface)] p-8 text-center"
    >
      <AlertCircle size={28} className="text-[var(--ht-danger)]" aria-hidden="true" />
      <h2 className="text-lg font-bold text-[var(--ht-text)]">
        Portal information unavailable
      </h2>
      <p className="max-w-md text-xs sm:text-sm text-[var(--ht-text-muted)]">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="ht-button ht-button--primary ht-button--sm"
      >
        <RefreshCw size={15} aria-hidden="true" />
        <span>Try again</span>
      </button>
    </div>
  );
}

/* ============================================================
   9. STAT CARD
============================================================ */

function PortalStatCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: string;
  description?: string;
  icon: LucideIcon;
}) {
  return (
    <article className="flex items-start gap-3.5 min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4">
      <div className="grid place-items-center w-10 h-10 shrink-0 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#1769AA] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
        <Icon size={20} aria-hidden="true" />
      </div>

      <div className="flex flex-col min-w-0 gap-1">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {label}
        </span>
        <strong className="text-lg font-extrabold font-mono tabular-nums text-[#102D50] dark:text-white break-words">
          {value}
        </strong>
        {description && (
          <small className="text-[11px] text-slate-500 dark:text-slate-400">
            {description}
          </small>
        )}
      </div>
    </article>
  );
}

/* ============================================================
   10. ACCOUNT SECURITY NOTICE
============================================================ */

function AccountSecurityNotice({ account }: { account: PortalAccount }) {
  const notices: Array<{
    id: string;
    title: string;
    description: string;
    critical: boolean;
  }> = [];

  if (account.mustChangePassword) {
    notices.push({
      id: 'password',
      title: 'Password change required',
      description: 'Change your temporary password before continuing.',
      critical: true,
    });
  }

  if (account.requiresProfileCompletion) {
    notices.push({
      id: 'profile',
      title: 'Complete your profile',
      description: 'Some account details are still incomplete.',
      critical: false,
    });
  }

  if (!account.emailVerified) {
    notices.push({
      id: 'email',
      title: 'Verify your email',
      description: 'Verify your institutional email address.',
      critical: false,
    });
  }

  if (!account.mfaEnabled) {
    notices.push({
      id: 'mfa',
      title: 'Improve account security',
      description: 'Enable multi-factor authentication if available to your account.',
      critical: false,
    });
  }

  if (notices.length === 0) {
    return null;
  }

  return (
    <section className="space-y-2.5" aria-label="Account security actions">
      <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
        <ShieldCheck size={18} className="text-[#1769AA] dark:text-blue-400 shrink-0" aria-hidden="true" />
        <h2 className="text-sm font-bold">Account actions</h2>
      </div>

      <div className="space-y-2">
        {notices.map((notice) => (
          <div
            key={notice.id}
            className={`flex items-start gap-3 rounded-xl border p-3.5 ${
              notice.critical
                ? 'border-red-300 dark:border-red-800/80 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                : 'border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
            }`}
          >
            <Lock size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <strong className="text-xs font-bold block">{notice.title}</strong>
              <p className="mt-0.5 text-xs opacity-90">{notice.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ============================================================
   11. PORTAL NAVIGATION CARD
============================================================ */

function PortalNavigationCard({
  portal,
  onNavigate,
}: {
  portal: PortalLink;
  onNavigate: (path: string) => void;
}) {
  const Icon = getPortalIcon(portal);

  return (
    <button
      type="button"
      onClick={() => onNavigate(portal.path)}
      className="min-h-[68px] flex items-center gap-3 min-w-0 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 hover:border-[#1769AA] dark:hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-slate-800 text-left transition-colors group"
    >
      <span className="grid place-items-center w-10 h-10 shrink-0 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#1769AA] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
        <Icon size={20} aria-hidden="true" />
      </span>

      <span className="flex flex-1 flex-col min-w-0 gap-0.5">
        <strong className="text-xs font-bold text-[#102D50] dark:text-white truncate">
          {portal.label}
        </strong>
        <small className="text-[11px] text-slate-500 dark:text-slate-400">
          Open workspace
        </small>
      </span>

      <ChevronRight
        size={17}
        className="shrink-0 text-slate-400 dark:text-slate-500 group-hover:text-[#1769AA] dark:group-hover:text-blue-400 transition-colors"
        aria-hidden="true"
      />
    </button>
  );
}

/* ============================================================
   12. EVENT LIST
============================================================ */

function PortalEventList({ events }: { events: PortalEvent[] }) {
  if (!events.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 px-4 text-center text-slate-500 dark:text-slate-400">
        <Bell size={24} aria-hidden="true" />
        <strong className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          No recent events
        </strong>
        <p className="text-xs">
          New account and workflow events will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {events.map((event) => {
        const severity = SEVERITY_CONFIG[event.severity] ?? SEVERITY_CONFIG.INFO;

        return (
          <article
            key={event.id}
            className="flex gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3.5"
          >
            <div className={`shrink-0 pt-0.5 ${severity.iconClass}`}>
              {event.severity === 'SUCCESS' ? (
                <CheckCircle2 size={17} aria-hidden="true" />
              ) : (
                <Activity size={17} aria-hidden="true" />
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-xs font-semibold text-[#102D50] dark:text-white">
                  {event.title}
                </strong>
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${severity.badgeClass}`}
                >
                  {severity.label}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {event.detail}
              </p>

              <small className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <Clock size={12} aria-hidden="true" />
                <span>{formatDate(event.timestampIso)}</span>
              </small>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/* ============================================================
   13. DUTY LIST
============================================================ */

function PortalDutyList({
  duties,
  onNavigate,
}: {
  duties: PortalDuty[];
  onNavigate: (path: string) => void;
}) {
  if (!duties.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 px-4 text-center text-slate-500 dark:text-slate-400">
        <ClipboardCheck size={24} aria-hidden="true" />
        <strong className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          No assigned workflows
        </strong>
        <p className="text-xs">
          There are no workflow duties assigned to this role.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {duties.map((duty) => (
        <button
          type="button"
          key={duty.id}
          onClick={() => onNavigate(duty.targetPath)}
          className="w-full flex items-center justify-between gap-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-[#1769AA] dark:hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-slate-800 p-3.5 text-left transition-colors group"
        >
          <div className="min-w-0 space-y-1">
            <strong className="text-xs font-bold text-[#102D50] dark:text-white block">
              {duty.title}
            </strong>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {duty.description}
            </p>
            <small className="inline-block text-[10px] font-mono font-bold text-[#1769AA] dark:text-blue-400 uppercase tracking-wide">
              {duty.workflowType}
            </small>
          </div>

          <ArrowRight
            size={17}
            className="shrink-0 text-slate-400 dark:text-slate-500 group-hover:text-[#1769AA] dark:group-hover:text-blue-400 transition-colors"
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  );
}

/* ============================================================
   14. STUDENT SUMMARY
============================================================ */

function StudentSummary({ account }: { account: PortalAccount }) {
  const metrics = account.studentMetrics;

  if (!metrics) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex items-center gap-2.5 text-[#102D50] dark:text-white">
        <GraduationCap size={20} className="text-[#1769AA] dark:text-blue-400 shrink-0" aria-hidden="true" />
        <h2 className="text-base font-bold">Academic overview</h2>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <PortalStatCard
          label="Fee balance"
          value={formatCurrency(metrics.feeBalanceKes)}
          description="Current outstanding balance"
          icon={Wallet}
        />

        <PortalStatCard
          label="Attendance"
          value={`${metrics.attendanceRatePct}%`}
          description="Recorded attendance rate"
          icon={CalendarDays}
        />

        <PortalStatCard
          label="Mean grade"
          value={metrics.meanGradeLabel ?? 'Not available'}
          description="Latest approved academic result"
          icon={Award}
        />

        <PortalStatCard
          label="Academic status"
          value={metrics.academicStatus}
          description="Current student status"
          icon={CheckCircle2}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3 pt-3.5 border-t border-slate-200 dark:border-slate-800">
        <div className="space-y-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Programme
          </span>
          <strong className="text-xs font-semibold text-[#102D50] dark:text-white">
            {metrics.programmeName ?? 'Not assigned'}
          </strong>
        </div>

        <div className="space-y-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Intake
          </span>
          <strong className="text-xs font-semibold text-[#102D50] dark:text-white">
            {metrics.intakeName ?? 'Not assigned'}
          </strong>
        </div>

        <div className="space-y-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Study mode
          </span>
          <strong className="text-xs font-semibold text-[#102D50] dark:text-white">
            {metrics.studyMode ?? 'Not assigned'}
          </strong>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   15. MAIN ROLE DASHBOARD
============================================================ */

export default function CollegeRoleDashboard({
  onNavigate,
  onLogout,
  initialData,
}: CollegeRoleDashboardProps) {
  const [data, setData] = useState<PortalCapabilities | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(
    initialData ? new Date('2026-12-01T09:00:00.000Z') : null,
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result = await requestCapabilities();
      setData(result);
      setLastUpdated(new Date());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load the portal.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialData) {
      void load();
    }
  }, [initialData, load]);

  const roleTitle = useMemo(() => {
    if (!data) return 'College Portal';

    return (
      ROLE_LABELS[data.role.toUpperCase()] ??
      data.title ??
      'College Portal'
    );
  }, [data]);

  const orderedPortals = useMemo(() => {
    if (!data) return [];

    return [...data.accessiblePortals].sort((a, b) =>
      a.label.localeCompare(b.label),
    );
  }, [data]);

  const actionCount = useMemo(() => {
    if (!data) return 0;

    return data.liveEvents.filter(
      (event) =>
        event.severity === 'ACTION_REQUIRED' ||
        event.severity === 'CRITICAL',
    ).length;
  }, [data]);

  if (loading && !data) {
    return <PortalLoading />;
  }

  if (error && !data) {
    return <PortalError message={error} onRetry={() => void load()} />;
  }

  if (!data) {
    return null;
  }

  const account = data.accountProperties;

  return (
    <div className="w-full max-w-[1440px] mx-auto space-y-6">
      <header className="rounded-2xl bg-gradient-to-r from-[#102D50] via-[#123b72] to-[#1769AA] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 border border-[#1769AA]/30">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <div className="rounded-xl bg-white px-2.5 py-1.5 shadow-sm border border-white/30 shrink-0">
            <img
              src={COLLEGE_LOGO_SRC}
              alt={COLLEGE_LOGO_ALT}
              width={COLLEGE_LOGO_WIDTH}
              height={COLLEGE_LOGO_HEIGHT}
              className="h-11 w-auto max-w-[74px] object-contain"
              decoding="async"
            />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-extrabold tracking-[0.15em] uppercase text-blue-200 block">
              HIGHTECH COLLEGE PORTAL
            </span>

            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Welcome, {account.fullName}
            </h1>

            <p className="mt-1.5 text-sm text-blue-100">
              {roleTitle}
              {' · '}
              {account.department}
              {' · '}
              {account.campus}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            title="Refresh portal"
            aria-label="Refresh portal"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center justify-center min-h-[40px] px-3 py-2 rounded-lg border border-white/30 bg-white/10 hover:bg-white/20 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
              aria-hidden="true"
            />
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-lg border border-white/30 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              Sign out
            </button>
          )}
        </div>
      </header>

      <AccountSecurityNotice account={account} />

      {data.role === 'STUDENT' && <StudentSummary account={account} />}

      <section className="rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4 shadow-[var(--ht-shadow-sm)]">
        <div className="flex items-center gap-2.5 text-[var(--ht-text)]">
          <LayoutDashboard size={20} className="text-[var(--ht-accent)] shrink-0" aria-hidden="true" />
          <h2 className="text-base font-bold">Account overview</h2>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <PortalStatCard
            label="Account status"
            value={account.accountStatus}
            description="Institutional account"
            icon={ShieldCheck}
          />

          <PortalStatCard
            label="Active sessions"
            value={String(account.activeSessionsCount)}
            description="Currently active sessions"
            icon={Activity}
          />

          <PortalStatCard
            label="Pending actions"
            value={String(actionCount)}
            description="Items requiring attention"
            icon={Bell}
          />

          <PortalStatCard
            label="Available workspaces"
            value={String(orderedPortals.length)}
            description="Role-assigned portal areas"
            icon={Building2}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4 shadow-[var(--ht-shadow-sm)]">
        <div className="flex items-start gap-2.5 text-[var(--ht-text)]">
          <Building2 size={20} className="mt-0.5 text-[var(--ht-accent)] shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold">My workspaces</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Areas available to your institutional account.
            </p>
          </div>
        </div>

        {orderedPortals.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 px-4 text-center text-slate-500 dark:text-slate-400">
            <Building2 size={24} aria-hidden="true" />
            <strong className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              No workspaces assigned
            </strong>
            <p className="text-xs">
              Contact the system administrator if your role requires module access.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {orderedPortals.map((portal) => (
              <PortalNavigationCard
                key={portal.id}
                portal={portal}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 min-w-0">
          <div className="flex items-start gap-2.5 text-[#102D50] dark:text-white">
            <ClipboardCheck size={20} className="mt-0.5 text-[#1769AA] dark:text-blue-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold">My responsibilities</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Workflows associated with your role.
              </p>
            </div>
          </div>

          <PortalDutyList duties={data.duties} onNavigate={onNavigate} />
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 min-w-0">
          <div className="flex items-start gap-2.5 text-[#102D50] dark:text-white">
            <Activity size={20} className="mt-0.5 text-[#1769AA] dark:text-blue-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold">Recent activity</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Recent events associated with your account.
              </p>
            </div>
          </div>

          <PortalEventList events={data.liveEvents} />
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
          <ShieldCheck size={18} className="text-[#1769AA] dark:text-blue-400 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-bold">Your data access scope</h2>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {data.dataScopeSummary}
        </p>

        {data.restrictedFrom.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs text-slate-700 dark:text-slate-300">
            <strong className="font-semibold text-[#102D50] dark:text-white block">
              Restricted areas
            </strong>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2 list-disc pl-4">
              {data.restrictedFrom.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1 py-2 text-xs text-slate-500 dark:text-slate-400">
        <span>HIGHTECH COLLEGE · Institutional Digital Platform</span>
        <span className="font-mono tabular-nums">
          {lastUpdated
            ? `Updated ${lastUpdated.toLocaleTimeString('en-KE')}`
            : 'Not yet synchronised'}
        </span>
      </footer>
    </div>
  );
}
