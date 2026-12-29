import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Copy,
  ExternalLink,
  RefreshCw,
  Share2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { StaffButton, StaffStatusTag } from '../components/StaffDashboardUI';
import {
  cmsPublishingApi,
  type CmsProviderReadiness,
  type CmsPublishingQueueItem,
  type CmsShareLogItem,
} from './cmsPublishingApi';

const SHARE_CHANNELS = ['WHATSAPP', 'TELEGRAM', 'EMAIL', 'X', 'LINKEDIN', 'FACEBOOK'] as const;

interface CmsPublishingSharePanelProps {
  canApprove: boolean;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function CmsPublishingSharePanel({
  canApprove,
  onNotice,
  onError,
}: CmsPublishingSharePanelProps) {
  const [queue, setQueue] = useState<CmsPublishingQueueItem[]>([]);
  const [readiness, setReadiness] = useState<CmsProviderReadiness[]>([]);
  const [shareLogs, setShareLogs] = useState<CmsShareLogItem[]>([]);
  const [lastShareUrl, setLastShareUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [shareForm, setShareForm] = useState({
    channel: 'WHATSAPP' as (typeof SHARE_CHANNELS)[number],
    entityTitle: 'HIGHTECH International College — Latest Update',
    targetUrl: '/news',
  });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [q, r, logs] = await Promise.all([
        cmsPublishingApi.getQueue(),
        cmsPublishingApi.getReadiness(),
        cmsPublishingApi.listShareLogs(),
      ]);
      setQueue(q);
      setReadiness(r);
      setShareLogs(logs);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load publishing and sharing hub.');
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleTransition = async (
    item: CmsPublishingQueueItem,
    action: 'APPROVE' | 'REJECT' | 'ARCHIVE',
  ) => {
    try {
      await cmsPublishingApi.transitionEntity({
        entityKind: item.entityKind,
        id: item.id,
        action,
      });
      onNotice(`${action} applied to "${item.title}".`);
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update item status.');
    }
  };

  const handleGenerateShare = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fullTarget = shareForm.targetUrl.startsWith('http')
        ? shareForm.targetUrl
        : `${window.location.origin}${shareForm.targetUrl.startsWith('/') ? '' : '/'}${shareForm.targetUrl}`;
      const log = await cmsPublishingApi.createShare({
        channel: shareForm.channel,
        entityType: 'PAGE',
        entityId: 'manual-share',
        entityTitle: shareForm.entityTitle,
        targetUrl: fullTarget,
      });
      setLastShareUrl(log.shareUrl);
      onNotice(`Generated ${log.channel} share link and recorded audit entry.`);
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to generate share link.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Phase 5: Unified Approval & Scheduling Queue */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">
              Unified Publishing &amp; Scheduling Queue ({queue.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pending editorial approvals and future-scheduled items across Pages, News/Events, Digital Library, and Media Assets.
            </p>
          </div>
          <StaffButton variant="secondary" onClick={loadAll}>
            <RefreshCw size={14} /> Refresh
          </StaffButton>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">Loading publishing queue...</div>
        ) : queue.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-8 text-center text-xs text-slate-500">
            All CMS items are currently clear of pending approval.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-bold">Item</th>
                  <th className="py-2 pr-3 font-bold">Module</th>
                  <th className="py-2 pr-3 font-bold">Status</th>
                  <th className="py-2 pr-3 font-bold">Scheduled For</th>
                  <th className="py-2 pr-3 font-bold">Updated By</th>
                  <th className="py-2 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {queue.map((item) => (
                  <tr key={`${item.entityKind}-${item.id}`}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#102D50] dark:text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-500">{item.visibility}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                      {item.entityKind.replace('_', ' ')} · {item.subType}
                    </td>
                    <td className="py-2.5 pr-3"><StaffStatusTag status={item.status} /></td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                      {item.scheduledPublishAt ? item.scheduledPublishAt.slice(0, 16).replace('T', ' ') : 'Immediate'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{item.updatedByName}</td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                      {canApprove && (
                        <>
                          <button type="button" onClick={() => handleTransition(item, 'APPROVE')} className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"><CheckCircle2 size={12} className="inline mr-0.5" />Approve</button>
                          <button type="button" onClick={() => handleTransition(item, 'REJECT')} className="text-amber-700 dark:text-amber-400 font-semibold hover:underline"><XCircle size={12} className="inline mr-0.5" />Return</button>
                          <button type="button" onClick={() => handleTransition(item, 'ARCHIVE')} className="text-slate-600 dark:text-slate-400 font-semibold hover:underline"><Archive size={12} className="inline mr-0.5" />Archive</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Phase 6: Provider Readiness & Social Sharing */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#1769AA]" />
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">
              Channel Integration Readiness
            </h2>
          </div>
          <div className="space-y-2.5">
            {readiness.map((row) => (
              <div key={row.channel} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#102D50] dark:text-white">{row.label}</span>
                  <span className={`font-semibold ${row.configured ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {row.configured ? 'Ready' : 'Not Configured'}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{row.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Share2 size={16} className="text-[#1769AA]" />
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">
              Generate Safe Share Link
            </h2>
          </div>
          <form onSubmit={handleGenerateShare} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Channel</span>
                <select value={shareForm.channel} onChange={(e) => setShareForm({ ...shareForm, channel: e.target.value as (typeof SHARE_CHANNELS)[number] })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white">
                  {SHARE_CHANNELS.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Target Path or URL</span>
                <input required type="text" value={shareForm.targetUrl} onChange={(e) => setShareForm({ ...shareForm, targetUrl: e.target.value })} placeholder="/news or https://..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-white" />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Message Title</span>
              <input required type="text" value={shareForm.entityTitle} onChange={(e) => setShareForm({ ...shareForm, entityTitle: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
            </label>
            <StaffButton type="submit"><Share2 size={14} /> Generate &amp; Log Share Link</StaffButton>
          </form>

          {lastShareUrl && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-3 space-y-2">
              <div className="font-mono text-[11px] break-all text-emerald-900 dark:text-emerald-200">{lastShareUrl}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(lastShareUrl);
                    onNotice('Copied share link.');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 dark:border-emerald-700 px-2.5 py-1 font-semibold text-emerald-900 dark:text-emerald-200"
                >
                  <Copy size={12} /> Copy
                </button>
                <a
                  href={lastShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                >
                  <ExternalLink size={12} /> Open
                </a>
              </div>
            </div>
          )}

          {shareLogs.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1.5">
              <div className="font-bold text-slate-600 dark:text-slate-300">Recent Share History</div>
              {shareLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="truncate"><strong className="text-[#102D50] dark:text-white">{log.channel}</strong> · {log.entityTitle}</span>
                  <span className="text-slate-400 tabular-nums whitespace-nowrap">{log.createdAt.slice(0, 16).replace('T', ' ')}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
