import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Network,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  ALL_INSTITUTIONAL_ROLES,
  getInstitutionalRole,
} from '../../config/institutional-role-matrix';
import {
  createDefaultNavigationAdminConfig,
  MASTER_NAV_NODES,
  NAV_GROUPS,
  type NavGroupId,
  type NavigationAdminConfig,
  type NavigationAuditRecord,
} from '../../config/navigationTree';
import { ALL_STAFF_ROLES, STAFF_ACCOUNTS, type StaffRole, type StaffUserAccount } from '../../config/staff-navigation';
import {
  StaffButton,
  StaffPageHeader,
  StaffSearchToolbar,
} from './components/StaffDashboardUI';

export default function StaffAdminNavigationPage({
  user,
  onSaved,
  onBack,
}: {
  user: StaffUserAccount;
  onSaved?: () => void;
  onBack: () => void;
}) {
  const [config, setConfig] = useState<NavigationAdminConfig>(() =>
    createDefaultNavigationAdminConfig()
  );
  const [auditLogs, setAuditLogs] = useState<NavigationAuditRecord[]>([]);
  const [selectedRole, setSelectedRole] = useState<string>('ADMIN');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAdminConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/portal/navigation/admin', { credentials: 'include' });
      const json = (await res.json()) as {
        success?: boolean;
        data?: { config: NavigationAdminConfig; auditLogs: NavigationAuditRecord[] };
        error?: string;
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error ?? 'Unable to load menu administration settings.');
      }
      setConfig(json.data.config);
      setAuditLogs(json.data.auditLogs ?? []);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load menu settings.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminConfig();
  }, [loadAdminConfig]);

  const roleOptions = useMemo(() => {
    const staffRoleCodes = new Set<string>(ALL_STAFF_ROLES);
    const extended = ALL_INSTITUTIONAL_ROLES.filter(
      (r) =>
        r.category !== 'STUDENT' &&
        r.category !== 'STAKEHOLDER' &&
        !staffRoleCodes.has(r.code)
    ).map((r) => r.code);
    return [...ALL_STAFF_ROLES, ...extended];
  }, []);

  const disabledForSelected = new Set(config.disabledPathsByRole[selectedRole] ?? []);
  const selectedRoleMatrix = getInstitutionalRole(selectedRole);
  const selectedStaffAcc = STAFF_ACCOUNTS[selectedRole as StaffRole];

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MASTER_NAV_NODES.filter(
      (n) =>
        !q ||
        n.label.toLowerCase().includes(q) ||
        n.path.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q)
    );
  }, [search]);

  function togglePathForRole(path: string) {
    setConfig((curr) => {
      const existing = new Set(curr.disabledPathsByRole[selectedRole] ?? []);
      if (existing.has(path)) {
        existing.delete(path);
      } else {
        existing.add(path);
      }
      return {
        ...curr,
        disabledPathsByRole: {
          ...curr.disabledPathsByRole,
          [selectedRole]: Array.from(existing),
        },
      };
    });
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/portal/navigation/admin', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: { config: NavigationAdminConfig; auditLogs: NavigationAuditRecord[] };
        error?: string;
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error ?? 'Failed to save navigation customization.');
      }
      setConfig(json.data.config);
      setAuditLogs(json.data.auditLogs ?? []);
      setFeedback({
        type: 'ok',
        text: `Saved navigation configuration for ${selectedRole.replaceAll('_', ' ')} and recorded audit entry.`,
      });
      onSaved?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save navigation customization.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Menu & Navigation Administration"
        description={`Customize role menu visibility, labels, grouping, and default landing routes (${user.fullName}).`}
        breadcrumb="Administration / Menu Customization"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StaffButton variant="secondary" onClick={onBack}>
              Back to Dashboard
            </StaffButton>
            <StaffButton
              variant="secondary"
              onClick={() => {
                setConfig(createDefaultNavigationAdminConfig());
                setFeedback({
                  type: 'ok',
                  text: 'Reset draft to institutional defaults. Click Save Changes to apply.',
                });
              }}
            >
              <RotateCcw size={15} /> Reset Defaults
            </StaffButton>
            <StaffButton disabled={saving || loading} onClick={() => void handleSave()}>
              <Save size={15} /> {saving ? 'Saving...' : 'Save Configuration'}
            </StaffButton>
          </div>
        }
      />

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
          }`}
        >
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ROLE SELECTOR & DEFAULT LANDING */}
      <section className="grid gap-4 lg:grid-cols-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Target Institutional Role
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
          >
            {roleOptions.map((roleCode) => (
              <option key={roleCode} value={roleCode}>
                {roleCode.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Default Landing Route for {selectedRole.replaceAll('_', ' ')}
          <select
            value={config.defaultLandingByRole[selectedRole] ?? '/staff/dashboard'}
            onChange={(e) =>
              setConfig((curr) => ({
                ...curr,
                defaultLandingByRole: {
                  ...curr.defaultLandingByRole,
                  [selectedRole]: e.target.value,
                },
              }))
            }
            className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
          >
            {MASTER_NAV_NODES.map((node) => (
              <option key={node.path} value={node.path}>
                {node.label} ({node.path})
              </option>
            ))}
          </select>
        </label>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-[#102D50] dark:text-white">
            <ShieldCheck size={14} className="text-[#1769AA] dark:text-blue-400" />
            <span>{selectedRoleMatrix?.label ?? selectedStaffAcc?.roleTitle ?? selectedRole}</span>
          </div>
          <p className="text-slate-600 dark:text-slate-300">
            {selectedRoleMatrix?.description ?? selectedStaffAcc?.dataScopeSummary ?? 'Server RBAC scope still enforces underlying route permissions.'}
          </p>
        </div>
      </section>

      {/* MENU CUSTOMIZATION TABLE */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <Network size={17} /> Menu Items, Labels &amp; Group Assignment
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Disable or rename sidebar entries per role. Core Admin recovery links remain safeguarded.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {disabledForSelected.size} hidden for {selectedRole}
          </span>
        </div>

        <StaffSearchToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Search menu items by label, path, or description..."
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">Visible for Role</th>
                <th className="py-2.5 pr-3">Route &amp; Permission</th>
                <th className="py-2.5 pr-3">Display Label</th>
                <th className="py-2.5 pr-3">Sidebar Group</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredNodes.map((node) => {
                const isHidden = disabledForSelected.has(node.path);
                const labelVal = config.labelOverrides[node.path] ?? node.label;
                const groupVal = config.groupOverrides[node.path] ?? node.group;
                return (
                  <tr key={node.path} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3">
                      <button
                        type="button"
                        onClick={() => togglePathForRole(node.path)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                          isHidden
                            ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                            : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                        <span>{isHidden ? 'Hidden' : 'Visible'}</span>
                      </button>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-mono text-xs font-semibold text-[#1769AA] dark:text-blue-400">
                        {node.path}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {node.permission
                          ? `Requires ${node.permission}`
                          : node.anyPermissions
                          ? `Any of ${node.anyPermissions.join(', ')}`
                          : 'Shared workspace'}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="text"
                        value={labelVal}
                        aria-label={`Custom label for ${node.path}`}
                        onChange={(e) => {
                          const val = e.target.value;
                          setConfig((curr) => ({
                            ...curr,
                            labelOverrides: {
                              ...curr.labelOverrides,
                              [node.path]: val,
                            },
                          }));
                        }}
                        className="w-full min-w-[180px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <select
                        value={groupVal}
                        aria-label={`Sidebar group for ${node.path}`}
                        onChange={(e) => {
                          const grp = e.target.value as NavGroupId;
                          setConfig((curr) => ({
                            ...curr,
                            groupOverrides: {
                              ...curr.groupOverrides,
                              [node.path]: grp,
                            },
                          }));
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {NAV_GROUPS.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* NAVIGATION AUDIT LOG */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
          <History size={17} /> Navigation Administration Audit Log
        </h2>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No menu customization changes have been logged yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {auditLogs.slice(0, 15).map((entry) => (
              <div key={entry.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {entry.actorName}
                  </span>{' '}
                  <span className="font-mono text-[11px] text-[#1769AA] dark:text-blue-400">
                    ({entry.actorRole})
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">{entry.detail}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {entry.createdAt.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
