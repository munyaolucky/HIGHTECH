import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle,
  Clock,
  Command,
  Download,
  FileSpreadsheet,
  HelpCircle,
  KeyRound,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  createDefaultPlatformSystemConfig,
  type NavNode,
  type PlatformSystemConfig,
} from '../../config/navigationTree';
import type { StaffUserAccount } from '../../config/staff-navigation';
import { buildSafeCsv } from '../../services/qualityDocsReportsService';
import {
  StaffButton,
  StaffPageHeader,
  StaffSearchToolbar,
  StaffStatusTag,
} from './components/StaffDashboardUI';

// ---------------------------------------------------------------------------
// 1. INSTITUTIONAL CALENDAR VIEW (/staff/calendar)
// ---------------------------------------------------------------------------
export function StaffCalendarView({
  onNavigate,
  onBack,
}: {
  onNavigate: (path: string) => void;
  onBack: () => void;
}) {
  const [items, setItems] = useState<
    Array<{
      id: string;
      title: string;
      date: string;
      category: 'EVENT' | 'EXAM' | 'TASK';
      location: string;
      status: string;
      targetPath: string;
    }>
  >([]);
  const [filter, setFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/portal/navigation/calendar-feed', { credentials: 'include' })
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: typeof items }) => {
        if (active && json.success && Array.isArray(json.data)) {
          setItems(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (it) =>
        (filter === 'ALL' || it.category === filter) &&
        (!q ||
          it.title.toLowerCase().includes(q) ||
          it.location.toLowerCase().includes(q) ||
          it.date.includes(q))
    );
  }, [items, filter, search]);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Institutional Calendar & Deadlines"
        description="Unified schedule of upcoming college events, examination sittings, and assigned task deadlines."
        breadcrumb="My Workspace / Calendar"
        actions={
          <StaffButton variant="secondary" onClick={onBack}>
            Back to Dashboard
          </StaffButton>
        }
      />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <StaffSearchToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Search events, exam units, or due dates..."
          filterOptions={['ALL', 'EVENT', 'EXAM', 'TASK']}
          activeFilter={filter}
          onFilterChange={setFilter}
        />

        {loading ? (
          <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading institutional calendar feed...
          </p>
        ) : visible.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No scheduled events, examinations, or task deadlines match this filter.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((ev) => (
              <div
                key={ev.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="rounded-xl bg-[#eef4fd] dark:bg-slate-800 px-3 py-2 text-center shrink-0">
                    <div className="font-mono text-xs font-bold text-[#102D50] dark:text-blue-300 tabular-nums">
                      {ev.date}
                    </div>
                    <div className="text-[10px] font-semibold text-[#1769AA] dark:text-slate-400">
                      {ev.category}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {ev.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {ev.location}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StaffStatusTag status={ev.status} />
                  <StaffButton variant="secondary" onClick={() => onNavigate(ev.targetPath)}>
                    <span>Open</span>
                    <ArrowRight size={13} />
                  </StaffButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. UNIFIED PENDING APPROVALS HUB (/staff/approvals)
// ---------------------------------------------------------------------------
export function StaffApprovalsView({
  onNavigate,
  onBack,
}: {
  onNavigate: (path: string) => void;
  onBack: () => void;
}) {
  const [approvals, setApprovals] = useState<
    Array<{
      id: string;
      type: string;
      title: string;
      requester: string;
      submittedAt: string;
      status: string;
      targetPath: string;
    }>
  >([]);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/portal/navigation/approvals-feed', { credentials: 'include' })
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: typeof approvals }) => {
        if (active && json.success && Array.isArray(json.data)) {
          setApprovals(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return approvals.filter(
      (a) =>
        (filter === 'ALL' || a.type === filter) &&
        (!q || a.title.toLowerCase().includes(q) || a.requester.toLowerCase().includes(q))
    );
  }, [approvals, filter, search]);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Role Approvals Queue"
        description="Pending approvals strictly scoped to your institutional role and separation-of-duties boundary."
        breadcrumb="My Workspace / Approvals"
        actions={
          <StaffButton variant="secondary" onClick={onBack}>
            Back to Dashboard
          </StaffButton>
        }
      />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <StaffSearchToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Filter pending approvals..."
          filterOptions={['ALL', 'WORKFLOW', 'DOCUMENT', 'REGISTRATION', 'HR_LEAVE', 'FINANCE_REFUND']}
          activeFilter={filter}
          onFilterChange={setFilter}
        />

        {loading ? (
          <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Checking authorized approval queues...
          </p>
        ) : visible.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <CheckCircle size={28} className="mx-auto text-emerald-600 dark:text-emerald-400" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No pending items require your approval right now.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Items from outside your role boundary are automatically excluded.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-[#1769AA] dark:text-blue-300">
                      {item.type.replaceAll('_', ' ')}
                    </span>
                    <StaffStatusTag status={item.status} />
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Requester: {item.requester} · Submitted{' '}
                    <span className="font-mono tabular-nums">{item.submittedAt.slice(0, 10)}</span>
                  </p>
                </div>
                <StaffButton onClick={() => onNavigate(item.targetPath)}>
                  <span>Review &amp; Decide</span>
                  <ArrowRight size={14} />
                </StaffButton>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. PERSONAL ACTIVITY & SECURITY TIMELINE (/staff/activity)
// ---------------------------------------------------------------------------
export function StaffActivityView({
  user,
  onBack,
}: {
  user: StaffUserAccount;
  onBack: () => void;
}) {
  const [events, setEvents] = useState<
    Array<{
      id: string;
      source: string;
      title: string;
      detail: string;
      severity: string;
      timestampIso: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/portal/my-capabilities', { credentials: 'include' })
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: { liveEvents?: typeof events } }) => {
        if (active && json.success && Array.isArray(json.data?.liveEvents)) {
          setEvents(json.data.liveEvents);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Activity & Security History"
        description={`Session logins, security verifications, and operational audit trail for ${user.fullName}.`}
        breadcrumb="My Workspace / Activity History"
        actions={
          <StaffButton variant="secondary" onClick={onBack}>
            Back to Dashboard
          </StaffButton>
        }
      />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Activity size={17} /> Recent Account Events
          </h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {events.length} entries
          </span>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading account activity log...
          </p>
        ) : events.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No account login or operational audit entries recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {events.map((ev) => (
              <div key={ev.id} className="py-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-[#1769AA] dark:text-blue-300">
                      {ev.source}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      {ev.title}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{ev.detail}</p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  <Clock size={12} /> {ev.timestampIso.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. AUTHORIZED REPORTS DIRECTORY (/staff/reports)
// ---------------------------------------------------------------------------
export function StaffReportsView({
  user,
  permittedItems,
  onNavigate,
  onBack,
}: {
  user: StaffUserAccount;
  permittedItems: NavNode[];
  onNavigate: (path: string) => void;
  onBack: () => void;
}) {
  const [notice, setNotice] = useState<string | null>(null);

  const reportNodes = useMemo(
    () =>
      permittedItems.filter(
        (n) =>
          n.group === 'reports' ||
          n.path.includes('analytics') ||
          n.path.includes('audit') ||
          n.path.includes('quality')
      ),
    [permittedItems]
  );

  function downloadAuthorizedMenuCsv() {
    const csv = buildSafeCsv(
      ['Module', 'Route', 'Group', 'Description'],
      reportNodes.map((n) => [n.label, n.path, n.group, n.description])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hitech-authorized-reports-${user.role.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Exported authorized report directory CSV with formula-injection protection.');
  }

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Authorized Reports & Analytics Centre"
        description={`Reports and compliance exports accessible under ${user.roleTitle}.`}
        breadcrumb="Reports & Analytics"
        actions={
          <div className="flex flex-wrap gap-2">
            <StaffButton variant="secondary" onClick={downloadAuthorizedMenuCsv}>
              <Download size={15} /> Export Catalogue (CSV)
            </StaffButton>
            <StaffButton variant="secondary" onClick={onBack}>
              Back to Dashboard
            </StaffButton>
          </div>
        }
      />

      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {reportNodes.map((node) => (
          <div
            key={node.path}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#1769AA] dark:text-blue-400">
                <FileSpreadsheet size={15} />
                <span>{node.group.toUpperCase()}</span>
              </div>
              <h3 className="mt-2 text-base font-bold text-[#102D50] dark:text-white">
                {node.label}
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{node.description}</p>
            </div>
            <StaffButton onClick={() => onNavigate(node.path)}>
              <span>Open Report Workspace</span>
              <ArrowRight size={14} />
            </StaffButton>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. HELP CENTRE & SHORTCUTS (/staff/help)
// ---------------------------------------------------------------------------
export function StaffHelpCentreView({
  user,
  onNavigate,
  onBack,
}: {
  user: StaffUserAccount;
  onNavigate: (path: string) => void;
  onBack: () => void;
}) {
  const [search, setSearch] = useState('');

  const guides = useMemo(
    () => [
      {
        title: 'Quick Navigation & Command Palette',
        detail:
          'Press Ctrl+K (or Cmd+K on Mac) anywhere in the portal to search authorized modules, pinned favorites, recently visited pages, and toggle dark mode.',
      },
      {
        title: 'Pinning Favorites & Personalizing Widgets',
        detail:
          'Click the star icon beside any sidebar menu item to pin it under Pinned Favorites. Use Account Settings → Workspace Settings to adjust sidebar width, density, language, and dashboard widgets.',
      },
      {
        title: 'Session Security & Expiry Warnings',
        detail:
          'When your institutional session approaches timeout, a banner appears at the top of the workspace with an Extend Session control so work is never lost.',
      },
      {
        title: `Role Boundary for ${user.roleTitle}`,
        detail: `Your active scope covers: ${user.dataScopeSummary}. Protected modules outside your role are restricted both in navigation and server APIs.`,
      },
    ],
    [user]
  );

  const visibleGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guides.filter(
      (g) => !q || g.title.toLowerCase().includes(q) || g.detail.toLowerCase().includes(q)
    );
  }, [guides, search]);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Help Centre & Keyboard Guide"
        description="Operational documentation, navigation shortcuts, and escalation to ICT Support."
        breadcrumb="Help & Support / Help Centre"
        actions={
          <div className="flex flex-wrap gap-2">
            <StaffButton onClick={() => onNavigate('/staff/support')}>
              Open Support Tickets
            </StaffButton>
            <StaffButton variant="secondary" onClick={onBack}>
              Back to Dashboard
            </StaffButton>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <HelpCircle size={17} /> Portal User Guides
          </h2>
          <StaffSearchToolbar
            search={search}
            onSearch={setSearch}
            placeholder="Search help articles..."
          />
          <div className="space-y-3">
            {visibleGuides.map((g) => (
              <div
                key={g.title}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4"
              >
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white">{g.title}</h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {g.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Command size={17} /> Keyboard Shortcuts
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {[
              ['Ctrl+K / Cmd+K', 'Open global Command Palette'],
              ['↑ / ↓', 'Move focus between menu items or palette matches'],
              ['Enter', 'Open highlighted workspace or module'],
              ['Esc', 'Close modals, dropdowns, and mobile search'],
            ].map(([keys, desc]) => (
              <div key={keys} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">{desc}</span>
                <kbd className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-1 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  {keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. PLATFORM SYSTEM GOVERNANCE PANEL (embedded in /staff/admin/platform)
// ---------------------------------------------------------------------------
export function PlatformGovernancePanel({
  canEdit,
  onSaved,
}: {
  canEdit: boolean;
  onSaved?: () => void;
}) {
  const [config, setConfig] = useState<PlatformSystemConfig>(() =>
    createDefaultPlatformSystemConfig()
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/portal/navigation/system-config', { credentials: 'include' })
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: { config?: PlatformSystemConfig } }) => {
        if (json.success && json.data?.config) {
          setConfig(json.data.config);
        }
      })
      .catch(() => {});
  }, []);

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/portal/navigation/system-config', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: PlatformSystemConfig;
        error?: string;
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error ?? 'Unable to save platform governance policy.');
      }
      setConfig(json.data);
      setFeedback('Platform governance policy updated and recorded in audit trail.');
      onSaved?.();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save platform settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Sliders size={17} /> Platform Security, Retention &amp; Feature Flags
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Super Administrator &amp; Administrator governance controls with automatic audit logging.
          </p>
        </div>
        {canEdit && (
          <StaffButton disabled={saving} onClick={() => void handleSave()}>
            <Save size={15} /> {saving ? 'Saving...' : 'Save Platform Policy'}
          </StaffButton>
        )}
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5 text-xs font-semibold text-[#102D50] dark:text-blue-200">
          {feedback}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldAlert size={14} className="text-amber-600" /> Maintenance Mode
            </span>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={config.maintenanceMode}
              onChange={(e) =>
                setConfig((c) => ({ ...c, maintenanceMode: e.target.checked }))
              }
              className="h-4 w-4 accent-[#1769AA]"
            />
          </div>
          <input
            type="text"
            disabled={!canEdit}
            value={config.maintenanceMessage}
            onChange={(e) =>
              setConfig((c) => ({ ...c, maintenanceMessage: e.target.value }))
            }
            placeholder="Banner message when maintenance mode is active"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <label className="block text-xs font-bold text-slate-900 dark:text-white">
            Session Timeout (Minutes)
            <input
              type="number"
              min={15}
              max={1440}
              disabled={!canEdit}
              value={config.sessionTimeoutMinutes}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  sessionTimeoutMinutes: Number(e.target.value || 720),
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Expiry Warning Threshold (Min):{' '}
            <input
              type="number"
              min={2}
              max={60}
              disabled={!canEdit}
              value={config.sessionWarningMinutes}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  sessionWarningMinutes: Number(e.target.value || 15),
                }))
              }
              className="ml-1 w-16 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs tabular-nums"
            />
          </label>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <label className="block text-xs font-bold text-slate-900 dark:text-white">
            Audit &amp; ODPC Retention Policy (Days)
            <input
              type="number"
              min={365}
              max={36500}
              disabled={!canEdit}
              value={config.dataRetentionDays}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  dataRetentionDays: Number(e.target.value || 2555),
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 pt-1">
            <span className="inline-flex items-center gap-1 font-medium">
              <KeyRound size={13} /> Require MFA for Privileged Roles
            </span>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={config.mfaRequiredForPrivileged}
              onChange={(e) =>
                setConfig((c) => ({ ...c, mfaRequiredForPrivileged: e.target.checked }))
              }
              className="h-4 w-4 accent-[#1769AA]"
            />
          </label>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-[#1769AA] dark:text-blue-400" /> Feature Flags
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['commandPalette', 'Global Command Palette (Ctrl+K)'],
              ['mpesaAutoReconcile', 'M-Pesa Daraja Auto-Reconciliation'],
              ['aiAssessmentStudio', 'Skills & Rubrics Assessment Studio'],
              ['selfRegistration', 'Public Self-Registration Workflows'],
              ['multiLanguageSwahili', 'Kiswahili (SW) Navigation Labels'],
              ['examPdfWatermarking', 'Exam Script Cryptographic Watermark'],
            ] as const
          ).map(([flagKey, label]) => (
            <label
              key={flagKey}
              className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={config.featureFlags[flagKey]}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    featureFlags: {
                      ...c.featureFlags,
                      [flagKey]: e.target.checked,
                    },
                  }))
                }
                className="h-4 w-4 accent-[#1769AA]"
              />
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}
