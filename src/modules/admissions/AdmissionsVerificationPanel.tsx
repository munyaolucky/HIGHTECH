import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  History,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

type DocStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'CHANGES_REQUESTED'
  | 'REJECTED';

interface QueueDocument {
  id: string;
  applicationId: string;
  documentType: string;
  label?: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  status: DocStatus;
  rejectionReason: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  uploadedByName: string;
  uploadedAt: string;
  version: number;
  versionsCount?: number;
  scanStatus?: 'VERIFIED_CLEAN' | 'QUARANTINED';
  checksumSha256?: string | null;
}

interface QueueItem {
  applicationId: string;
  applicationNumber: string;
  studentRegNo: string | null;
  studentName: string;
  email: string;
  programmeName: string;
  intakeName: string;
  summary: {
    uploadedCount: number;
    totalCatalogCount: number;
    requiredTotalCount: number;
    requiredUploadedCount: number;
    requiredVerifiedCount: number;
    progressPct: number;
    overallStatus: DocStatus;
  };
  documents: QueueDocument[];
}

interface QueueStats {
  total: number;
  pending: number;
  underReview: number;
  correctionsRequested: number;
  verified: number;
  rejected: number;
}

interface DocumentDetailData {
  document: QueueDocument & { studentName?: string; studentRegNo?: string | null };
  versions: Array<{
    versionNumber: number;
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    checksumSha256: string | null;
    scanStatus: string;
    uploadedByName: string;
    changeNote: string;
    createdAt: string;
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
    isInternal: boolean;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    actorName: string;
    actorRole: string;
    action: string;
    detail: string;
    createdAt: string;
  }>;
  allowedActions: {
    canApprove: boolean;
    canRequestChanges: boolean;
    canReject: boolean;
    canComment: boolean;
    canAddInternalNote: boolean;
  };
}

function formatStatus(status: DocStatus): { label: string; className: string } {
  switch (status) {
    case 'VERIFIED':
      return { label: 'Verified', className: 'bg-emerald-100 text-emerald-800' };
    case 'UNDER_REVIEW':
      return { label: 'Under Review', className: 'bg-blue-100 text-blue-800' };
    case 'CHANGES_REQUESTED':
      return {
        label: 'Correction Requested',
        className: 'bg-amber-100 text-amber-900 border border-amber-300',
      };
    case 'REJECTED':
      return { label: 'Rejected (Final)', className: 'bg-red-100 text-red-800' };
    default:
      return { label: 'Pending', className: 'bg-amber-50 text-amber-800 border border-amber-200' };
  }
}

export default function AdmissionsVerificationPanel() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [stats, setStats] = useState<QueueStats>({
    total: 0,
    pending: 0,
    underReview: 0,
    correctionsRequested: 0,
    verified: 0,
    rejected: 0,
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<QueueItem | null>(null);
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; fileName: string; mimeType: string } | null>(null);

  const [fullReviewDocId, setFullReviewDocId] = useState<string | null>(null);
  const [fullDetail, setFullDetail] = useState<DocumentDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentInternal, setCommentInternal] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ status: statusFilter, q: search.trim() });
      const res = await fetch(`/api/admissions/onboarding/verification-queue?${qs.toString()}`, {
        credentials: 'include',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to load verification queue.');
      }
      const nextItems: QueueItem[] = json.data?.items ?? [];
      setItems(nextItems);
      if (json.data?.stats) {
        setStats({
          total: json.data.stats.total ?? 0,
          pending: json.data.stats.pending ?? 0,
          underReview: json.data.stats.underReview ?? 0,
          correctionsRequested: json.data.stats.correctionsRequested ?? 0,
          verified: json.data.stats.verified ?? 0,
          rejected: json.data.stats.rejected ?? 0,
        });
      }
      setSelectedItem((curr) =>
        curr ? nextItems.find((i) => i.applicationId === curr.applicationId) ?? null : null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load verification queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const loadFullDetail = useCallback(async (docId: string) => {
    setFullReviewDocId(docId);
    setDetailLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admissions/onboarding/documents/${encodeURIComponent(docId)}/detail`,
        { credentials: 'include' }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to load document review details.');
      }
      setFullDetail(json.data as DocumentDetailData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load document review details.');
      setFullDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleReview = async (
    doc: QueueDocument,
    status: 'UNDER_REVIEW' | 'VERIFIED' | 'CHANGES_REQUESTED' | 'REJECTED'
  ) => {
    if (doc.scanStatus && doc.scanStatus !== 'VERIFIED_CLEAN') {
      setError('This file cannot be reviewed until it passes security validation (VERIFIED_CLEAN).');
      return;
    }
    const reason = (feedbackDrafts[doc.id] ?? '').trim();
    if ((status === 'CHANGES_REQUESTED' || status === 'REJECTED') && reason.length < 5) {
      setError(
        status === 'CHANGES_REQUESTED'
          ? 'Enter a correction reason of at least 5 characters so the student knows what to fix.'
          : 'Enter a final rejection reason of at least 5 characters.'
      );
      return;
    }

    setBusyDocId(doc.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admissions/onboarding/documents/${encodeURIComponent(doc.id)}/review`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status,
            rejectionReason:
              status === 'CHANGES_REQUESTED' || status === 'REJECTED' ? reason : undefined,
            comment: reason || undefined,
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to save review decision.');
      }
      const notifMsg = json.data?.notification?.created
        ? ' Student notified in-app.'
        : '';
      setNotice(`Document ${doc.label || doc.documentType} marked as ${status.replace(/_/g, ' ')}.${notifMsg}`);
      setFeedbackDrafts((prev) => ({ ...prev, [doc.id]: '' }));
      await loadQueue();
      if (fullReviewDocId === doc.id) {
        await loadFullDetail(doc.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review decision.');
    } finally {
      setBusyDocId(null);
    }
  };

  const handlePreview = async (docId: string, fileName: string, mimeType: string, versionNumber?: number) => {
    try {
      const qs = versionNumber ? `?version=${versionNumber}` : '';
      const res = await fetch(
        `/api/admissions/onboarding/documents/${encodeURIComponent(docId)}/preview-token${qs}`,
        { credentials: 'include' }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.data?.previewUrl) {
        throw new Error(json?.error || 'Unable to open document preview.');
      }
      setPreview({
        url: json.data.previewUrl,
        fileName: versionNumber ? `${fileName} (v${versionNumber})` : fileName,
        mimeType,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open document preview.');
    }
  };

  const handleAddComment = async () => {
    if (!fullReviewDocId || commentText.trim().length < 2) return;
    setCommentBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admissions/onboarding/documents/${encodeURIComponent(fullReviewDocId)}/comments`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            body: commentText.trim(),
            isInternal: commentInternal,
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Could not save comment.');
      }
      setCommentText('');
      setCommentInternal(false);
      await loadFullDetail(fullReviewDocId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'In Verification Queue', value: stats.total, color: 'text-[#102D50]' },
          { label: 'Pending Review', value: stats.pending, color: 'text-amber-700' },
          { label: 'Correction Requested', value: stats.correctionsRequested, color: 'text-amber-800' },
          { label: 'Verified Profiles', value: stats.verified, color: 'text-emerald-700' },
          { label: 'Rejected (Final)', value: stats.rejected, color: 'text-red-700' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-medium text-slate-500">{kpi.label}</div>
            <div className={`mt-1 text-2xl font-extrabold font-mono tabular-nums ${kpi.color}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {/* Search & filter bar */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, REG NO, or application no."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter verification status"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Review</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="CHANGES_REQUESTED">Correction Requested</option>
              <option value="VERIFIED">Verified</option>
              <option value="REJECTED">Rejected (Final)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => void loadQueue()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading document verification queue...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No student admission documents are currently awaiting review.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">REG NO / App No.</th>
                  <th className="px-4 py-3 font-semibold">Documents</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const st = formatStatus(item.summary.overallStatus);
                  return (
                    <tr key={item.applicationId} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{item.studentName}</div>
                        <div className="text-[11px] text-slate-500">{item.programmeName}</div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        <div className="font-semibold text-[#1769AA]">
                          {item.studentRegNo || 'Pending'}
                        </div>
                        <div className="text-[11px] text-slate-500">{item.applicationNumber}</div>
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {item.summary.requiredVerifiedCount}/{item.summary.requiredTotalCount} required verified
                        <div className="text-[11px] text-slate-500">
                          {item.summary.uploadedCount} uploaded total
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}>
                          {item.summary.overallStatus === 'VERIFIED' && <CheckCircle2 size={12} />}
                          {item.summary.overallStatus === 'PENDING' && <Clock size={12} />}
                          {item.summary.overallStatus === 'CHANGES_REQUESTED' && <AlertTriangle size={12} />}
                          {item.summary.overallStatus === 'REJECTED' && <AlertCircle size={12} />}
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102D50]"
                        >
                          <FileCheck2 size={13} />
                          <span>{item.summary.overallStatus === 'VERIFIED' ? 'View' : 'Review'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Drawer / Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1769AA]">
                  Document Verification Review
                </div>
                <h3 className="text-base font-extrabold text-[#102D50] mt-0.5">
                  {selectedItem.studentName}
                </h3>
                <p className="text-xs text-slate-600 font-mono">
                  {selectedItem.studentRegNo || 'REG NO Pending'} · {selectedItem.applicationNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedItem(null);
                  setFullReviewDocId(null);
                  setFullDetail(null);
                }}
                aria-label="Close review modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {selectedItem.documents.map((doc) => {
                const st = formatStatus(doc.status);
                const isBusy = busyDocId === doc.id;
                const isClean = (doc.scanStatus ?? 'VERIFIED_CLEAN') === 'VERIFIED_CLEAN';
                return (
                  <div key={doc.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {doc.label || doc.documentType.replace(/_/g, ' ')}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-700">
                            v{doc.version}
                          </span>
                          {isClean ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              <ShieldCheck size={11} />
                              VERIFIED_CLEAN
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-800">
                              <ShieldAlert size={11} />
                              QUARANTINED
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {doc.fileName} · Uploaded {new Date(doc.uploadedAt).toLocaleString()}
                        </div>
                        {doc.rejectionReason && (
                          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5">
                            Recorded feedback: {doc.rejectionReason}
                          </p>
                        )}
                      </div>
                      <span className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}>
                        {st.label}
                      </span>
                    </div>

                    {!isClean && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                        Review actions are locked because this file did not pass security validation.
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handlePreview(doc.id, doc.fileName, doc.mimeType)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye size={13} />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void loadFullDetail(doc.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        <History size={13} />
                        <span>Open Full Review</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || !isClean}
                        onClick={() => void handleReview(doc, 'UNDER_REVIEW')}
                        className="rounded-lg border border-blue-300 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                      >
                        Mark Under Review
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || !isClean}
                        onClick={() => void handleReview(doc, 'VERIFIED')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Approve / Verify
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        type="text"
                        value={feedbackDrafts[doc.id] ?? ''}
                        onChange={(e) =>
                          setFeedbackDrafts((prev) => ({ ...prev, [doc.id]: e.target.value }))
                        }
                        placeholder="Feedback / reason (required for Request Correction or Final Rejection, min 5 chars)"
                        className="flex-1 min-w-[240px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={isBusy || !isClean}
                        onClick={() => void handleReview(doc, 'CHANGES_REQUESTED')}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap"
                      >
                        Request Correction
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || !isClean}
                        onClick={() => void handleReview(doc, 'REJECTED')}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 whitespace-nowrap"
                      >
                        Reject (Final)
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Full Review Detail Panel (Versions, Verification History, Comments, Audit Trail) */}
              {fullReviewDocId && (
                <section className="rounded-2xl border border-blue-200 bg-slate-50 p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                        Full Document Review Record
                      </p>
                      <h4 className="text-sm font-extrabold text-[#102D50]">
                        {fullDetail?.document.label || fullDetail?.document.fileName || 'Document details'}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFullReviewDocId(null);
                        setFullDetail(null);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Close panel
                    </button>
                  </div>

                  {detailLoading ? (
                    <p className="text-xs text-slate-500">Loading versions, history, and audit trail...</p>
                  ) : fullDetail ? (
                    <div className="space-y-4">
                      {/* Version History */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                        <h5 className="text-xs font-bold text-slate-900">Document Version History</h5>
                        {!fullDetail.versions.length ? (
                          <p className="text-xs text-slate-500">No historical versions recorded yet.</p>
                        ) : (
                          <ul className="space-y-2">
                            {fullDetail.versions.map((v) => (
                              <li
                                key={v.versionNumber}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="font-mono font-bold text-[#1769AA]">
                                    v{v.versionNumber}
                                  </span>{' '}
                                  <span className="font-medium text-slate-900">{v.fileName}</span>
                                  <p className="text-[11px] text-slate-500">
                                    {v.uploadedByName} · {v.changeNote} · {new Date(v.createdAt).toLocaleString()}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handlePreview(
                                      fullDetail.document.id,
                                      v.fileName,
                                      v.mimeType,
                                      v.versionNumber
                                    )
                                  }
                                  className="rounded-lg border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                                >
                                  Preview v{v.versionNumber}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Verification Decision History */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                        <h5 className="text-xs font-bold text-slate-900">Verification History</h5>
                        {!fullDetail.reviewHistory.length ? (
                          <p className="text-xs text-slate-500">No review decisions recorded yet.</p>
                        ) : (
                          <ol className="space-y-2">
                            {fullDetail.reviewHistory.map((entry) => (
                              <li key={entry.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                                <div className="flex flex-wrap justify-between gap-2">
                                  <span className="font-bold text-slate-900">
                                    {entry.action.replace(/_/g, ' ')}
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    {new Date(entry.decidedAt).toLocaleString()}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {entry.reviewerName} ({entry.reviewerRole})
                                </p>
                                {entry.comment && (
                                  <p className="mt-1 text-slate-700">{entry.comment}</p>
                                )}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>

                      {/* Comments (Internal vs Student-Visible) */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                        <h5 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                          <MessageSquare size={13} />
                          <span>Document Comments</span>
                        </h5>
                        {!fullDetail.comments.length ? (
                          <p className="text-xs text-slate-500">No comments recorded yet.</p>
                        ) : (
                          <ul className="space-y-2">
                            {fullDetail.comments.map((c) => (
                              <li key={c.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                                <div className="flex flex-wrap justify-between gap-2">
                                  <span className="font-bold text-slate-900">{c.authorName}</span>
                                  <span className="text-[11px] text-slate-500">
                                    {new Date(c.createdAt).toLocaleString()}
                                  </span>
                                </div>
                                <p className="mt-1 text-slate-700">{c.body}</p>
                                {c.isInternal && (
                                  <span className="mt-1.5 inline-block rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                    Internal note — staff only
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="pt-2 space-y-2">
                          <textarea
                            rows={2}
                            maxLength={1000}
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Write student-visible feedback or an internal staff note..."
                            className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex items-center gap-1.5 text-xs text-slate-600">
                              <input
                                type="checkbox"
                                checked={commentInternal}
                                onChange={(e) => setCommentInternal(e.target.checked)}
                              />
                              Internal note — visible only to authorized staff
                            </label>
                            <button
                              type="button"
                              disabled={commentBusy || commentText.trim().length < 2}
                              onClick={() => void handleAddComment()}
                              className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102D50] disabled:opacity-50"
                            >
                              {commentBusy ? 'Saving...' : 'Save Comment'}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Audit Trail */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                        <h5 className="text-xs font-bold text-slate-900">Document Audit Trail</h5>
                        {!fullDetail.auditLogs.length ? (
                          <p className="text-xs text-slate-500">No audit events recorded for this document.</p>
                        ) : (
                          <ol className="space-y-2">
                            {fullDetail.auditLogs.map((entry) => (
                              <li key={entry.id} className="border-l-2 border-blue-200 pl-3 text-xs">
                                <p className="font-semibold text-slate-900">
                                  {entry.action.replace(/_/g, ' ')}
                                </p>
                                <p className="text-slate-600">{entry.detail}</p>
                                <p className="text-[11px] text-slate-500">
                                  {entry.actorName} · {entry.actorRole} · {new Date(entry.createdAt).toLocaleString()}
                                </p>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </div>
                  ) : null}
                </section>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline private document preview */}
      {preview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <div className="text-xs font-bold text-[#102D50] truncate">{preview.fileName}</div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close document preview"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[420px]">
              {preview.mimeType.startsWith('image/') ? (
                <img
                  src={preview.url}
                  alt={preview.fileName}
                  className="max-h-[70vh] max-w-full rounded-lg border border-slate-200 object-contain"
                />
              ) : (
                <iframe
                  src={preview.url}
                  title={preview.fileName}
                  className="w-full h-[70vh] rounded-lg border border-slate-200 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
