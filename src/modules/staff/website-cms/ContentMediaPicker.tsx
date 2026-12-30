import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  FileArchive,
  FileText,
  Image as ImageIcon,
  Music,
  RefreshCw,
  Search,
  Video,
  X,
} from 'lucide-react';
import {
  cmsMediaApi,
  formatBytes,
  type CmsMediaAssetItem,
  type CmsMediaFolderItem,
  type CmsMediaKind,
  type CmsMediaStatus,
  type CmsMediaVisibility,
} from './cmsMediaApi';

const MEDIA_KIND_OPTIONS: Array<{ value: 'ALL' | CmsMediaKind; label: string }> = [
  { value: 'ALL', label: 'All types' },
  { value: 'IMAGE', label: 'Images' },
  { value: 'VIDEO', label: 'Videos' },
  { value: 'DOCUMENT', label: 'Documents' },
  { value: 'EBOOK', label: 'eBooks' },
  { value: 'AUDIO', label: 'Audio' },
  { value: 'ARCHIVE', label: 'Archives' },
];

function isSafeRelativeOrHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/api/website/media/')) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

function renderKindIcon(kind: CmsMediaKind) {
  switch (kind) {
    case 'IMAGE':
      return <ImageIcon size={18} className="text-[#1769AA] dark:text-sky-400" aria-hidden="true" />;
    case 'VIDEO':
      return <Video size={18} className="text-rose-600 dark:text-rose-400" aria-hidden="true" />;
    case 'EBOOK':
      return <BookOpen size={18} className="text-amber-700 dark:text-amber-400" aria-hidden="true" />;
    case 'AUDIO':
      return <Music size={18} className="text-indigo-600 dark:text-indigo-400" aria-hidden="true" />;
    case 'ARCHIVE':
      return <FileArchive size={18} className="text-slate-600 dark:text-slate-300" aria-hidden="true" />;
    default:
      return <FileText size={18} className="text-[#102D50] dark:text-slate-200" aria-hidden="true" />;
  }
}

export interface ContentMediaPickerProps {
  title?: string;
  description?: string;
  selectedIds: string[];
  onSelect: (asset: CmsMediaAssetItem) => void;
  onRemove?: (assetId: string) => void;
  multiple?: boolean;
  defaultKind?: 'ALL' | CmsMediaKind;
  defaultStatus?: 'ALL' | CmsMediaStatus;
  defaultVisibility?: 'ALL' | CmsMediaVisibility;
  initialAssets?: CmsMediaAssetItem[] | null;
  initialFolders?: CmsMediaFolderItem[] | null;
  onClose?: () => void;
}

export default function ContentMediaPicker({
  title = 'Select from Media Library',
  description = 'Reuse approved institutional assets from the central CMS media library.',
  selectedIds,
  onSelect,
  onRemove,
  multiple = true,
  defaultKind = 'ALL',
  defaultStatus = 'PUBLISHED',
  defaultVisibility = 'ALL',
  initialAssets = null,
  initialFolders = null,
  onClose,
}: ContentMediaPickerProps) {
  const [assets, setAssets] = useState<CmsMediaAssetItem[]>(initialAssets ?? []);
  const [folders, setFolders] = useState<CmsMediaFolderItem[]>(initialFolders ?? []);
  const [loading, setLoading] = useState(initialAssets === null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'ALL' | CmsMediaKind>(defaultKind);
  const [folderFilter, setFolderFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CmsMediaStatus>(defaultStatus);
  const [visibilityFilter, setVisibilityFilter] =
    useState<'ALL' | CmsMediaVisibility>(defaultVisibility);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [fetchedAssets, fetchedFolders] = await Promise.all([
        cmsMediaApi.listAssets({
          q: query.trim() || undefined,
          kind: kindFilter !== 'ALL' ? kindFilter : undefined,
          folderId: folderFilter !== 'ALL' ? folderFilter : undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          visibility: visibilityFilter !== 'ALL' ? visibilityFilter : undefined,
        }),
        folders.length > 0 ? Promise.resolve(folders) : cmsMediaApi.listFolders().catch(() => []),
      ]);
      if (!mountedRef.current) return;
      setAssets(fetchedAssets);
      if (Array.isArray(fetchedFolders)) {
        setFolders(fetchedFolders);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load media library.');
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [folders, folderFilter, kindFilter, query, statusFilter, visibilityFilter]);

  useEffect(() => {
    if (initialAssets !== null) return;
    void loadLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((asset) => {
      if (kindFilter !== 'ALL' && asset.kind !== kindFilter) return false;
      if (folderFilter !== 'ALL' && asset.folderId !== folderFilter) return false;
      if (statusFilter !== 'ALL' && asset.status !== statusFilter) return false;
      if (visibilityFilter !== 'ALL' && asset.visibility !== visibilityFilter) return false;
      if (!q) return true;
      return (
        asset.title.toLowerCase().includes(q) ||
        asset.originalFileName.toLowerCase().includes(q) ||
        asset.category.toLowerCase().includes(q) ||
        asset.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [assets, folderFilter, kindFilter, query, statusFilter, visibilityFilter]);

  const handleToggle = (asset: CmsMediaAssetItem) => {
    if (selectedSet.has(asset.id) && onRemove) {
      onRemove(asset.id);
      return;
    }
    onSelect(asset);
  };

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[#102D50] dark:text-white">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadLibrary()}
            disabled={loading}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#102D50] transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close media picker"
              className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 border-b border-slate-100 px-5 py-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
        <label className="relative flex items-center sm:col-span-2 lg:col-span-1">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, file, tag..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </label>

        <select
          aria-label="Filter by media type"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as 'ALL' | CmsMediaKind)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 focus:border-[#1769AA] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          {MEDIA_KIND_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by folder"
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 focus:border-[#1769AA] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="ALL">All folders</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by approval status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CmsMediaStatus)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 focus:border-[#1769AA] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="PUBLISHED">Published</option>
          <option value="ALL">All statuses</option>
          <option value="PENDING_APPROVAL">Pending approval</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {/* Results */}
      <div className="p-5">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {loading && assets.length === 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-28 rounded-xl hitech-skeleton" />
            ))}
          </div>
        ) : filteredAssets.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center dark:border-slate-700">
            <ImageIcon size={22} className="text-slate-400" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              No media assets match your current filters.
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Try another search term or upload new assets in the central Media Library.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAssets.map((asset) => {
              const isSelected = selectedSet.has(asset.id);
              const safePreview =
                asset.kind === 'IMAGE'
                  ? isSafeRelativeOrHttpUrl(asset.publicViewUrl || asset.previewUrl)
                  : null;

              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => handleToggle(asset)}
                  aria-pressed={isSelected}
                  className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
                    isSelected
                      ? 'border-[#047857] bg-emerald-50/40 dark:border-emerald-500 dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-white hover:border-[#1769AA]/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500/60'
                  }`}
                >
                  <div className="relative flex h-24 w-full items-center justify-center bg-slate-100 dark:bg-slate-800">
                    {safePreview ? (
                      <img
                        src={safePreview}
                        alt={asset.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      renderKindIcon(asset.kind)
                    )}
                    <span
                      className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border text-white transition-colors ${
                        isSelected
                          ? 'border-[#047857] bg-[#047857]'
                          : 'border-slate-300 bg-white/90 text-transparent dark:border-slate-600 dark:bg-slate-900/90'
                      }`}
                      aria-hidden="true"
                    >
                      <Check size={13} />
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-1 p-3 min-w-0">
                    <strong className="truncate text-xs font-bold text-[#102D50] dark:text-slate-100">
                      {asset.title}
                    </strong>
                    <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {asset.originalFileName}
                    </span>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold uppercase tracking-wide">{asset.kind}</span>
                      <span className="font-mono tabular-nums">{formatBytes(asset.sizeBytes)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="tabular-nums">
          {selectedIds.length} {multiple ? 'asset(s) selected' : 'selected'}
        </span>
        {visibilityFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => setVisibilityFilter('ALL')}
            className="font-semibold text-[#1769AA] hover:underline dark:text-blue-400"
          >
            Show all visibility levels
          </button>
        )}
      </div>
    </section>
  );
}
