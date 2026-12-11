import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface TaskPerformanceDepartmentMetric {
  departmentId: string;
  departmentName: string;
  total: number;
  open: number;
  completed: number;
  overdue: number;
  completionRatePct: number;
  averageTurnaroundHours: number;
}

export interface TaskPerformanceReport {
  total: number;
  openCount?: number;
  completedCount?: number;
  overdueCount: number;
  referralLinkedCount: number;
  completionRatePct?: number;
  onTimeRatePct?: number;
  averageCompletionHours: number;
  statusBreakdown?: Array<{
    status: string;
    label: string;
    count: number;
  }>;
  byDepartment?: TaskPerformanceDepartmentMetric[];
  turnaroundByPriority?: Array<{
    priority: string;
    total: number;
    completed: number;
    overdue: number;
    averageTurnaroundHours: number;
  }>;
  byAssignee: Array<{
    assigneeId: string;
    assigneeName: string;
    total: number;
    open: number;
    overdue: number;
    completed: number;
  }>;
}

interface TaskPerformanceDashboardProps {
  data?: TaskPerformanceReport | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onCreateFirstTask?: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: '#16A34A',
  IN_PROGRESS: '#1769AA',
  SUBMITTED: '#0284C7',
  UNDER_REVIEW: '#7C3AED',
  PENDING: '#64748B',
  URGENT: '#D97706',
  REJECTED: '#DC2626',
  CANCELLED: '#94A3B8',
};

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

function PerformanceTooltip({
  active,
  payload,
  label,
  unit = '',
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  unit?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs shadow-md">
      {label && (
        <p className="mb-1 font-semibold text-[#102D50] dark:text-white">
          {label}
        </p>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div
            key={`${entry.name ?? 'series'}-${idx}`}
            className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300"
          >
            <span>{entry.name}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
              {entry.value}
              {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function shortDeptLabel(name: string): string {
  if (name.length <= 20) return name;
  return `${name.slice(0, 18)}…`;
}

export default function TaskPerformanceDashboard({
  data: externalData,
  loading: externalLoading,
  error: externalError,
  onRetry,
  onCreateFirstTask,
}: TaskPerformanceDashboardProps) {
  const [internalData, setInternalData] = useState<TaskPerformanceReport | null>(null);
  const [internalLoading, setInternalLoading] = useState(externalData === undefined);
  const [internalError, setInternalError] = useState<string | null>(null);
  const [chartsReady, setChartsReady] = useState(false);

  useEffect(() => {
    setChartsReady(true);
  }, []);

  const fetchReport = useCallback(async () => {
    setInternalLoading(true);
    setInternalError(null);
    try {
      const res = await fetch('/api/task-centre/reports/summary', {
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        setInternalError(json?.error || 'Unable to load task performance metrics.');
        return;
      }
      setInternalData(json.data as TaskPerformanceReport);
    } catch {
      setInternalError('Network error loading task performance analytics.');
    } finally {
      setInternalLoading(false);
    }
  }, []);

  useEffect(() => {
    if (externalData === undefined) {
      void fetchReport();
    }
  }, [externalData, fetchReport]);

  const report = externalData !== undefined ? externalData : internalData;
  const isLoading = externalLoading ?? (externalData === undefined ? internalLoading : false);
  const errorMsg = externalError ?? (externalData === undefined ? internalError : null);
  const handleRefresh = onRetry ?? fetchReport;

  if (isLoading && !report) {
    return (
      <section
        aria-label="Task Performance loading"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 w-48 rounded-lg bg-slate-100 dark:bg-slate-800" />
          <div className="h-8 w-24 rounded-lg bg-slate-100 dark:bg-slate-800" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
            />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60" />
          <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60" />
        </div>
      </section>
    );
  }

  if (errorMsg && !report) {
    return (
      <section className="rounded-2xl border border-red-200 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-red-900 dark:text-red-200">
            Task Performance Unavailable
          </h2>
          <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">{errorMsg}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          className="rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-red-800 dark:text-red-200 hover:bg-red-100/70 whitespace-nowrap shrink-0"
        >
          Retry
        </button>
      </section>
    );
  }

  if (!report || report.total === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <BarChart3 size={17} className="text-[#1769AA]" /> Task Performance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Completion rates, departmental workload, and turnaround SLA telemetry.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-8 text-center space-y-2.5">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            No task performance records in this scope yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Completion rates, departmental workload distribution, and turnaround hours will populate automatically once tasks are assigned and updated.
          </p>
          {onCreateFirstTask && (
            <button
              type="button"
              onClick={onCreateFirstTask}
              className="rounded-xl bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#12568E] whitespace-nowrap shrink-0"
            >
              Create First Task
            </button>
          )}
        </div>
      </section>
    );
  }

  const completedCount =
    report.completedCount ??
    (report.statusBreakdown?.find((s) => s.status === 'COMPLETED')?.count ?? 0);
  const completionRatePct =
    report.completionRatePct ??
    (report.total > 0 ? Number(((completedCount / report.total) * 100).toFixed(1)) : 0);
  const onTimeRatePct = report.onTimeRatePct ?? (completedCount > 0 ? 100 : 0);

  const deptRows = (report.byDepartment ?? []).map((dept) => ({
    ...dept,
    shortName: shortDeptLabel(dept.departmentName),
  }));

  const statusData =
    report.statusBreakdown && report.statusBreakdown.length > 0
      ? report.statusBreakdown
      : [{ status: 'PENDING', label: 'Active Queue', count: report.total }];

  const turnaroundData =
    deptRows.length > 0
      ? deptRows.map((d) => ({
          name: d.shortName,
          fullName: d.departmentName,
          avgHours: d.averageTurnaroundHours,
          completed: d.completed,
        }))
      : (report.turnaroundByPriority ?? []).map((p) => ({
          name: p.priority,
          fullName: `${p.priority} Priority`,
          avgHours: p.averageTurnaroundHours,
          completed: p.completed,
        }));

  return (
    <section
      aria-labelledby="task-performance-heading"
      className="portal-panel rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="task-performance-heading"
            className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2"
          >
            <BarChart3 size={17} className="text-[#1769AA]" /> Task Performance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Task completion rates, departmental workload balance, and average turnaround times across your permitted scope.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <RefreshCw size={13} /> Refresh Metrics
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="portal-card-stagger grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="portal-card rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Task Completion Rate</span>
            <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white">
            {completionRatePct}%
          </p>
          <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {completedCount} of {report.total} completed
          </p>
        </div>

        <div className="portal-card rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Avg Turnaround Time</span>
            <Clock size={14} className="text-[#1769AA] dark:text-blue-400" />
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1769AA] dark:text-blue-400">
            {report.averageCompletionHours} hrs
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Creation to verified approval
          </p>
        </div>

        <div className="portal-card rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>On-Time SLA Rate</span>
            <CheckCircle2 size={14} className="text-[#1769AA] dark:text-blue-400" />
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {onTimeRatePct}%
          </p>
          <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {report.referralLinkedCount} referral-linked tasks
          </p>
        </div>

        <div className="portal-card rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Overdue Backlog</span>
            <AlertTriangle
              size={14}
              className={report.overdueCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'}
            />
          </div>
          <p
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
              report.overdueCount > 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-slate-800 dark:text-slate-100'
            }`}
          >
            {report.overdueCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Open items past deadline
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-5 xl:grid-cols-3">
        {/* 1. Completion Rates & Status Breakdown */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              Task Completion Rates
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Workflow distribution across active and completed stages
            </p>
          </div>
          <div className="h-56 w-full">
            {chartsReady ? (
              <ResponsiveContainer width="100%" height={224}>
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {statusData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] || '#1769AA'}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<PerformanceTooltip unit=" tasks" />} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {completionRatePct}% completed ({completedCount}/{report.total})
              </div>
            )}
          </div>
        </div>

        {/* 2. Departmental Workload */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              Departmental Workload
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Open, completed, and overdue volume by department
            </p>
          </div>
          <div className="h-56 w-full">
            {chartsReady && deptRows.length > 0 ? (
              <ResponsiveContainer width="100%" height={224}>
                <BarChart data={deptRows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="shortName" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip content={<PerformanceTooltip unit=" tasks" />} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="open" name="Open" fill="#1769AA" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="overdue" name="Overdue" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                {deptRows.length} department(s) tracked
              </div>
            )}
          </div>
        </div>

        {/* 3. Average Turnaround Times */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              Average Turnaround Times
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Mean completion hours by department
            </p>
          </div>
          <div className="h-56 w-full">
            {chartsReady && turnaroundData.length > 0 ? (
              <ResponsiveContainer width="100%" height={224}>
                <BarChart data={turnaroundData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip content={<PerformanceTooltip unit=" hrs" />} />
                  <Bar
                    dataKey="avgHours"
                    name="Avg Turnaround"
                    fill="#D97706"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Overall mean: {report.averageCompletionHours} hrs
              </div>
            )}
          </div>
        </div>
      </div>

      {/* High-Density Departmental Performance Table */}
      {deptRows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Department</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Total</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Open</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Completed</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Overdue</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Completion %</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Avg Turnaround</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {deptRows.map((dept) => (
                <tr
                  key={dept.departmentId}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                    {dept.departmentName}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {dept.total}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#1769AA] dark:text-blue-400">
                    {dept.open}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {dept.completed}
                  </td>
                  <td
                    className={`px-3.5 py-2.5 text-right font-mono tabular-nums ${
                      dept.overdue > 0
                        ? 'font-bold text-red-700 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {dept.overdue}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold text-[#102D50] dark:text-white">
                    {dept.completionRatePct}%
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {dept.averageTurnaroundHours} hrs
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
