import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  cmsMediaApi,
  type CmsMediaAssociationEntityType,
  type CmsMediaAssociationItem,
} from './cmsMediaApi';

const ENTITY_TYPE_OPTIONS: Array<{ value: CmsMediaAssociationEntityType; label: string }> = [
  { value: 'DEPARTMENT', label: 'Department' },
  { value: 'PROGRAMME', label: 'Programme' },
  { value: 'EVENT', label: 'Event' },
  { value: 'NEWS', label: 'News' },
  { value: 'ANNOUNCEMENT', label: 'Announcement' },
  { value: 'PAGE', label: 'Website Page' },
];

export interface MediaUsagePanelProps {
  mediaId: string;
  initialItems?: CmsMediaAssociationItem[] | null;
  onNotice?: (message: string) => void;
}

export default function MediaUsagePanel({
  mediaId,
  initialItems = null,
  onNotice,
}: MediaUsagePanelProps) {
  const [items, setItems] = useState<CmsMediaAssociationItem[]>(initialItems ?? []);
  const [loading, setLoading] = useState(initialItems === null);
  const [error, setError] = useState('');
  const [confirmDetachId, setConfirmDetachId] = useState<string | null>(null);
  const [detachingId, setDetachingId] = useState<string | null>(null);

  // Inline attach form
  const [showAttachForm, setShowAttachForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [entityType, setEntityType] = useState<CmsMediaAssociationEntityType>('PAGE');
  const [entityId, setEntityId] = useState('');
  const [usage, setUsage] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await cmsMediaApi.listAssociations(mediaId);
      setItems(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load media usage records.');
    } finally {
      setLoading(false);
    }
  }, [mediaId]);

  useEffect(() => {
    if (initialItems !== null) return;
    void load();
  }, [initialItems, load]);

  const handleDetach = async (associationId: string) => {
    setDetachingId(associationId);
    setError('');
    try {
      await cmsMediaApi.removeAssociation(associationId);
      setConfirmDetachId(null);
      setItems((prev) => prev.filter((item) => item.id !== associationId));
      onNotice?.('File detached from website content. The original media file was kept.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove association.');
    } finally {
      setDetachingId(null);
    }
  };

  const handleAttach = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!entityId.trim() || !usage.trim()) {
      setError('Enter both a target content identifier and a usage label.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await cmsMediaApi.associate({
        mediaId,
        entityType,
        entityId: entityId.trim(),
        usage: usage.trim(),
        displayOrder: Number.isFinite(Number(displayOrder)) ? Math.max(0, Math.floor(Number(displayOrder))) : 0,
      });
      setItems((prev) => [created, ...prev]);
      setEntityId('');
      setUsage('');
      setDisplayOrder('0');
      setShowAttachForm(false);
      onNotice?.('Media attached to selected website content.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to attach media.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Where this file is used"
      className="border-t border-slate-200 pt-4 dark:border-slate-800 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#102D50] dark:text-white">
            <Link2 size={15} aria-hidden="true" />
            <span>Where this file is used</span>
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Detaching removes a content link without deleting the original file.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#102D50] hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <RefreshCw size={12} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAttachForm((prev) => !prev)}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#102D50] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1769AA] dark:bg-[#047857] dark:hover:bg-[#059669]"
          >
            <Plus size={12} aria-hidden="true" />
            <span>{showAttachForm ? 'Cancel' : 'Attach to content'}</span>
          </button>
        </div>
      </div>

      {showAttachForm && (
        <form
          onSubmit={handleAttach}
          className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 sm:grid-cols-4 dark:border-slate-700 dark:bg-slate-800/50"
        >
          <select
            aria-label="Content type"
            value={entityType}
            onChange={(e) => setEntityType(e.target.value as CmsMediaAssociationEntityType)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#1769AA] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {ENTITY_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={entityId}
            onChange={(e) => setEntityId(e.target.value)}
            placeholder="Content ID or slug (e.g. ict)"
            required
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1769AA] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <input
            type="text"
            value={usage}
            onChange={(e) => setUsage(e.target.value)}
            placeholder="Usage (e.g. Hero banner)"
            required
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1769AA] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              aria-label="Display order"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className="h-9 w-16 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 tabular-nums focus:border-[#1769AA] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-9 flex-1 rounded-lg bg-[#047857] px-3 text-xs font-semibold text-white hover:bg-[#059669] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Attach'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading usage records...</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
          This file is not attached to any website content yet.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/40 px-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/40">
          {items.map((item) => {
            const confirming = confirmDetachId === item.id;
            const busy = detachingId === item.id;
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#1769AA] dark:bg-blue-950/60 dark:text-blue-300">
                      {item.entityType}
                    </span>
                    <strong className="truncate text-xs font-bold text-[#102D50] dark:text-slate-100">
                      {item.entityId}
                    </strong>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      · {item.usage}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Order {item.displayOrder} · Linked by {item.createdByName}
                  </p>
                </div>

                {confirming ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDetach(item.id)}
                      className="rounded-lg bg-rose-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                    >
                      {busy ? 'Detaching...' : 'Confirm detach'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDetachId(null)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDetachId(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    <span>Detach</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
