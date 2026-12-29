import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { StaffButton } from '../components/StaffDashboardUI';
import { formatBytes } from './cmsMediaApi';
import { cmsPublishingApi, type CmsAnalyticsData } from './cmsPublishingApi';

interface CmsAnalyticsSeoPanelProps {
  canApprove: boolean;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function CmsAnalyticsSeoPanel({
  canApprove,
  onNotice,
  onError,
}: CmsAnalyticsSeoPanelProps) {
  const [data, setData] = useState<CmsAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setData(await cmsPublishingApi.getAnalytics());
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load CMS analytics.');
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportBackup = async () => {
    try {
      setExporting(true);
      await cmsPublishingApi.downloadBackup();
      onNotice('Downloaded sanitized CMS JSON backup snapshot.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to export backup.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#102D50] dark:text-white">
            CMS Analytics, SEO Health, Security &amp; Backup
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live metrics computed from stored pages, publications, media files, and sharing records.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StaffButton variant="secondary" onClick={loadAnalytics}>
            <RefreshCw size={14} /> Refresh
          </StaffButton>
          {canApprove && (
            <StaffButton disabled={exporting} onClick={handleExportBackup}>
              <Download size={14} /> {exporting ? 'Exporting...' : 'Export JSON Backup'}
            </StaffButton>
          )}
        </div>
      </div>

      {loading || !data ? (
        <div className="py-10 text-center text-xs text-slate-500">Loading CMS analytics...</div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Website Pages</div>
              <div className="mt-1 text-2xl font-bold text-[#102D50] dark:text-white tabular-nums">{data.pagesCount}</div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">{data.publishedPagesCount} published · {data.navItemsCount} nav links</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">News, Videos &amp; Events</div>
              <div className="mt-1 text-2xl font-bold text-[#102D50] dark:text-white tabular-nums">{data.contentCount}</div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">{data.publishedContentCount} published · {data.sharesCount} shares logged</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Digital Library</div>
              <div className="mt-1 text-2xl font-bold text-[#102D50] dark:text-white tabular-nums">{data.libraryCount}</div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">{data.publishedLibraryCount} published · {data.pendingQueueCount} in queue</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Private Media Storage</div>
              <div className="mt-1 text-2xl font-bold text-[#102D50] dark:text-white tabular-nums">{formatBytes(data.media.totalBytes)}</div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">{data.media.totalAssets} files · {data.media.totalViews} views</div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white">SEO Metadata Audit</h3>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {data.seoHealth.issuesCount} issue(s) / {data.seoHealth.totalChecked} checked
                </span>
              </div>
              {data.seoHealth.issues.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-emerald-900 dark:text-emerald-200 font-medium">
                  All checked pages, content entries, and library publications have SEO titles and descriptions populated.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {data.seoHealth.issues.map((issue) => (
                    <div key={`${issue.entityKind}-${issue.id}-${issue.issue}`} className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-2">
                      <span className="font-bold text-[#102D50] dark:text-white">{issue.title}</span>
                      <span className="ml-2 text-amber-800 dark:text-amber-200">({issue.entityKind}: {issue.issue})</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white">Security &amp; Backup Posture</h3>
              </div>
              <div className="space-y-2">
                {data.securityControls.map((ctrl) => (
                  <div key={ctrl.label} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#102D50] dark:text-white">{ctrl.label}</span>
                      <span className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">{ctrl.status}</span>
                    </div>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">{ctrl.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
