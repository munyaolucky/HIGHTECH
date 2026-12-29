import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileArchive,
  FileText,
  FolderPlus,
  History,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  List,
  Music,
  Pencil,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  UploadCloud,
  Video,
  X,
} from 'lucide-react';
import { StaffButton, StaffStatusTag } from '../components/StaffDashboardUI';
import {
  cmsMediaApi,
  CmsMediaApiError,
  formatBytes,
  type CmsMediaAssetItem,
  type CmsMediaFolderItem,
  type CmsMediaKind,
  type CmsMediaOverview,
  type CmsMediaVisibility,
} from './cmsMediaApi';

const ACCEPTED_EXTENSIONS =
  '.jpg,.jpeg,.png,.webp,.gif,.mp4,.webm,.mov,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.epub,.mp3,.wav,.m4a,.zip';

const MEDIA_KINDS: Array<{ id: string; label: string }> = [
  { id: 'ALL', label: 'All Types' },
  { id: 'IMAGE', label: 'Images' },
  { id: 'VIDEO', label: 'Videos' },
  { id: 'DOCUMENT', label: 'Documents' },
  { id: 'EBOOK', label: 'eBooks' },
  { id: 'AUDIO', label: 'Audio' },
  { id: 'ARCHIVE', label: 'Archives' },
];

const VISIBILITY_LABELS: Record<CmsMediaVisibility, string> = {
  PUBLIC: 'Public Website',
  STUDENTS_ONLY: 'Students Portal',
  INTERNAL_STAFF: 'Internal Staff',
};

function renderKindIcon(kind: CmsMediaKind, size = 18) {
  switch (kind) {
    case 'IMAGE':
      return <ImageIcon size={size} className="text-[#1769AA] dark:text-sky-400" />;
    case 'VIDEO':
      return <Video size={size} className="text-[#B83232] dark:text-red-400" />;
    case 'EBOOK':
      return <BookOpen size={size} className="text-amber-700 dark:text-amber-400" />;
    case 'AUDIO':
      return <Music size={size} className="text-indigo-700 dark:text-indigo-400" />;
    case 'ARCHIVE':
      return <FileArchive size={size} className="text-slate-600 dark:text-slate-300" />;
    default:
      return <FileText size={size} className="text-[#102D50] dark:text-slate-200" />;
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Unable to read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

interface CmsMediaLibraryPanelProps {
  canApprove: boolean;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
  onOverviewChange?: (overview: CmsMediaOverview) => void;
}

export default function CmsMediaLibraryPanel({
  canApprove,
  onNotice,
  onError,
  onOverviewChange,
}: CmsMediaLibraryPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [overview, setOverview] = useState<CmsMediaOverview | null>(null);
  const [folders, setFolders] = useState<CmsMediaFolderItem[]>([]);
  const [assets, setAssets] = useState<CmsMediaAssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [kindFilter, setKindFilter] = useState('ALL');
  const [folderFilter, setFolderFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');

  // Upload queue & metadata
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadMeta, setUploadMeta] = useState({
    title: '',
    description: '',
    category: '',
    folderId: '',
    tags: '',
    placement: '',
    coverImageUrl: '',
    visibility: 'PUBLIC' as CmsMediaVisibility,
    allowDownload: true,
    seoTitle: '',
    seoDescription: '',
    scheduledPublishAt: '',
    submitForApproval: true,
    allowDuplicate: false,
  });
  const [duplicateWarning, setDuplicateWarning] = useState<{
    fileName: string;
    existingTitle: string;
    folderKey: string;
  } | null>(null);

  // New folder state
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');

  // Modals
  const [previewAsset, setPreviewAsset] = useState<CmsMediaAssetItem | null>(null);
  const [editAsset, setEditAsset] = useState<CmsMediaAssetItem | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    category: '',
    folderId: '',
    tags: '',
    placement: '',
    coverImageUrl: '',
    visibility: 'PUBLIC' as CmsMediaVisibility,
    allowDownload: true,
    seoTitle: '',
    seoDescription: '',
    scheduledPublishAt: '',
  });
  const [versionAsset, setVersionAsset] = useState<CmsMediaAssetItem | null>(null);
  const [replaceNote, setReplaceNote] = useState('');
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadLibrary = useCallback(async () => {
    try {
      setLoading(true);
      const [ov, flds, items] = await Promise.all([
        cmsMediaApi.getOverview(),
        cmsMediaApi.listFolders(),
        cmsMediaApi.listAssets({
          q: searchQ.trim() || undefined,
          kind: kindFilter,
          folderId: folderFilter,
          status: statusFilter,
          visibility: visibilityFilter,
          dateFrom: dateFrom || undefined,
        }),
      ]);
      setOverview(ov);
      setFolders(flds);
      setAssets(items);
      onOverviewChange?.(ov);
      setUploadMeta((prev) => ({
        ...prev,
        folderId: prev.folderId || flds[0]?.id || '',
      }));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load media library.');
    } finally {
      setLoading(false);
    }
  }, [searchQ, kindFilter, folderFilter, statusFilter, visibilityFilter, dateFrom, onError, onOverviewChange]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const handleFilesSelected = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const incoming = Array.from(list);
    setSelectedFiles((prev) => {
      const merged = [...prev];
      for (const file of incoming) {
        if (!merged.some((f) => f.name === file.name && f.size === file.size)) {
          merged.push(file);
        }
      }
      return merged.slice(0, 10);
    });
    setDuplicateWarning(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    handleFilesSelected(e.dataTransfer.files);
  };

  const handleUploadSubmit = async (e?: React.FormEvent, forceDuplicate = false) => {
    e?.preventDefault();
    if (selectedFiles.length === 0) {
      onError('Select or drop at least one file to upload.');
      return;
    }

    try {
      setUploading(true);
      setDuplicateWarning(null);
      let successCount = 0;

      for (let i = 0; i < selectedFiles.length; i += 1) {
        const file = selectedFiles[i];
        const contentBase64 = await fileToBase64(file);
        const derivedTitle =
          selectedFiles.length === 1 && uploadMeta.title.trim()
            ? uploadMeta.title.trim()
            : file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');

        try {
          await cmsMediaApi.uploadAsset({
            fileName: file.name,
            mimeType: file.type || undefined,
            contentBase64,
            title: derivedTitle,
            description: uploadMeta.description,
            category: uploadMeta.category,
            folderId: uploadMeta.folderId || folders[0]?.id,
            tags: uploadMeta.tags,
            placement: uploadMeta.placement,
            coverImageUrl: uploadMeta.coverImageUrl,
            visibility: uploadMeta.visibility,
            allowDownload: uploadMeta.allowDownload,
            seoTitle: uploadMeta.seoTitle || derivedTitle,
            seoDescription: uploadMeta.seoDescription || uploadMeta.description,
            scheduledPublishAt: uploadMeta.scheduledPublishAt || undefined,
            submitForApproval: uploadMeta.submitForApproval,
            allowDuplicate: forceDuplicate || uploadMeta.allowDuplicate,
          });
          successCount += 1;
        } catch (err) {
          if (err instanceof CmsMediaApiError && err.status === 409 && err.duplicateOf) {
            setDuplicateWarning({
              fileName: file.name,
              existingTitle: err.duplicateOf.title,
              folderKey: err.duplicateOf.folderKey,
            });
            onError(err.message);
            return;
          }
          throw err;
        }
      }

      onNotice(
        successCount === 1
          ? `Uploaded 1 file securely to private CMS storage (${uploadMeta.submitForApproval ? 'pending approval' : 'draft'}).`
          : `Uploaded ${successCount} files securely to private CMS storage.`,
      );
      setSelectedFiles([]);
      setUploadMeta((prev) => ({
        ...prev,
        title: '',
        description: '',
        tags: '',
        placement: '',
        coverImageUrl: '',
        seoTitle: '',
        seoDescription: '',
        scheduledPublishAt: '',
        allowDuplicate: false,
      }));
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadLibrary();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Upload failed security validation.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const folder = await cmsMediaApi.createFolder({
        name: newFolderName,
        description: newFolderDesc,
      });
      setNewFolderName('');
      setNewFolderDesc('');
      setNewFolderOpen(false);
      onNotice(`Created media folder "${folder.name}".`);
      await loadLibrary();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to create folder.');
    }
  };

  const openEditModal = (asset: CmsMediaAssetItem) => {
    setEditAsset(asset);
    setEditForm({
      title: asset.title,
      description: asset.description,
      category: asset.category,
      folderId: asset.folderId,
      tags: asset.tags.join(', '),
      placement: asset.placement,
      coverImageUrl: asset.coverImageUrl || '',
      visibility: asset.visibility,
      allowDownload: asset.allowDownload,
      seoTitle: asset.seoTitle,
      seoDescription: asset.seoDescription,
      scheduledPublishAt: asset.scheduledPublishAt ? asset.scheduledPublishAt.slice(0, 16) : '',
    });
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAsset) return;
    try {
      setBusyId(editAsset.id);
      await cmsMediaApi.updateMetadata(editAsset.id, editForm);
      setEditAsset(null);
      onNotice(`Updated metadata for "${editForm.title}".`);
      await loadLibrary();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save metadata.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReplaceVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!versionAsset || !replaceFile) {
      onError('Choose a replacement file first.');
      return;
    }
    try {
      setBusyId(versionAsset.id);
      const contentBase64 = await fileToBase64(replaceFile);
      await cmsMediaApi.replaceVersion(versionAsset.id, {
        fileName: replaceFile.name,
        mimeType: replaceFile.type || undefined,
        contentBase64,
        changeNote: replaceNote.trim() || undefined,
      });
      onNotice(
        `Replaced "${versionAsset.title}" with v${versionAsset.currentVersion + 1}. Status reset to pending approval.`,
      );
      setVersionAsset(null);
      setReplaceFile(null);
      setReplaceNote('');
      await loadLibrary();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to replace file version.');
    } finally {
      setBusyId(null);
    }
  };

  const handleStatus = async (
    asset: CmsMediaAssetItem,
    action: 'SUBMIT' | 'APPROVE' | 'ARCHIVE' | 'REJECT' | 'RESTORE',
  ) => {
    try {
      setBusyId(asset.id);
      await cmsMediaApi.transitionStatus(asset.id, action);
      onNotice(`Applied ${action.toLowerCase()} to "${asset.title}".`);
      await loadLibrary();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopySignedLink = async (asset: CmsMediaAssetItem) => {
    try {
      const link = await cmsMediaApi.createSignedLink(asset.id, 600);
      const fullUrl = `${window.location.origin}${link.url}`;
      await navigator.clipboard.writeText(fullUrl);
      onNotice(`Copied 10-minute signed link for "${asset.title}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to copy signed link.');
    }
  };

  const handleCopyPublicUrl = async (asset: CmsMediaAssetItem) => {
    if (!asset.publicViewUrl) return;
    try {
      const fullUrl = `${window.location.origin}${asset.publicViewUrl}`;
      await navigator.clipboard.writeText(fullUrl);
      onNotice(`Copied public URL for "${asset.title}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to copy URL.');
    }
  };

  const handleDelete = async (asset: CmsMediaAssetItem) => {
    try {
      setBusyId(asset.id);
      await cmsMediaApi.deleteAsset(asset.id);
      onNotice(`Removed "${asset.title}" from the CMS media library.`);
      await loadLibrary();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete asset.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact Storage & Library KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total Media Files
          </div>
          <div className="mt-1 text-2xl font-bold text-[#102D50] dark:text-white tabular-nums">
            {overview?.totalAssets ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {overview?.totalFolders ?? folders.length} folders organized
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Storage Used
          </div>
          <div className="mt-1 text-2xl font-bold text-[#102D50] dark:text-white tabular-nums">
            {formatBytes(overview?.totalBytes ?? 0)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Private DMS storage (scanned)
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Published Assets
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {overview?.publishedCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {overview?.totalViews ?? 0} views · {overview?.totalDownloads ?? 0} downloads
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Pending Review
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
            {overview?.pendingApprovalCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {overview?.draftCount ?? 0} drafts awaiting submission
          </div>
        </div>
      </div>

      {/* Central Multi-Format Drag-and-Drop Uploader */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">
              Upload Media &amp; Website Documents
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Supports images, videos, PDFs, Word, PowerPoint, Excel, eBooks (.epub), audio, and ZIP archives (max 25 MB each). SVG, HTML, and executable scripts are blocked for security.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => handleUploadSubmit(e, false)} className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              dragActive
                ? 'border-[#1769AA] bg-[#1769AA]/5 dark:bg-sky-950/30'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-[#1769AA]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_EXTENSIONS}
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="hidden"
            />
            <UploadCloud className="mx-auto mb-2 text-[#1769AA] dark:text-sky-400" size={28} />
            <p className="text-sm font-semibold text-[#102D50] dark:text-white">
              Drag and drop files here, or click to browse
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              JPG, PNG, WebP, GIF · MP4, WebM, MOV · PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX · EPUB · MP3, WAV, M4A · ZIP
            </p>
            {selectedFiles.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {selectedFiles.map((file, idx) => (
                  <span
                    key={`${file.name}-${idx}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-[#102D50] dark:text-slate-100"
                  >
                    <span className="max-w-[180px] truncate font-medium">{file.name}</span>
                    <span className="text-slate-400 tabular-nums">({formatBytes(file.size)})</span>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() =>
                        setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-[#B83232]"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {duplicateWarning && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              <span className="inline-flex items-center gap-2 font-medium">
                <ShieldAlert size={15} />
                Duplicate checksum detected for &ldquo;{duplicateWarning.fileName}&rdquo; — matches &ldquo;{duplicateWarning.existingTitle}&rdquo; in {duplicateWarning.folderKey}.
              </span>
              <StaffButton
                type="button"
                variant="secondary"
                disabled={uploading}
                onClick={() => {
                  void handleUploadSubmit(undefined, true);
                }}
              >
                Upload Anyway
              </StaffButton>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Title {selectedFiles.length > 1 ? '(auto from filenames)' : ''}
              </span>
              <input
                type="text"
                disabled={selectedFiles.length > 1}
                value={uploadMeta.title}
                onChange={(e) => setUploadMeta({ ...uploadMeta, title: e.target.value })}
                placeholder="e.g. 2027 Fee Structure Brochure"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white disabled:opacity-50"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Folder</span>
              <select
                value={uploadMeta.folderId}
                onChange={(e) => setUploadMeta({ ...uploadMeta, folderId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              >
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Category</span>
              <input
                type="text"
                value={uploadMeta.category}
                onChange={(e) => setUploadMeta({ ...uploadMeta, category: e.target.value })}
                placeholder="e.g. Admissions, Prospectus, Event"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Visibility</span>
              <select
                value={uploadMeta.visibility}
                onChange={(e) =>
                  setUploadMeta({
                    ...uploadMeta,
                    visibility: e.target.value as CmsMediaVisibility,
                  })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              >
                <option value="PUBLIC">Public Website</option>
                <option value="STUDENTS_ONLY">Students Portal Only</option>
                <option value="INTERNAL_STAFF">Internal Staff Only</option>
              </select>
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Description</span>
              <input
                type="text"
                value={uploadMeta.description}
                onChange={(e) => setUploadMeta({ ...uploadMeta, description: e.target.value })}
                placeholder="Short summary for editorial review and website visitors"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Tags (comma separated)</span>
              <input
                type="text"
                value={uploadMeta.tags}
                onChange={(e) => setUploadMeta({ ...uploadMeta, tags: e.target.value })}
                placeholder="2027, fees, intake, brochure"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Website Placement</span>
              <input
                type="text"
                value={uploadMeta.placement}
                onChange={(e) => setUploadMeta({ ...uploadMeta, placement: e.target.value })}
                placeholder="e.g. Home Hero, Downloads Page"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Cover / Thumbnail URL</span>
              <input
                type="text"
                value={uploadMeta.coverImageUrl}
                onChange={(e) => setUploadMeta({ ...uploadMeta, coverImageUrl: e.target.value })}
                placeholder="https://... or /assets/..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Schedule Publish (optional)</span>
              <input
                type="datetime-local"
                value={uploadMeta.scheduledPublishAt}
                onChange={(e) =>
                  setUploadMeta({ ...uploadMeta, scheduledPublishAt: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">SEO Title</span>
              <input
                type="text"
                value={uploadMeta.seoTitle}
                onChange={(e) => setUploadMeta({ ...uploadMeta, seoTitle: e.target.value })}
                placeholder="Search engine title"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">SEO Description</span>
              <input
                type="text"
                value={uploadMeta.seoDescription}
                onChange={(e) => setUploadMeta({ ...uploadMeta, seoDescription: e.target.value })}
                placeholder="Short meta description"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={uploadMeta.allowDownload}
                  onChange={(e) =>
                    setUploadMeta({ ...uploadMeta, allowDownload: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#1769AA]"
                />
                Allow public download
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={uploadMeta.submitForApproval}
                  onChange={(e) =>
                    setUploadMeta({ ...uploadMeta, submitForApproval: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#1769AA]"
                />
                Submit for editorial approval
              </label>
            </div>
            <StaffButton type="submit" disabled={uploading || selectedFiles.length === 0}>
              <UploadCloud size={15} />
              {uploading
                ? 'Scanning & Uploading...'
                : selectedFiles.length > 1
                ? `Upload ${selectedFiles.length} Files`
                : 'Upload & Scan File'}
            </StaffButton>
          </div>
        </form>
      </section>

      {/* Media Library Browser */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">
              Central Media Library
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Organize folders, review versions, preview before publishing, and copy links for reuse across website pages.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StaffButton
              variant="secondary"
              onClick={() => setNewFolderOpen((v) => !v)}
            >
              <FolderPlus size={14} /> New Folder
            </StaffButton>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode('grid')}
                className={`rounded-md p-1.5 ${
                  viewMode === 'grid'
                    ? 'bg-[#102D50] text-white dark:bg-[#1769AA]'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                aria-label="Table view"
                onClick={() => setViewMode('table')}
                className={`rounded-md p-1.5 ${
                  viewMode === 'table'
                    ? 'bg-[#102D50] text-white dark:bg-[#1769AA]'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List size={15} />
              </button>
            </div>
          </div>
        </div>

        {newFolderOpen && (
          <form
            onSubmit={handleCreateFolder}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 text-xs"
          >
            <label className="flex-1 min-w-[180px] space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Folder Name</span>
              <input
                type="text"
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="e.g. Graduation 2027"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <label className="flex-[1.5] min-w-[220px] space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Description</span>
              <input
                type="text"
                value={newFolderDesc}
                onChange={(e) => setNewFolderDesc(e.target.value)}
                placeholder="Purpose of this folder"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </label>
            <div className="flex items-center gap-2">
              <StaffButton type="submit">Create</StaffButton>
              <StaffButton type="button" variant="secondary" onClick={() => setNewFolderOpen(false)}>
                Cancel
              </StaffButton>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6 text-xs">
          <div className="relative lg:col-span-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search title, tag, filename, placement..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 py-2 pl-8 pr-3 text-slate-900 dark:text-white"
            />
          </div>
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
          >
            <option value="ALL">All Folders</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name} ({folder.assetCount})
              </option>
            ))}
          </select>
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
          >
            {MEDIA_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <div className="flex gap-2">
            <select
              value={visibilityFilter}
              onChange={(e) => setVisibilityFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-slate-900 dark:text-white"
            >
              <option value="ALL">All Visibility</option>
              <option value="PUBLIC">Public</option>
              <option value="STUDENTS_ONLY">Students</option>
              <option value="INTERNAL_STAFF">Internal</option>
            </select>
            <input
              type="date"
              aria-label="Uploaded from date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="hidden xl:block rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Asset List / Grid */}
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading media library...</div>
        ) : assets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-12 text-center space-y-1">
            <p className="text-sm font-semibold text-[#102D50] dark:text-white">
              No media assets match your filters
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload files using the dropzone above to start building your central media library.
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {assets.map((asset) => (
              <article
                key={asset.id}
                className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setPreviewAsset(asset)}
                  className="relative flex h-36 w-full items-center justify-center bg-slate-100 dark:bg-slate-800/70 overflow-hidden"
                >
                  {asset.kind === 'IMAGE' ? (
                    <img
                      src={asset.previewUrl}
                      alt={asset.title}
                      className="h-full w-full object-cover"
                    />
                  ) : asset.coverImageUrl ? (
                    <img
                      src={asset.coverImageUrl}
                      alt={asset.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      {renderKindIcon(asset.kind, 28)}
                      <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                        {asset.extension.replace('.', '') || asset.kind}
                      </span>
                    </div>
                  )}
                </button>

                <div className="flex flex-1 flex-col p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-[#102D50] dark:text-white">
                        {asset.title}
                      </h3>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {asset.folderKey} · v{asset.currentVersion} · {formatBytes(asset.sizeBytes)}
                      </div>
                    </div>
                    <StaffStatusTag status={asset.status} />
                  </div>

                  {asset.description && (
                    <p className="line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                      {asset.description}
                    </p>
                  )}

                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {VISIBILITY_LABELS[asset.visibility]} · {asset.allowDownload ? 'Download enabled' : 'View only'}
                    {asset.placement ? ` · ${asset.placement}` : ''}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setPreviewAsset(asset)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <Eye size={12} /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(asset)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <Pencil size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVersionAsset(asset);
                        setReplaceFile(null);
                        setReplaceNote('');
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <History size={12} /> Versions
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopySignedLink(asset)}
                      title="Copy signed link"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <Link2 size={12} /> Link
                    </button>
                    {asset.status === 'DRAFT' && (
                      <button
                        type="button"
                        disabled={busyId === asset.id}
                        onClick={() => handleStatus(asset, 'SUBMIT')}
                        className="inline-flex items-center gap-1 rounded-md bg-[#1769AA] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#102D50] whitespace-nowrap disabled:opacity-50"
                      >
                        <Send size={12} /> Submit
                      </button>
                    )}
                    {canApprove && asset.status !== 'PUBLISHED' && asset.status !== 'ARCHIVED' && (
                      <button
                        type="button"
                        disabled={busyId === asset.id}
                        onClick={() => handleStatus(asset, 'APPROVE')}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 whitespace-nowrap disabled:opacity-50"
                      >
                        <CheckCircle2 size={12} /> Publish
                      </button>
                    )}
                    {canApprove && asset.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        disabled={busyId === asset.id}
                        onClick={() => handleStatus(asset, 'ARCHIVE')}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <Archive size={12} /> Archive
                      </button>
                    )}
                    {canApprove && (
                      <button
                        type="button"
                        disabled={busyId === asset.id}
                        onClick={() => handleDelete(asset)}
                        aria-label={`Delete ${asset.title}`}
                        className="ml-auto inline-flex items-center rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-[#B83232] dark:hover:bg-red-950/40"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 pr-3 font-bold">File</th>
                  <th className="py-2.5 pr-3 font-bold">Folder</th>
                  <th className="py-2.5 pr-3 font-bold">Type</th>
                  <th className="py-2.5 pr-3 font-bold">Visibility</th>
                  <th className="py-2.5 pr-3 font-bold">Size</th>
                  <th className="py-2.5 pr-3 font-bold">Status</th>
                  <th className="py-2.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {assets.map((asset) => (
                  <tr key={asset.id}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        {renderKindIcon(asset.kind, 15)}
                        <div>
                          <div className="font-semibold text-[#102D50] dark:text-white">
                            {asset.title}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {asset.originalFileName} · v{asset.currentVersion}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{asset.folderKey}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {asset.extension.replace('.', '').toUpperCase()}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                      {VISIBILITY_LABELS[asset.visibility]}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-600 dark:text-slate-300">
                      {formatBytes(asset.sizeBytes)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StaffStatusTag status={asset.status} />
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setPreviewAsset(asset)}
                        className="rounded px-2 py-1 text-[11px] font-semibold text-[#1769AA] hover:underline"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(asset)}
                        className="rounded px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:underline"
                      >
                        Edit
                      </button>
                      {canApprove && asset.status !== 'PUBLISHED' && asset.status !== 'ARCHIVED' && (
                        <button
                          type="button"
                          onClick={() => handleStatus(asset, 'APPROVE')}
                          className="rounded px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          Publish
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Preview Modal */}
      {previewAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#102D50] dark:text-white">
                  {previewAsset.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {previewAsset.originalFileName} · v{previewAsset.currentVersion} · {formatBytes(previewAsset.sizeBytes)} · SHA-256 {previewAsset.checksumSha256.slice(0, 12)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewAsset(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-auto rounded-xl bg-slate-100 dark:bg-slate-950 p-2 flex items-center justify-center">
              {previewAsset.kind === 'IMAGE' ? (
                <img
                  src={previewAsset.previewUrl}
                  alt={previewAsset.title}
                  className="max-h-[56vh] w-auto rounded-lg object-contain"
                />
              ) : previewAsset.kind === 'VIDEO' ? (
                <video
                  src={previewAsset.previewUrl}
                  controls
                  className="max-h-[56vh] w-full rounded-lg bg-black"
                />
              ) : previewAsset.kind === 'AUDIO' ? (
                <div className="w-full max-w-md py-8 px-4 space-y-3 text-center">
                  <Music size={36} className="mx-auto text-[#1769AA]" />
                  <audio src={previewAsset.previewUrl} controls className="w-full" />
                </div>
              ) : previewAsset.extension === '.pdf' ? (
                <iframe
                  title={previewAsset.title}
                  src={previewAsset.previewUrl}
                  className="h-[56vh] w-full rounded-lg bg-white"
                />
              ) : (
                <div className="py-12 px-6 text-center space-y-2">
                  {renderKindIcon(previewAsset.kind, 36)}
                  <p className="text-sm font-semibold text-[#102D50] dark:text-white">
                    Inline preview not available for {previewAsset.extension.toUpperCase()}
                  </p>
                  <p className="text-xs text-slate-500">
                    Scan status: {previewAsset.scanStatus} · {previewAsset.scanSummary}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <StaffButton variant="secondary" onClick={() => handleCopySignedLink(previewAsset)}>
                  <Link2 size={14} /> Copy Signed Link
                </StaffButton>
                {previewAsset.publicViewUrl && (
                  <StaffButton variant="secondary" onClick={() => handleCopyPublicUrl(previewAsset)}>
                    <Copy size={14} /> Copy Public URL
                  </StaffButton>
                )}
              </div>
              <a
                href={previewAsset.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1769AA]"
              >
                <Download size={14} /> Open File
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 overflow-y-auto">
          <div className="my-6 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-[#102D50] dark:text-white">
                Edit Media Metadata
              </h3>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={() => setEditAsset(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveMetadata} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Title</span>
                  <input
                    required
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Description</span>
                  <textarea
                    rows={2}
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Folder</span>
                  <select
                    value={editForm.folderId}
                    onChange={(e) => setEditForm({ ...editForm, folderId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  >
                    {folders.map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        {folder.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Visibility</span>
                  <select
                    value={editForm.visibility}
                    onChange={(e) =>
                      setEditForm({ ...editForm, visibility: e.target.value as CmsMediaVisibility })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="PUBLIC">Public Website</option>
                    <option value="STUDENTS_ONLY">Students Portal Only</option>
                    <option value="INTERNAL_STAFF">Internal Staff Only</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Category</span>
                  <input
                    type="text"
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Placement</span>
                  <input
                    type="text"
                    value={editForm.placement}
                    onChange={(e) => setEditForm({ ...editForm, placement: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Tags</span>
                  <input
                    type="text"
                    value={editForm.tags}
                    onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Schedule Publish</span>
                  <input
                    type="datetime-local"
                    value={editForm.scheduledPublishAt}
                    onChange={(e) =>
                      setEditForm({ ...editForm, scheduledPublishAt: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Cover Image URL</span>
                  <input
                    type="text"
                    value={editForm.coverImageUrl}
                    onChange={(e) => setEditForm({ ...editForm, coverImageUrl: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">SEO Title</span>
                  <input
                    type="text"
                    value={editForm.seoTitle}
                    onChange={(e) => setEditForm({ ...editForm, seoTitle: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">SEO Description</span>
                  <input
                    type="text"
                    value={editForm.seoDescription}
                    onChange={(e) => setEditForm({ ...editForm, seoDescription: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </label>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer pt-1 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={editForm.allowDownload}
                  onChange={(e) => setEditForm({ ...editForm, allowDownload: e.target.checked })}
                  className="rounded border-slate-300 text-[#1769AA]"
                />
                Allow public visitors to download this file
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <StaffButton type="button" variant="secondary" onClick={() => setEditAsset(null)}>
                  Cancel
                </StaffButton>
                <StaffButton type="submit" disabled={busyId === editAsset.id}>
                  Save Changes
                </StaffButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Version History & Replace Modal */}
      {versionAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 overflow-y-auto">
          <div className="my-6 w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#102D50] dark:text-white">
                  Version History — {versionAsset.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Replacing a file keeps earlier versions and requires editorial re-approval before public release.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close versions modal"
                onClick={() => setVersionAsset(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleReplaceVersion} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-3 text-xs">
              <div className="font-bold text-[#102D50] dark:text-white">Upload Replacement File</div>
              <input
                ref={replaceInputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS}
                onChange={(e) => setReplaceFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-700 dark:text-slate-200"
              />
              <input
                type="text"
                value={replaceNote}
                onChange={(e) => setReplaceNote(e.target.value)}
                placeholder="Reason for replacement (e.g. Updated 2027 term dates)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
              <StaffButton type="submit" disabled={!replaceFile || busyId === versionAsset.id}>
                <UploadCloud size={14} /> Replace &amp; Submit for Re-Approval
              </StaffButton>
            </form>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {versionAsset.versions.map((ver) => (
                <div
                  key={ver.version}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#102D50] dark:text-white tabular-nums">
                      v{ver.version} — {ver.originalFileName}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {formatBytes(ver.sizeBytes)}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{ver.changeNote}</p>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {ver.uploadedByName} · {ver.uploadedAt.slice(0, 16).replace('T', ' ')} · SHA-256 {ver.checksumSha256.slice(0, 10)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
