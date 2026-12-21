import React, { useCallback, useEffect, useState } from 'react';
import { Download, Mail, RefreshCw, Search, Trash2 } from 'lucide-react';
import { websiteApi } from '../../website/website-api';
import { StaffButton } from '../components/StaffDashboardUI';

interface NewsletterSubscriberItem {
  id: string;
  email: string;
  source: string;
  status: 'ACTIVE';
  subscribedAt: string;
}

interface NewsletterSubscribersPanelProps {
  canManage: boolean;
  onNotice?: (message: string) => void;
  onError?: (message: string) => void;
  onCountChange?: (total: number) => void;
}

export default function NewsletterSubscribersPanel({
  canManage,
  onNotice,
  onError,
  onCountChange,
}: NewsletterSubscribersPanelProps) {
  const [items, setItems] = useState<NewsletterSubscriberItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadSubscribers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await websiteApi.listNewsletterSubscribers(search.trim() || undefined);
      setItems(data.items);
      setTotal(data.total);
      onCountChange?.(data.total);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to load newsletter subscribers.');
    } finally {
      setLoading(false);
    }
  }, [search, onCountChange, onError]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSubscribers();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadSubscribers]);

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      await websiteApi.exportNewsletterCsv();
      onNotice?.('Exported newsletter subscribers CSV.');
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to export newsletter CSV.');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (item: NewsletterSubscriberItem) => {
    try {
      setDeletingId(item.id);
      await websiteApi.deleteNewsletterSubscriber(item.id);
      setConfirmDeleteId(null);
      onNotice?.(`Removed ${item.email} from newsletter subscribers.`);
      await loadSubscribers();
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to remove subscriber.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#153b70] dark:text-blue-400" />
            <span>Newsletter Subscribers ({total})</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Visitors who opted in via the public website footer. Exporting and removing entries requires CMS approval permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StaffButton variant="secondary" onClick={() => void loadSubscribers()} disabled={loading}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </StaffButton>
          {canManage && (
            <StaffButton
              variant="secondary"
              onClick={() => void handleExportCsv()}
              disabled={exporting || total === 0}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
            </StaffButton>
          )}
        </div>
      </div>

      {!canManage && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
          You have read-only access to the subscriber directory. CSV export and subscriber removal require website content approval permissions.
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by email or source..."
          aria-label="Search newsletter subscribers"
          className="min-h-[40px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#153b70]"
        />
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500">
          Loading newsletter subscribers...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-8 text-center space-y-2">
          <Mail className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-bold text-[#102D50] dark:text-white">
            {search.trim() ? 'No matching subscribers found' : 'No newsletter subscribers yet'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {search.trim()
              ? 'Try clearing your search filter.'
              : 'Subscribers will appear here automatically as visitors sign up from the website footer.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 pr-3 font-bold">Email Address</th>
                <th className="py-3 pr-3 font-bold">Source</th>
                <th className="py-3 pr-3 font-bold">Status</th>
                <th className="py-3 pr-3 font-bold">Subscribed</th>
                {canManage && <th className="py-3 font-bold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((sub) => (
                <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-3 font-semibold text-[#102D50] dark:text-white">
                    {sub.email}
                  </td>
                  <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">
                    {sub.source}
                  </td>
                  <td className="py-3 pr-3">
                    <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                      {sub.status}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-slate-500 dark:text-slate-400 tabular-nums">
                    {sub.subscribedAt.slice(0, 16).replace('T', ' ')}
                  </td>
                  {canManage && (
                    <td className="py-3 text-right">
                      {confirmDeleteId === sub.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingId === sub.id}
                            onClick={() => void handleDelete(sub)}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {deletingId === sub.id ? 'Removing...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(sub.id)}
                          aria-label={`Remove ${sub.email}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
