import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  FileCheck2,
  FolderKanban,
  GraduationCap,
  HeartPulse,
  Image as ImageIcon,
  Layers,
  Mail,
  RefreshCw,
  Server,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import campusHeroUrl from '../../assets/images/campus_hero_banner_1794587290452.jpg';
import {
  PortalHeroBanner,
  PortalMetricTile,
} from '../../components/portal/PortalDashboardCards';

export interface AdminDashboardSummaryData {
  generatedAt: string;
  campusScope?: string;
  metrics: {
    totalStudents: number;
    totalStaff: number;
    totalCampuses: number;
    totalDepartments: number;
    pendingInvitations: number;
    pendingWorkflows: number;
  };
  recentActivities: Array<{
    id: string;
    action: string;
    description: string;
    createdAt: string;
  }>;
}

export interface AdminStaffSummaryData {
  staff: {
    fullName: string;
    role: string;
    campus?: string;
    department?: string;
  };
  statistics: Array<{
    key: string;
    label: string;
    value: number | string;
    description?: string;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    description: string;
    dueAt?: string;
    status: string;
  }>;
  activities: Array<{
    id: string;
    action: string;
    description: string;
    createdAt: string;
  }>;
}

export interface SystemHealthData {
  status: 'OPERATIONAL' | 'DEGRADED';
  service: string;
  checkedAt: string;
  uptimeSeconds: number;
  checks: {
    api: {
      status: 'OPERATIONAL' | 'DEGRADED';
      responseMs: number;
    };
    database: {
      status: 'CONNECTED' | 'DISCONNECTED' | 'NOT_CONFIGURED';
      responseMs: number | null;
    };
  };
}

export interface RegistrationSummaryData {
  total: number;
  drafts: number;
  pendingApproval: number;
  approvedAwaitingInvite: number;
  invitedPendingActivation: number;
  activated: number;
  suspendedOrRejected: number;
  duplicateAlerts: number;
}

interface RegistrationOverviewPayload {
  summary: RegistrationSummaryData;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AdminDashboardProps {
  displayName?: string;
  onNavigate?: (path: string) => void;
  initialSummary?: AdminDashboardSummaryData | null;
  initialStaffSummary?: AdminStaffSummaryData | null;
  initialSystemHealth?: SystemHealthData | null;
  initialRegistrationSummary?: RegistrationSummaryData | null;
}

async function getApiData<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  });

  const result = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !result.success || !result.data) {
    throw new Error(result.error || `Unable to load ${path}`);
  }
  return result.data;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-KE').format(value);
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatUptime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function healthStatusStyles(status: 'OPERATIONAL' | 'DEGRADED' | 'UNAVAILABLE'): {
  badge: string;
  dot: string;
  label: string;
} {
  if (status === 'OPERATIONAL') {
    return {
      badge: 'bg-emerald-50 text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300',
      dot: 'bg-[#059669]',
      label: 'OPERATIONAL',
    };
  }
  if (status === 'DEGRADED') {
    return {
      badge: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
      dot: 'bg-amber-500',
      label: 'DEGRADED',
    };
  }
  return {
    badge: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    dot: 'bg-slate-400',
    label: 'UNAVAILABLE',
  };
}

function dbStatusTextColor(status: SystemHealthData['checks']['database']['status']): string {
  if (status === 'CONNECTED') return 'text-[#047857] dark:text-emerald-300';
  if (status === 'DISCONNECTED') return 'text-rose-700 dark:text-rose-300';
  return 'text-amber-700 dark:text-amber-300';
}

function taskStatusClasses(status: string): string {
  const normalized = status.toUpperCase();
  if (normalized === 'COMPLETED') {
    return 'bg-emerald-50 text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (normalized === 'URGENT' || normalized === 'OVERDUE' || normalized === 'BLOCKED') {
    return 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300';
  }
  if (normalized === 'IN_PROGRESS') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';
  }
  return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
}

export default function AdminDashboard({
  displayName,
  onNavigate,
  initialSummary = null,
  initialStaffSummary = null,
  initialSystemHealth = null,
  initialRegistrationSummary = null,
}: AdminDashboardProps) {
  const [summary, setSummary] = useState<AdminDashboardSummaryData | null>(initialSummary);
  const [staffSummary, setStaffSummary] = useState<AdminStaffSummaryData | null>(
    initialStaffSummary
  );
  const [systemHealth, setSystemHealth] = useState<SystemHealthData | null>(initialSystemHealth);
  const [healthError, setHealthError] = useState('');
  const [registrationSummary, setRegistrationSummary] =
    useState<RegistrationSummaryData | null>(initialRegistrationSummary);
  const [loading, setLoading] = useState(!initialSummary);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const activeControllerRef = useRef<AbortController | null>(null);

  const loadDashboard = useCallback(async (signal: AbortSignal, isBackground = false) => {
    if (!isBackground) {
      setLoading(true);
    }
    setRefreshing(true);
    setError('');
    setHealthError('');

    const [adminResult, staffResult, healthResult, registrationResult] =
      await Promise.allSettled([
        getApiData<AdminDashboardSummaryData>('/api/staff/admin/dashboard-summary', signal),
        getApiData<AdminStaffSummaryData>('/api/staff/dashboard/summary', signal),
        getApiData<SystemHealthData>('/api/staff/admin/system-health', signal),
        getApiData<RegistrationOverviewPayload>('/api/registrations?pageSize=1', signal),
      ]);

    if (signal.aborted) return;

    const errors: string[] = [];
    if (adminResult.status === 'fulfilled') {
      setSummary(adminResult.value);
    } else {
      const reason = adminResult.reason;
      if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        errors.push(
          reason instanceof Error
            ? reason.message
            : 'Unable to load the administrator summary.'
        );
      }
    }

    if (staffResult.status === 'fulfilled') {
      setStaffSummary(staffResult.value);
    } else {
      const reason = staffResult.reason;
      if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        errors.push(
          reason instanceof Error
            ? reason.message
            : 'Unable to load assigned staff tasks.'
        );
      }
    }

    if (healthResult.status === 'fulfilled') {
      setSystemHealth(healthResult.value);
    } else {
      const reason = healthResult.reason;
      if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        setHealthError(
          reason instanceof Error
            ? reason.message
            : 'Unable to complete system health check.'
        );
      }
    }

    // Registration summary is optional: degrade quietly if user lacks registration permissions.
    if (registrationResult.status === 'fulfilled' && registrationResult.value?.summary) {
      setRegistrationSummary(registrationResult.value.summary);
    }

    if (errors.length > 0) {
      setError(errors.join(' '));
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  const runRefresh = useCallback(
    (isBackground = false) => {
      activeControllerRef.current?.abort();
      const controller = new AbortController();
      activeControllerRef.current = controller;
      void loadDashboard(controller.signal, isBackground);
    },
    [loadDashboard]
  );

  useEffect(() => {
    if (initialSummary) return;
    runRefresh(false);
    const interval = window.setInterval(() => runRefresh(true), 60_000);
    return () => {
      window.clearInterval(interval);
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
    };
  }, [initialSummary, runRefresh]);

  const handleRetry = () => {
    runRefresh(Boolean(summary));
  };

  const name = displayName || staffSummary?.staff.fullName || 'Administrator';
  const firstName = name.trim().split(/\s+/)[0] || 'Administrator';

  if (loading && !summary) {
    return (
      <main className="space-y-5" aria-busy="true" aria-live="polite">
        <div className="h-36 w-full rounded-2xl hitech-skeleton" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-24 rounded-2xl hitech-skeleton" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-20 rounded-2xl hitech-skeleton" />
          <div className="h-20 rounded-2xl hitech-skeleton" />
        </div>
        <p className="sr-only">Loading your administrator dashboard...</p>
      </main>
    );
  }

  if (error && !summary) {
    return (
      <main className="mx-auto max-w-xl py-8">
        <section
          role="alert"
          className="rounded-2xl border border-rose-200 bg-white p-7 text-center space-y-4 dark:border-rose-900/60 dark:bg-slate-900"
        >
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertTriangle size={24} aria-hidden="true" />
          </span>
          <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
            Dashboard unavailable
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {error}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#102D50] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1769AA] dark:bg-[#047857] dark:hover:bg-[#059669]"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Try again</span>
          </button>
        </section>
      </main>
    );
  }

  if (!summary) return null;

  const { metrics } = summary;
  const tasks = staffSummary?.tasks ?? [];

  return (
    <main className="space-y-5">
      <PortalHeroBanner
        variant="admin"
        eyebrow={`HIGHTECH INTERNATIONAL COLLEGE · ${summary.campusScope || staffSummary?.staff.campus || 'Campus Scope'}`}
        title={`Good day, ${firstName}`}
        subtitle="Here is your live institution overview and the work requiring attention."
        portalLabel="Admin Portal"
        backgroundImage={campusHeroUrl}
        imageAlt="HIGHTECH INTERNATIONAL COLLEGE campus"
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {onNavigate && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('/staff/admin/users')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#047857] whitespace-nowrap"
                >
                  <span>Manage Users</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/staff/approvals')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25 whitespace-nowrap"
                >
                  <span>Approvals Queue</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleRetry}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw size={13} aria-hidden="true" />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        }
        footerMeta={
          <span className="font-mono tabular-nums">
            Updated {formatDate(summary.generatedAt)}
          </span>
        }
      />

      {error && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
        >
          Some dashboard information could not be refreshed: {error}
        </div>
      )}

      {/* 4-column aggregated institution KPIs */}
      <section
        aria-label="Institution statistics"
        className="portal-card-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <PortalMetricTile
          label="Students"
          value={formatNumber(metrics.totalStudents)}
          description="Student accounts in scope"
          icon={GraduationCap}
          tone="blue"
          onClick={onNavigate ? () => onNavigate('/staff/admin/users') : undefined}
        />
        <PortalMetricTile
          label="Staff"
          value={formatNumber(metrics.totalStaff)}
          description="Staff accounts in scope"
          icon={Users}
          tone="emerald"
          onClick={onNavigate ? () => onNavigate('/staff/admin/users') : undefined}
        />
        <PortalMetricTile
          label="Campuses"
          value={formatNumber(metrics.totalCampuses)}
          description="Registered campuses"
          icon={Building2}
          tone="indigo"
          onClick={onNavigate ? () => onNavigate('/staff/admin/campuses') : undefined}
        />
        <PortalMetricTile
          label="Departments"
          value={formatNumber(metrics.totalDepartments)}
          description="Registered departments"
          icon={Layers}
          tone="amber"
          onClick={onNavigate ? () => onNavigate('/staff/admin/departments') : undefined}
        />
      </section>

      {/* Attention Queue Cards */}
      <section
        aria-label="Items requiring administrator attention"
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <button
          type="button"
          onClick={() => onNavigate?.('/staff/admin/invitations')}
          className="portal-card flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-[#1769AA]/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500/60"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1769AA] dark:bg-blue-950/60 dark:text-blue-300">
              <Mail size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Pending staff invitations
              </p>
              <p className="mt-0.5 text-2xl font-extrabold text-[#102D50] dark:text-white tabular-nums">
                {formatNumber(metrics.pendingInvitations)}
              </p>
            </div>
          </div>
          {onNavigate && (
            <ArrowRight size={16} className="shrink-0 text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('/staff/approvals')}
          className="portal-card flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-[#1769AA]/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500/60"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <Clock size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Pending workflows
              </p>
              <p className="mt-0.5 text-2xl font-extrabold text-[#102D50] dark:text-white tabular-nums">
                {formatNumber(metrics.pendingWorkflows)}
              </p>
            </div>
          </div>
          {onNavigate && (
            <ArrowRight size={16} className="shrink-0 text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
          )}
        </button>
      </section>

      {/* Live System Health Monitoring */}
      <section
        aria-label="System health monitoring"
        className="portal-panel rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        {(() => {
          const overallStatus = systemHealth ? systemHealth.status : 'UNAVAILABLE';
          const statusStyle = healthStatusStyles(overallStatus);
          const dbStatus = systemHealth?.checks.database.status ?? 'NOT_CONFIGURED';
          return (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300">
                    <HeartPulse size={20} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
                        System health monitoring
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${statusStyle.badge}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                          aria-hidden="true"
                        />
                        {statusStyle.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {systemHealth
                        ? `Live API and PostgreSQL readiness check · Last checked ${formatDate(systemHealth.checkedAt)}`
                        : healthError || 'System health status has not been reported yet.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={refreshing}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-[#102D50] transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  <span>{refreshing ? 'Checking...' : 'Check health'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <Server size={12} aria-hidden="true" />
                    Application
                  </span>
                  <strong className="mt-1 block truncate text-xs font-bold text-[#102D50] dark:text-slate-100">
                    {systemHealth?.service || '—'}
                  </strong>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    API response
                  </span>
                  <strong className="mt-1 block font-mono text-xs font-bold text-[#102D50] dark:text-slate-100 tabular-nums">
                    {systemHealth ? `${systemHealth.checks.api.responseMs} ms` : '—'}
                  </strong>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <Database size={12} aria-hidden="true" />
                    PostgreSQL
                  </span>
                  <strong
                    className={`mt-1 block text-xs font-bold ${
                      systemHealth ? dbStatusTextColor(dbStatus) : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {systemHealth ? dbStatus.replaceAll('_', ' ') : 'UNAVAILABLE'}
                  </strong>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Database latency
                  </span>
                  <strong className="mt-1 block font-mono text-xs font-bold text-[#102D50] dark:text-slate-100 tabular-nums">
                    {systemHealth && systemHealth.checks.database.responseMs !== null
                      ? `${systemHealth.checks.database.responseMs} ms`
                      : '—'}
                  </strong>
                </div>

                <div className="col-span-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 sm:col-span-1 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Process uptime
                  </span>
                  <strong className="mt-1 block font-mono text-xs font-bold text-[#102D50] dark:text-slate-100 tabular-nums">
                    {systemHealth ? formatUptime(systemHealth.uptimeSeconds) : '—'}
                  </strong>
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* Registration & Onboarding Summary (only shown when live API data is returned) */}
      {registrationSummary && (
        <section
          aria-label="Registration and onboarding summary"
          className="portal-panel rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
                User registration &amp; onboarding
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Identity creation, independent approval and portal activation
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/staff/registration')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline dark:text-blue-400 whitespace-nowrap"
              >
                <span>Open registration workspace</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {[
              { label: 'Total records', value: registrationSummary.total, tone: 'text-[#102D50] dark:text-white' },
              { label: 'Pending approval', value: registrationSummary.pendingApproval, tone: 'text-amber-700 dark:text-amber-300' },
              { label: 'Awaiting activation', value: registrationSummary.invitedPendingActivation, tone: 'text-[#1769AA] dark:text-blue-300' },
              { label: 'Activated', value: registrationSummary.activated, tone: 'text-[#047857] dark:text-emerald-300' },
              { label: 'Drafts', value: registrationSummary.drafts, tone: 'text-slate-700 dark:text-slate-200' },
              { label: 'Duplicate alerts', value: registrationSummary.duplicateAlerts, tone: registrationSummary.duplicateAlerts > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </span>
                <strong className={`mt-1 block text-xl font-extrabold tabular-nums ${item.tone}`}>
                  {formatNumber(item.value)}
                </strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Administration Workspaces Quick Access */}
      {onNavigate && (
        <section
          aria-label="Administration workspaces"
          className="space-y-3"
        >
          <div className="px-0.5">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
              Administration workspaces
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Direct shortcuts into existing institutional governance tools
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              {
                title: 'Users & RBAC',
                desc: 'Provision accounts, assign roles and manage permissions.',
                path: '/staff/admin/users',
                icon: Users,
              },
              {
                title: 'Campuses & departments',
                desc: 'Manage institutional locations and department records.',
                path: '/staff/admin/campuses',
                icon: Building2,
              },
              {
                title: 'Registration & onboarding',
                desc: 'Register students, staff, parents and external users.',
                path: '/staff/registration',
                icon: UserPlus,
              },
              {
                title: 'Governance workflows',
                desc: 'Review requests and record approval decisions.',
                path: '/staff/admin/approvals',
                icon: FileCheck2,
              },
              {
                title: 'Governance audit',
                desc: 'Review recorded institutional administration activity.',
                path: '/staff/admin/audit',
                icon: FolderKanban,
              },
              {
                title: 'Website media library',
                desc: 'Browse and govern approved institutional media assets.',
                path: '/staff/website/media',
                icon: ImageIcon,
              },
            ].map((workspace) => {
              const Icon = workspace.icon;
              return (
                <button
                  key={workspace.path}
                  type="button"
                  onClick={() => onNavigate(workspace.path)}
                  className="portal-card flex w-full items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-[#1769AA]/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500/60"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1769AA] dark:bg-blue-950/60 dark:text-blue-300">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block text-xs font-bold text-[#102D50] dark:text-slate-100">
                      {workspace.title}
                    </strong>
                    <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {workspace.desc}
                    </span>
                  </div>
                  <ArrowRight
                    size={15}
                    className="shrink-0 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main 2-column Bento: Recent Activity & My Tasks */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <article className="portal-panel flex flex-col rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
                Recent activity
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Latest auditable changes visible to your account
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/staff/admin/audit')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline dark:text-blue-400 whitespace-nowrap"
              >
                <span>View All</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {summary.recentActivities.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-10 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Activity size={18} aria-hidden="true" />
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No recent activity is available for your scope.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 px-5 dark:divide-slate-800">
              {summary.recentActivities.map((item) => (
                <article key={item.id} className="flex items-start gap-3 py-3.5">
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300"
                    aria-hidden="true"
                  >
                    <ShieldCheck size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block text-xs font-bold text-[#102D50] dark:text-slate-100">
                      {item.action.replaceAll('_', ' ')}
                    </strong>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 break-words">
                      {item.description}
                    </p>
                    <time
                      dateTime={item.createdAt}
                      className="mt-1 block font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums"
                    >
                      {formatDate(item.createdAt)}
                    </time>
                  </div>
                </article>
              ))}
            </div>
          )}
        </article>

        <article className="portal-panel flex flex-col rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
                My tasks
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Tasks assigned to you or your role
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/staff/tasks')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline dark:text-blue-400 whitespace-nowrap"
              >
                <span>Open Tasks</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {tasks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-10 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300">
                <CheckCircle2 size={18} aria-hidden="true" />
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You have no assigned tasks to display.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 px-5 dark:divide-slate-800">
              {tasks.map((task) => (
                <article
                  key={task.id}
                  className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-start"
                >
                  <div className="min-w-0 flex-1">
                    <strong className="block text-xs font-bold text-[#102D50] dark:text-slate-100">
                      {task.title}
                    </strong>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 break-words">
                      {task.description}
                    </p>
                    {task.dueAt && (
                      <time
                        dateTime={task.dueAt}
                        className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums"
                      >
                        <CalendarDays size={12} aria-hidden="true" />
                        <span>Due {formatDate(task.dueAt)}</span>
                      </time>
                    )}
                  </div>
                  <span
                    className={`w-fit shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${taskStatusClasses(
                      task.status
                    )}`}
                  >
                    {task.status.replaceAll('_', ' ')}
                  </span>
                </article>
              ))}
            </div>
          )}
        </article>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>{staffSummary?.staff.campus || summary.campusScope || 'Campus not specified'}</span>
        <span>{staffSummary?.staff.department || 'Administration'}</span>
        <span className="font-semibold tracking-wider text-[#102D50]/70 dark:text-slate-400">
          {refreshing ? 'REFRESHING DATA...' : 'AUTO-REFRESH EVERY 60S · LEARN · INNOVATE · SUCCEED'}
        </span>
      </footer>
    </main>
  );
}
