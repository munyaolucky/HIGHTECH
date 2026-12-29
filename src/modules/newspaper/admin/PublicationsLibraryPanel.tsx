import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  History,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { portalApiJson } from '../../../lib/portalApi';

interface PublicationVersionDTO {
  version: number;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  scanStatus: string;
  scanSummary: string;
  uploadedBy: string;
  uploadedAt: string;
  changeNote?: string;
}

export interface AdminPublicationDTO {
  id: string;
  title: string;
  category: string;
  folder: string;
  editionNumber?: string;
  monthLabel?: string;
  year: number;
  description: string;
  coverImageUrl: string;
  authorOrDepartment: string;
  visibility: 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF';
  status: string;
  currentVersion: number;
  versions: PublicationVersionDTO[];
  publishedAt: string | null;
  expiresAt: string | null;
  expired?: boolean;
  viewsCount: number;
  downloadCount: number;
  previewUrl: string;
  updatedAt: string;
}

interface PublicationsLibraryPanelProps {
  onDistribute?: (publicationId: string, title: string) => void;
}

const CATEGORIES = [
  { value: 'NEWSPAPER_EDITION', label: 'Complete Newspaper Edition (PDF)' },
  { value: 'ARTICLE_DOCUMENT', label: 'Newspaper Article (DOCX, DOC, PDF)' },
  { value: 'PHOTOGRAPH', label: 'Photographs (JPG, PNG, WEBP)' },
  { value: 'POSTER_ANNOUNCEMENT', label: 'Posters & Announcements (PDF, PNG, JPG)' },
  { value: 'NEWSLETTER', label: 'College Newsletter (PDF)' },
  { value: 'COLLEGE_REPORT', label: 'College Report (PDF, DOCX, XLSX)' },
  { value: 'CERTIFICATE_PUBLICATION', label: 'Certificates & Publications (PDF, PNG, JPG)' },
  { value: 'VIDEO_INTERVIEW', label: 'Videos & Interviews (MP4, WEBM)' },
];

const FOLDERS = [
  { value: 'HIGHTECH_TIMES', label: 'HIGHTECH TIMES' },
  { value: 'PUBLICATIONS', label: 'Publications' },
  { value: 'DOWNLOADS_CENTRE', label: 'Downloads Centre' },
  { value: 'STUDENT_DOCUMENTS', label: 'Student Documents' },
  { value: 'STAFF_DOCUMENTS', label: 'Staff Documents' },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PublicationsLibraryPanel({ onDistribute }: PublicationsLibraryPanelProps) {
  const [publications, setPublications] = useState<AdminPublicationDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [folderFilter, setFolderFilter] = useState('ALL');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Upload queue & metadata
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'NEWSPAPER_EDITION',
    folder: 'HIGHTECH_TIMES',
    editionNumber: '',
    monthLabel: 'January',
    year: String(new Date().getFullYear() > 2026 ? new Date().getFullYear() : 2027),
    description: '',
    coverImageUrl: '/src/assets/images/hightech_times_edition_cover_1798533994770.jpg',
    authorOrDepartment: 'Editorial Office',
    visibility: 'PUBLIC' as 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF',
    expiresAt: '',
    changeNote: '',
  });

  // Preview & Version History modals
  const [previewPub, setPreviewPub] = useState<AdminPublicationDTO | null>(null);
  const [historyPub, setHistoryPub] = useState<AdminPublicationDTO | null>(null);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [replacementNote, setReplacementNote] = useState('');
  const [uploadingVersion, setUploadingVersion] = useState(false);

  const flash = (type: 'ok' | 'err', text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => setStatusMessage(null), 5000);
  };

  const loadPublications = useCallback(async () => {
    setLoading(true);
    const qs = folderFilter !== 'ALL' ? `?folder=${encodeURIComponent(folderFilter)}` : '';
    const res = await portalApiJson<{ publications: AdminPublicationDTO[] }>(
      `/api/newspaper/admin/publications${qs}`,
    );
    if (res.ok && res.data) {
      setPublications(res.data.publications);
    } else {
      flash('err', res.error || 'Could not load publications library.');
    }
    setLoading(false);
  }, [folderFilter]);

  useEffect(() => {
    void loadPublications();
  }, [loadPublications]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) {
      flash('err', 'Choose one or more files to upload.');
      return;
    }
    setUploading(true);
    let successCount = 0;
    const errors: string[] = [];

    for (const file of files) {
      try {
        const contentBase64 = await fileToBase64(file);
        const derivedTitle = files.length > 1
          ? `${form.title.trim() || file.name.replace(/\.[^.]+$/, '')} – ${file.name}`
          : form.title.trim() || file.name.replace(/\.[^.]+$/, '');

        const res = await portalApiJson('/api/newspaper/admin/publications/upload', {
          method: 'POST',
          body: {
            ...form,
            title: derivedTitle,
            year: Number(form.year) || 2027,
            expiresAt: form.expiresAt || null,
            fileName: file.name,
            mimeType: file.type,
            contentBase64,
          },
        });
        if (res.ok) {
          successCount += 1;
        } else {
          errors.push(`${file.name}: ${res.error || 'Upload rejected'}`);
        }
      } catch (err) {
        errors.push(`${file.name}: ${err instanceof Error ? err.message : 'Read failed'}`);
      }
    }

    setUploading(false);
    if (successCount > 0) {
      setFiles([]);
      setForm({ ...form, title: '', editionNumber: '', description: '', changeNote: '' });
      await loadPublications();
    }
    if (errors.length > 0) {
      flash('err', errors.join(' | '));
    } else {
      flash('ok', `Uploaded ${successCount} ${successCount === 1 ? 'document' : 'documents'} securely into private storage. Awaiting editorial approval.`);
    }
  };

  const handleReview = async (pubId: string, decision: 'APPROVE' | 'PUBLISH' | 'REJECT' | 'ARCHIVE') => {
    const res = await portalApiJson(`/api/newspaper/admin/publications/${encodeURIComponent(pubId)}/review`, {
      method: 'POST',
      body: { decision },
    });
    if (res.ok) {
      flash('ok', `Publication marked ${decision}.`);
      await loadPublications();
    } else {
      flash('err', res.error || 'Action failed.');
    }
  };

  const handleCopySignedLink = async (pubId: string) => {
    const res = await portalApiJson<{ url: string; expiresAt: string }>(
      `/api/newspaper/admin/publications/${encodeURIComponent(pubId)}/signed-link`,
    );
    if (res.ok && res.data?.url) {
      const full = `${window.location.origin}${res.data.url}`;
      try {
        await navigator.clipboard.writeText(full);
        flash('ok', 'Temporary signed link copied (valid 10 minutes).');
      } catch {
        flash('ok', `Signed link ready: ${res.data.url}`);
      }
    } else {
      flash('err', res.error || 'Could not generate signed link.');
    }
  };

  const handleUploadVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyPub || !replacementFile) return;
    setUploadingVersion(true);
    try {
      const contentBase64 = await fileToBase64(replacementFile);
      const res = await portalApiJson<{ publication: AdminPublicationDTO }>(
        `/api/newspaper/admin/publications/${encodeURIComponent(historyPub.id)}/versions`,
        {
          method: 'POST',
          body: {
            fileName: replacementFile.name,
            mimeType: replacementFile.type,
            contentBase64,
            changeNote: replacementNote,
          },
        },
      );
      if (res.ok && res.data) {
        flash('ok', `Uploaded v${res.data.publication.currentVersion}. Sent back for re-approval.`);
        setReplacementFile(null);
        setReplacementNote('');
        setHistoryPub(res.data.publication);
        await loadPublications();
      } else {
        flash('err', res.error || 'Could not upload replacement version.');
      }
    } finally {
      setUploadingVersion(false);
    }
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div className={`ht-alert ${statusMessage.type === 'ok' ? 'ht-alert--success' : 'ht-alert--danger'}`}>
          <span className="text-sm font-medium">{statusMessage.text}</span>
        </div>
      )}

      {/* Upload Publication Card */}
      <form onSubmit={handleUpload} className="ht-card">
        <div className="ht-card__header">
          <div>
            <h2 className="ht-card__title flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#b83232]" aria-hidden="true" />
              Upload Publication
            </h2>
            <p className="ht-card__subtitle">
              Upload completed PDF newspapers, newsletters, DOCX articles, XLSX reports, posters, photos, or MP4/WEBM videos. Files are verified, malware-scanned, and stored privately.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" /> Private Storage
          </span>
        </div>

        <div className="ht-card__body space-y-4">
          <div className="border border-dashed border-[#102d50]/30 dark:border-slate-600 bg-[#fbf8f3] dark:bg-[#0f1b2f] p-5 text-center space-y-2">
            <input
              id="pub-file-upload"
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.mp4,.webm"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              className="block mx-auto text-xs file:mr-3 file:py-2 file:px-4 file:border-0 file:bg-[#102d50] file:text-white file:text-xs file:font-semibold file:cursor-pointer"
            />
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {files.length > 0
                ? `${files.length} selected: ${files.map((f) => `${f.name} (${formatBytes(f.size)})`).join(', ')}`
                : 'Select one or multiple files (max 25 MB each) · PDF, DOCX, DOC, XLSX, JPG, PNG, WEBP, MP4, WEBM'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="ht-field md:col-span-2">
              <label className="ht-field__label">Document Title *</label>
              <input
                required={files.length <= 1}
                placeholder="e.g. HIGHTECH TIMES – February 2027"
                className="ht-input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Library Folder</label>
              <select className="ht-input" value={form.folder} onChange={(e) => setForm({ ...form, folder: e.target.value })}>
                {FOLDERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Publication Category</label>
              <select className="ht-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Edition Number</label>
              <input placeholder="Issue No. 002" className="ht-input" value={form.editionNumber} onChange={(e) => setForm({ ...form, editionNumber: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="ht-field">
                <label className="ht-field__label">Month</label>
                <input className="ht-input" value={form.monthLabel} onChange={(e) => setForm({ ...form, monthLabel: e.target.value })} />
              </div>
              <div className="ht-field">
                <label className="ht-field__label">Year</label>
                <input type="number" className="ht-input" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
              </div>
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Author / Department</label>
              <input className="ht-input" value={form.authorOrDepartment} onChange={(e) => setForm({ ...form, authorOrDepartment: e.target.value })} />
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Visibility</label>
              <select
                className="ht-input"
                value={form.visibility}
                onChange={(e) => setForm({ ...form, visibility: e.target.value as typeof form.visibility })}
              >
                <option value="PUBLIC">Public (Website after approval)</option>
                <option value="STUDENTS_ONLY">Students Only (Auth required)</option>
                <option value="INTERNAL_STAFF">Internal Staff Only (Restricted)</option>
              </select>
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Expiry Date (Optional)</label>
              <input type="date" className="ht-input" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </div>
            <div className="ht-field md:col-span-2">
              <label className="ht-field__label">Description</label>
              <input placeholder="Brief summary for readers and editorial reviewers" className="ht-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Cover Image URL</label>
              <input className="ht-input" value={form.coverImageUrl} onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })} />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={uploading} className="ht-button ht-button--primary ht-button--md">
              <Upload className="w-4 h-4" aria-hidden="true" />
              {uploading ? 'Scanning & Uploading...' : 'Scan & Upload to Private Library'}
            </button>
          </div>
        </div>
      </form>

      {/* Publications & Documents Library List */}
      <div className="ht-card">
        <div className="ht-card__header">
          <div>
            <h2 className="ht-card__title">Publications &amp; Documents Library ({publications.length})</h2>
            <p className="ht-card__subtitle">Preview before publishing, manage version history, enforce expiry dates, or launch distribution</p>
          </div>
          <select
            aria-label="Filter library by folder"
            className="ht-input w-48 h-9 text-xs"
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
          >
            <option value="ALL">All Folders</option>
            {FOLDERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>

        <div className="ht-table-wrap border-0 rounded-none">
          <table className="ht-table">
            <thead>
              <tr>
                <th>Publication</th>
                <th>Folder / Access</th>
                <th>Version</th>
                <th>Status</th>
                <th>Views / DLs</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="text-center py-6 text-slate-500">Loading library...</td></tr>
              )}
              {!loading && publications.length === 0 && (
                <tr><td colSpan={6} className="text-center py-6 text-slate-500">No publications in this folder yet.</td></tr>
              )}
              {publications.map((pub) => (
                <tr key={pub.id}>
                  <td>
                    <div className="font-semibold text-[#102d50] dark:text-white flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#b83232] shrink-0" aria-hidden="true" />
                      {pub.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {pub.editionNumber ? `${pub.editionNumber} · ` : ''}{pub.category.replace(/_/g, ' ')}
                      {pub.expiresAt ? ` · Expires ${pub.expiresAt.slice(0, 10)}` : ''}
                      {pub.expired ? ' (EXPIRED)' : ''}
                    </div>
                  </td>
                  <td className="text-xs">
                    <div className="font-medium">{pub.folder.replace(/_/g, ' ')}</div>
                    <div className="text-slate-500">{pub.visibility.replace(/_/g, ' ')}</div>
                  </td>
                  <td className="font-mono text-xs">
                    v{pub.currentVersion} ({pub.versions.length})
                  </td>
                  <td className="font-mono text-xs">{pub.status}</td>
                  <td className="font-mono text-xs">{pub.viewsCount} / {pub.downloadCount}</td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" onClick={() => setPreviewPub(pub)} className="ht-button ht-button--secondary ht-button--sm">
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      <button type="button" onClick={() => setHistoryPub(pub)} className="ht-button ht-button--secondary ht-button--sm">
                        <History className="w-3.5 h-3.5" /> Versions
                      </button>
                      <button type="button" onClick={() => void handleCopySignedLink(pub.id)} title="Copy signed link" className="ht-button ht-button--secondary ht-button--sm">
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {pub.status !== 'PUBLISHED' && (
                        <button type="button" onClick={() => void handleReview(pub.id, 'PUBLISH')} className="ht-button ht-button--success ht-button--sm">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Publish
                        </button>
                      )}
                      {(pub.status === 'APPROVED' || pub.status === 'PUBLISHED') && onDistribute && (
                        <button type="button" onClick={() => onDistribute(pub.id, pub.title)} className="ht-button ht-button--primary ht-button--sm">
                          <Send className="w-3.5 h-3.5" /> Distribute
                        </button>
                      )}
                      {pub.status !== 'ARCHIVED' && (
                        <button type="button" onClick={() => void handleReview(pub.id, 'ARCHIVE')} title="Archive" className="ht-button ht-button--ghost ht-button--sm">
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* PREVIEW MODAL (AUTHENTICATED PRIVATE FILE PREVIEW) */}
      {previewPub && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#111c31] border border-slate-300 dark:border-slate-700 w-full max-w-4xl h-[86vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--ht-border)]">
              <div>
                <h3 className="font-bold text-[#102d50] dark:text-white">{previewPub.title}</h3>
                <p className="text-xs text-slate-500">v{previewPub.currentVersion} · {previewPub.status} · {previewPub.visibility}</p>
              </div>
              <div className="flex items-center gap-2">
                <a href={previewPub.previewUrl} target="_blank" rel="noopener noreferrer" className="ht-button ht-button--secondary ht-button--sm">
                  <Download className="w-3.5 h-3.5" /> Open File
                </a>
                <button type="button" onClick={() => setPreviewPub(null)} aria-label="Close preview" className="p-1.5 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 dark:bg-slate-900 overflow-hidden flex items-center justify-center">
              {previewPub.versions[0]?.mimeType.startsWith('image/') ? (
                <img src={previewPub.previewUrl} alt={previewPub.title} className="max-h-full max-w-full object-contain" />
              ) : previewPub.versions[0]?.mimeType.startsWith('video/') ? (
                <video src={previewPub.previewUrl} controls className="max-h-full max-w-full" />
              ) : (
                <iframe title={previewPub.title} src={previewPub.previewUrl} className="w-full h-full border-0" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* VERSION HISTORY & REPLACE FILE MODAL */}
      {historyPub && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#111c31] border border-slate-300 dark:border-slate-700 w-full max-w-2xl max-h-[86vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--ht-border)]">
              <h3 className="font-bold text-[#102d50] dark:text-white">Version History: {historyPub.title}</h3>
              <button type="button" onClick={() => setHistoryPub(null)} aria-label="Close version history" className="p-1.5 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-5">
              <form onSubmit={handleUploadVersion} className="border border-[var(--ht-border)] p-4 space-y-3 bg-[#fbf8f3] dark:bg-[#0f1b2f]">
                <h4 className="text-sm font-bold text-[#102d50] dark:text-white">Upload Replacement Version</h4>
                <input
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.mp4,.webm"
                  onChange={(e) => setReplacementFile(e.target.files?.[0] ?? null)}
                  className="block text-xs"
                />
                <input
                  placeholder="Revision note (e.g. Fixed page 4 typo)"
                  className="ht-input h-9 text-xs"
                  value={replacementNote}
                  onChange={(e) => setReplacementNote(e.target.value)}
                />
                <button type="submit" disabled={uploadingVersion || !replacementFile} className="ht-button ht-button--primary ht-button--sm">
                  {uploadingVersion ? 'Uploading...' : 'Save New Version'}
                </button>
              </form>

              <div className="divide-y divide-[var(--ht-border)]">
                {historyPub.versions.map((v) => (
                  <div key={v.version} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-bold text-[#102d50] dark:text-white">
                        v{v.version} · {v.originalFileName} ({formatBytes(v.sizeBytes)})
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        {v.uploadedBy} · {v.uploadedAt.slice(0, 16).replace('T', ' ')} · {v.scanStatus}
                      </div>
                      {v.changeNote && <div className="text-slate-500 italic">{v.changeNote}</div>}
                    </div>
                    <a
                      href={`${historyPub.previewUrl}?version=${v.version}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ht-button ht-button--secondary ht-button--sm"
                    >
                      Open v{v.version}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
