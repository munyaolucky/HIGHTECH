import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import AdmissionNotificationList from '../../admissions/components/AdmissionNotificationList';

type OnboardingStatus =
  | 'MISSING'
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'CHANGES_REQUESTED'
  | 'REJECTED';

interface CatalogItem {
  type: string;
  label: string;
  required: boolean;
  description: string;
}

interface UploadedAdmissionDoc {
  id: string;
  applicationId: string;
  documentType: string;
  label?: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  status: Exclude<OnboardingStatus, 'MISSING'>;
  rejectionReason: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  uploadedAt: string;
  updatedAt: string;
  version: number;
  versionsCount?: number;
  scanStatus?: 'VERIFIED_CLEAN' | 'QUARANTINED';
}

interface DocDetailPayload {
  versions: Array<{
    versionNumber: number;
    fileName: string;
    fileSizeBytes: number;
    uploadedByName: string;
    changeNote: string;
    createdAt: string;
    scanStatus: string;
  }>;
  reviewHistory: Array<{
    id: string;
    status: string;
    action: string;
    comment: string | null;
    reviewerName: string;
    reviewerRole: string;
    decidedAt: string;
  }>;
  comments: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    body: string;
    createdAt: string;
  }>;
}

interface VerificationSummary {
  uploadedCount: number;
  totalCatalogCount: number;
  requiredTotalCount: number;
  requiredUploadedCount: number;
  requiredVerifiedCount: number;
  progressPct: number;
  overallStatus: Exclude<OnboardingStatus, 'MISSING'>;
}

const DEFAULT_CATALOG: CatalogItem[] = [
  {
    type: 'NATIONAL_ID',
    label: 'National ID / Passport',
    required: true,
    description: 'Clear front & back scan of National ID card or Passport bio page.',
  },
  {
    type: 'PASSPORT_PHOTO',
    label: 'Passport Photograph',
    required: true,
    description: 'Recent clear passport-size colour photograph on plain background.',
  },
  {
    type: 'ACADEMIC_CERTIFICATE',
    label: 'KCSE / Academic Certificate',
    required: true,
    description: 'KCSE result slip, certificate, or equivalent entry qualification.',
  },
  {
    type: 'ACADEMIC_TRANSCRIPT',
    label: 'Academic Transcript',
    required: false,
    description: 'Previous college/university transcripts (if transferring or upgrading).',
  },
  {
    type: 'BIRTH_CERTIFICATE',
    label: 'Birth Certificate',
    required: false,
    description: 'Official birth certificate copy (where required by programme).',
  },
  {
    type: 'GUARDIAN_ID',
    label: 'Parent / Guardian ID',
    required: false,
    description: 'Identification copy of primary parent, guardian, or sponsor.',
  },
  {
    type: 'MEDICAL_FORM',
    label: 'Medical Form',
    required: false,
    description: 'Completed institutional medical declaration form (if required).',
  },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function StatusBadge({ status }: { status: OnboardingStatus }) {
  const styles: Record<OnboardingStatus, { label: string; className: string }> = {
    MISSING: {
      label: 'Not uploaded',
      className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    },
    PENDING: {
      label: 'Pending review',
      className: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
    },
    UNDER_REVIEW: {
      label: 'Under review',
      className: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200',
    },
    VERIFIED: {
      label: 'Verified',
      className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200',
    },
    CHANGES_REQUESTED: {
      label: 'Correction required',
      className: 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
    },
    REJECTED: {
      label: 'Rejected — final',
      className: 'bg-red-100 text-red-800 border border-red-300 dark:bg-red-950/60 dark:text-red-200 dark:border-red-900',
    },
  };
  const cfg = styles[status] ?? styles.PENDING;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${cfg.className}`}>
      {status === 'VERIFIED' && <CheckCircle2 size={12} />}
      {(status === 'PENDING' || status === 'UNDER_REVIEW') && <Clock size={12} />}
      {status === 'CHANGES_REQUESTED' && <AlertTriangle size={12} />}
      {status === 'REJECTED' && <AlertCircle size={12} />}
      {cfg.label}
    </span>
  );
}

interface StudentAdmissionDocumentsProps {
  onNotify?: (kind: 'ok' | 'err', message: string) => void;
}

export default function StudentAdmissionDocuments({ onNotify }: StudentAdmissionDocumentsProps) {
  const [catalog, setCatalog] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [documents, setDocuments] = useState<UploadedAdmissionDoc[]>([]);
  const [summary, setSummary] = useState<VerificationSummary>({
    uploadedCount: 0,
    totalCatalogCount: DEFAULT_CATALOG.length,
    requiredTotalCount: 3,
    requiredUploadedCount: 0,
    requiredVerifiedCount: 0,
    progressPct: 0,
    overallStatus: 'PENDING',
  });
  const [studentRegNo, setStudentRegNo] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [preview, setPreview] = useState<{ url: string; fileName: string; mimeType: string } | null>(null);
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [detailByDocId, setDetailByDocId] = useState<Record<string, DocDetailPayload>>({});
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);

  const showMessage = useCallback(
    (kind: 'ok' | 'err', text: string) => {
      setNotice({ kind, text });
      onNotify?.(kind, text);
    },
    [onNotify]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admissions/onboarding/me', { credentials: 'include' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        const docsRes = await fetch('/api/admissions/onboarding/documents', { credentials: 'include' });
        const docsJson = await docsRes.json().catch(() => null);
        if (docsRes.ok && docsJson?.success) {
          setDocuments(Array.isArray(docsJson.data) ? docsJson.data : []);
          if (docsJson.summary) setSummary(docsJson.summary);
          if (Array.isArray(docsJson.catalog)) setCatalog(docsJson.catalog);
        }
        return;
      }
      setStudentRegNo(json.data.student?.registrationNumber ?? '');
      setDocuments(Array.isArray(json.data.documents) ? json.data.documents : []);
      if (json.data.summary) setSummary(json.data.summary);
      if (Array.isArray(json.data.catalog)) setCatalog(json.data.catalog);
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Unable to load admission documents.');
    } finally {
      setLoading(false);
    }
  }, [showMessage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleUpload = async (
    documentType: string,
    file?: File,
    existingDoc?: UploadedAdmissionDoc
  ) => {
    if (!file) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      showMessage('err', 'Only PDF, JPG, PNG, and WEBP documents are accepted.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showMessage('err', 'Maximum document size is 10 MB.');
      return;
    }

    setUploadingType(documentType);
    setNotice(null);
    try {
      const contentBase64 = await fileToBase64(file);
      const isCorrection = existingDoc?.status === 'CHANGES_REQUESTED';
      const endpoint = isCorrection
        ? `/api/admissions/onboarding/documents/${encodeURIComponent(existingDoc.id)}/correction`
        : '/api/admissions/onboarding/documents';

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentType,
          fileName: file.name,
          mimeType: file.type,
          fileSizeBytes: file.size,
          contentBase64,
          changeNote: isCorrection
            ? 'Student uploaded corrected replacement after Admissions feedback.'
            : undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Upload failed security validation.');
      }
      showMessage(
        'ok',
        isCorrection
          ? `${file.name} uploaded as v${json.data?.version ?? (existingDoc.version + 1)} and resubmitted for verification.`
          : `${file.name} uploaded and queued for Admissions verification.`
      );
      if (existingDoc) {
        setDetailByDocId((prev) => {
          const next = { ...prev };
          delete next[existingDoc.id];
          return next;
        });
      }
      await loadData();
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingType(null);
    }
  };

  const handlePreview = async (doc: UploadedAdmissionDoc, versionNumber?: number) => {
    try {
      const qs = versionNumber ? `?version=${versionNumber}` : '';
      const res = await fetch(
        `/api/admissions/onboarding/documents/${encodeURIComponent(doc.id)}/preview-token${qs}`,
        { credentials: 'include' }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.data?.previewUrl) {
        throw new Error(json?.error || 'Unable to generate secure preview link.');
      }
      setPreview({
        url: json.data.previewUrl,
        fileName: versionNumber ? `${doc.fileName} (v${versionNumber})` : doc.fileName,
        mimeType: doc.mimeType,
      });
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Unable to preview document.');
    }
  };

  const toggleHistory = async (doc: UploadedAdmissionDoc) => {
    if (expandedDocId === doc.id) {
      setExpandedDocId(null);
      return;
    }
    setExpandedDocId(doc.id);
    if (detailByDocId[doc.id]) return;

    setDetailLoadingId(doc.id);
    try {
      const res = await fetch(
        `/api/admissions/onboarding/documents/${encodeURIComponent(doc.id)}/detail`,
        { credentials: 'include' }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.data) {
        setDetailByDocId((prev) => ({
          ...prev,
          [doc.id]: {
            versions: Array.isArray(json.data.versions) ? json.data.versions : [],
            reviewHistory: Array.isArray(json.data.reviewHistory) ? json.data.reviewHistory : [],
            comments: Array.isArray(json.data.comments) ? json.data.comments : [],
          },
        }));
      }
    } finally {
      setDetailLoadingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            HIGHTECH INTERNATIONAL COLLEGE · Post-Admission Onboarding
          </p>
          <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white mt-0.5">
            Admission Document Centre
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Upload your required admission documents (PDF, JPG, PNG, or WEBP, max 10 MB). Files remain pending until reviewed by the Admissions Office.
          </p>
          {studentRegNo && (
            <p className="mt-1 text-xs font-mono font-semibold text-[#1769AA] dark:text-blue-400">
              REG NO: {studentRegNo}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw size={13} />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Verification progress bar */}
      <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div>
            <span className="font-bold text-slate-900 dark:text-white">
              Required Documents Verified
            </span>
            <span className="ml-2 text-slate-500 dark:text-slate-400 tabular-nums">
              {summary.requiredVerifiedCount} of {summary.requiredTotalCount} verified · {summary.uploadedCount} uploaded
            </span>
          </div>
          <span className="text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {summary.progressPct}%
          </span>
        </div>
        <progress
          value={summary.progressPct}
          max={100}
          aria-label="Required admission documents verification progress"
          className="w-full h-2 rounded-full overflow-hidden appearance-none bg-slate-200 dark:bg-slate-700 [&::-webkit-progress-bar]:bg-slate-200 dark:[&::-webkit-progress-bar]:bg-slate-700 [&::-webkit-progress-value]:bg-emerald-600 [&::-webkit-progress-value]:rounded-full [&::-moz-progress-bar]:bg-emerald-600 [&::-moz-progress-bar]:rounded-full"
        />
      </div>

      {notice && (
        <div
          role={notice.kind === 'err' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-xs border ${
            notice.kind === 'err'
              ? 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200'
              : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Document checklist */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {catalog.map((item) => {
          const uploaded = documents.find((d) => d.documentType === item.type);
          const status: OnboardingStatus = uploaded ? uploaded.status : 'MISSING';
          const isUploading = uploadingType === item.type;
          const isExpanded = uploaded ? expandedDocId === uploaded.id : false;
          const detail = uploaded ? detailByDocId[uploaded.id] : undefined;
          const canUpload = status === 'MISSING' || status === 'PENDING' || status === 'UNDER_REVIEW' || status === 'CHANGES_REQUESTED';

          return (
            <article
              key={item.type}
              className="p-4 bg-white dark:bg-slate-900 space-y-3"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  <FileText size={18} className="mt-0.5 text-[#1769AA] dark:text-blue-400 shrink-0" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">{item.label}</h3>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {item.required ? 'Required' : 'Optional'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.description}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <StatusBadge status={status} />
                      {uploaded && (
                        <>
                          <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-300">
                            v{uploaded.version}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              uploaded.scanStatus === 'QUARANTINED'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            }`}
                          >
                            <ShieldCheck size={11} />
                            {uploaded.scanStatus === 'QUARANTINED' ? 'Quarantined' : 'File check passed'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                            {uploaded.fileName}
                          </span>
                        </>
                      )}
                    </div>

                    {uploaded?.status === 'CHANGES_REQUESTED' && uploaded.rejectionReason && (
                      <div className="text-xs font-medium text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-lg px-3 py-2 mt-1.5">
                        <span className="font-bold">Admissions feedback: </span>
                        {uploaded.rejectionReason}
                      </div>
                    )}

                    {uploaded?.status === 'REJECTED' && (
                      <div className="text-xs font-medium text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2 mt-1.5 space-y-1">
                        {uploaded.rejectionReason && (
                          <p>
                            <span className="font-bold">Rejection reason: </span>
                            {uploaded.rejectionReason}
                          </p>
                        )}
                        <p className="text-[11px]">
                          This document received a final rejection and cannot be replaced here. Please contact the Admissions Office if you need it reopened.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {uploaded && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handlePreview(uploaded)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Eye size={13} />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleHistory(uploaded)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <History size={13} />
                        <span>{isExpanded ? 'Hide history' : 'History'}</span>
                      </button>
                    </>
                  )}

                  {canUpload && (
                    <label
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap ${
                        status === 'CHANGES_REQUESTED'
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-[#1769AA] hover:bg-[#102D50]'
                      }`}
                    >
                      <Upload size={13} />
                      <span>
                        {isUploading
                          ? 'Checking & Uploading...'
                          : status === 'MISSING'
                          ? 'Upload'
                          : status === 'CHANGES_REQUESTED'
                          ? 'Upload corrected document'
                          : 'Replace'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        disabled={isUploading}
                        className="hidden"
                        onChange={(e) => {
                          void handleUpload(item.type, e.target.files?.[0], uploaded);
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              {uploaded && isExpanded && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-3 text-xs">
                  {detailLoadingId === uploaded.id ? (
                    <p className="text-slate-500">Loading document history...</p>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <div className="font-bold text-slate-800 dark:text-slate-100">
                          Version history
                        </div>
                        {!detail?.versions?.length ? (
                          <p className="text-slate-500">Current submission: v{uploaded.version} — {uploaded.fileName}</p>
                        ) : (
                          <ul className="space-y-1.5">
                            {detail.versions.map((v) => (
                              <li
                                key={v.versionNumber}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
                              >
                                <div className="min-w-0">
                                  <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                                    v{v.versionNumber}
                                  </span>{' '}
                                  <span className="text-slate-800 dark:text-slate-200">{v.fileName}</span>
                                  <p className="text-[11px] text-slate-500">
                                    {v.changeNote} · {new Date(v.createdAt).toLocaleString()}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handlePreview(uploaded, v.versionNumber)}
                                  className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                                >
                                  Preview v{v.versionNumber}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {!!detail?.reviewHistory?.length && (
                        <div className="space-y-1.5">
                          <div className="font-bold text-slate-800 dark:text-slate-100">
                            Verification feedback history
                          </div>
                          <ul className="space-y-1.5">
                            {detail.reviewHistory.map((r) => (
                              <li
                                key={r.id}
                                className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
                              >
                                <div className="flex flex-wrap justify-between gap-1 text-[11px]">
                                  <span className="font-bold text-slate-800 dark:text-slate-100">
                                    {r.action.replace(/_/g, ' ')}
                                  </span>
                                  <span className="text-slate-500">
                                    {new Date(r.decidedAt).toLocaleString()}
                                  </span>
                                </div>
                                {r.comment && (
                                  <p className="mt-1 text-slate-700 dark:text-slate-300">{r.comment}</p>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {!!detail?.comments?.length && (
                        <div className="space-y-1.5">
                          <div className="font-bold text-slate-800 dark:text-slate-100">
                            Messages
                          </div>
                          <ul className="space-y-1.5">
                            {detail.comments.map((c) => (
                              <li
                                key={c.id}
                                className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
                              >
                                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                  {c.authorName} · {new Date(c.createdAt).toLocaleString()}
                                </div>
                                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{c.body}</p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {summary.overallStatus === 'VERIFIED' && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 size={16} />
          <span>All required admission documents have been verified by the Admissions Office.</span>
        </div>
      )}

      {/* Student-facing admission notifications */}
      <AdmissionNotificationList />

      {/* Secure inline preview modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-bold text-[#102D50] dark:text-white truncate">
                {preview.fileName}
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close document preview"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 p-4 flex items-center justify-center min-h-[420px]">
              {preview.mimeType.startsWith('image/') ? (
                <img
                  src={preview.url}
                  alt={preview.fileName}
                  className="max-h-[70vh] max-w-full rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                />
              ) : (
                <iframe
                  src={preview.url}
                  title={preview.fileName}
                  className="w-full h-[70vh] rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
