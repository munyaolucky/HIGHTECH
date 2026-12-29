import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { StaffButton } from '../components/StaffDashboardUI';
import { cmsMediaApi, type CmsAuditLogItem } from './cmsMediaApi';

const ENTITY_OPTIONS = [
  { id: 'ALL', label: 'All CMS Areas' },
  { id: 'MEDIA_ASSET', label: 'Media Assets' },
  { id: 'MEDIA_FOLDER', label: 'Media Folders' },
  { id: 'HOMEPAGE', label: 'Homepage & Banners' },
  { id: 'STAFF_PROFILE', label: 'Staff Profiles' },
  { id: 'DEPARTMENT', label: 'Departments' },
  { id: 'NEWSLETTER', label: 'Newsletter' },
];

interface CmsAuditLogsPanelProps {
  onError: (message: string) => void;
}

export default function CmsAuditLogsPanel({ onError }: CmsAuditLogsPanelProps) {
  const [logs, setLogs] = useState<CmsAuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cmsMediaApi.listAuditLogs({
        entityType,
        q: searchQ.trim() || undefined,
        limit: 120,
      });
      setLogs(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load CMS audit logs.');
    } finally {
      setLoading(false);
    }
  }, [entityType, searchQ, onError]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#102D50] dark:text-white">
            CMS Editorial &amp; Upload Audit Logs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tracks uploads, blocked files, version replacements, approvals, publications, and page updates.
          </p>
        </div>
        <StaffButton variant="secondary" onClick={loadLogs}>
          <RefreshCw size={14} /> Refresh
        </StaffButton>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search actor, file, action, or detail..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 py-2 pl-8 pr-3 text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
        >
          {ENTITY_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500">Loading audit logs...</div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-10 text-center text-xs text-slate-500">
          No audit entries match your current filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 pr-3 font-bold">Time</th>
                <th className="py-2.5 pr-3 font-bold">Area</th>
                <th className="py-2.5 pr-3 font-bold">Action</th>
                <th className="py-2.5 pr-3 font-bold">Item</th>
                <th className="py-2.5 pr-3 font-bold">Actor</th>
                <th className="py-2.5 font-bold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-[11px] text-slate-500 tabular-nums">
                    {log.createdAt.slice(0, 16).replace('T', ' ')}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                    {log.entityType.replace(/_/g, ' ')}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-[11px] font-semibold text-[#1769AA] dark:text-sky-400">
                    {log.action}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-[#102D50] dark:text-white">
                    {log.entityLabel}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {log.actorName} <span className="text-slate-400">({log.actorRole})</span>
                  </td>
                  <td className="py-2.5 text-slate-600 dark:text-slate-300 max-w-md">
                    {log.detail}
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
