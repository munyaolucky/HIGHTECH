import {
  BookOpen,
  ExternalLink,
  FileArchive,
  FileText,
  Lock,
  Music,
  ShieldCheck,
} from 'lucide-react';
import { formatBytes, type CmsMediaAssetItem } from './cmsMediaApi';

function isSafePreviewHref(url: string | null | undefined): string | null {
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

export interface MediaPreviewProps {
  asset: CmsMediaAssetItem;
  preferPublic?: boolean;
}

export default function MediaPreview({ asset, preferPublic = false }: MediaPreviewProps) {
  // Security rule: public URLs are ONLY allowed when the asset is explicitly PUBLISHED and PUBLIC.
  // Private, draft, pending, student-only, or internal staff files always route through the
  // authenticated preview endpoint.
  const canServePublic = asset.status === 'PUBLISHED' && asset.visibility === 'PUBLIC';
  const publicSafeUrl = canServePublic ? isSafePreviewHref(asset.publicViewUrl) : null;
  const authenticatedUrl = `/api/website/media/${encodeURIComponent(asset.id)}/preview`;
  const previewUrl =
    preferPublic && publicSafeUrl ? publicSafeUrl : isSafePreviewHref(asset.previewUrl) || authenticatedUrl;

  const isPdf = asset.extension.toLowerCase() === '.pdf' || asset.mimeType === 'application/pdf';

  const accessBadge = canServePublic ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300">
      <ShieldCheck size={11} aria-hidden="true" />
      Public published
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
      <Lock size={11} aria-hidden="true" />
      Protected preview
    </span>
  );

  if (asset.kind === 'IMAGE') {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-end">{accessBadge}</div>
        <div className="flex max-h-[54vh] w-full items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2 dark:bg-slate-950">
          <img
            src={previewUrl}
            alt={asset.title}
            className="max-h-[50vh] w-auto rounded-lg object-contain"
          />
        </div>
      </div>
    );
  }

  if (asset.kind === 'VIDEO') {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-end">{accessBadge}</div>
        <div className="w-full overflow-hidden rounded-xl bg-slate-950">
          <video controls preload="metadata" className="max-h-[50vh] w-full bg-black">
            <source src={previewUrl} type={asset.mimeType} />
            Your browser does not support video playback.
          </video>
        </div>
      </div>
    );
  }

  if (asset.kind === 'AUDIO') {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-end">{accessBadge}</div>
        <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-6 py-8 text-center dark:border-slate-800 dark:bg-slate-950">
          <Music size={34} className="text-[#1769AA] dark:text-sky-400" aria-hidden="true" />
          <audio src={previewUrl} controls className="w-full max-w-md" />
        </div>
      </div>
    );
  }

  if (isPdf) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            PDF Document · <span className="font-mono tabular-nums">{formatBytes(asset.sizeBytes)}</span>
          </span>
          {accessBadge}
        </div>
        <iframe
          title={asset.title}
          src={previewUrl}
          className="h-[46vh] w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700"
        />
      </div>
    );
  }

  const DocIcon =
    asset.kind === 'EBOOK'
      ? BookOpen
      : asset.kind === 'ARCHIVE'
      ? FileArchive
      : FileText;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950">
      <div className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-[#102D50] text-white dark:bg-[#1769AA]">
        <DocIcon size={22} aria-hidden="true" />
        <span className="mt-0.5 text-[9px] font-bold uppercase">
          {asset.extension.replace('.', '') || 'FILE'}
        </span>
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="truncate text-sm font-bold text-[#102D50] dark:text-white">
            {asset.title}
          </strong>
          {accessBadge}
        </div>
        <p className="truncate text-xs text-slate-600 dark:text-slate-300">
          {asset.originalFileName} · <span className="font-mono tabular-nums">{formatBytes(asset.sizeBytes)}</span>
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Scan status: {asset.scanStatus}
          {asset.scanSummary ? ` · ${asset.scanSummary}` : ''}
        </p>
      </div>
      <a
        href={previewUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#102D50] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1769AA] dark:bg-[#047857] dark:hover:bg-[#059669]"
      >
        <ExternalLink size={13} aria-hidden="true" />
        <span>Preview file</span>
      </a>
    </div>
  );
}
