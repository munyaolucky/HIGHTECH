import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  FileCheck2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { formatNairobiDateTime } from '../../college-events/countdown/countdown.engine';
import { DEFAULT_CERTIFICATE_TEMPLATES } from './certificate.template';
import {
  CERTIFICATE_TYPE_LABELS,
  VALID_CERTIFICATE_TYPES,
  type CertificateAuditLog,
  type CertificateRecord,
  type CertificateType,
} from './certificate.types';
import { certificatesApi } from './certificates.api';

const STATUS_CLASS: Record<string, string> = {
  DRAFT: 'text-slate-600 dark:text-slate-300',
  PENDING_APPROVAL: 'text-amber-800 dark:text-amber-300',
  APPROVED: 'text-sky-800 dark:text-sky-300',
  GENERATED: 'text-indigo-700 dark:text-indigo-300',
  ISSUED: 'text-emerald-700 dark:text-emerald-300',
  REVOKED: 'text-red-700 dark:text-red-300',
  SUPERSEDED: 'text-amber-700 dark:text-amber-300',
  REPLACED: 'text-slate-500 dark:text-slate-400',
};

export function CertificateManagementDesk() {
  const [records, setRecords] = useState<CertificateRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [issuedLink, setIssuedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [selectedDetail, setSelectedDetail] = useState<{
    certificate: CertificateRecord;
    auditLogs: CertificateAuditLog[];
  } | null>(null);

  const [form, setForm] = useState({
    studentId: '',
    studentName: '',
    qualificationId: 'qual-general',
    qualificationName: '',
    awardingBodyName: 'HIGHTECH COLLEGE',
    awardClassification: '',
    programmeCode: 'ICT',
    certificateType: 'DIPLOMA' as CertificateType,
    templateId: DEFAULT_CERTIFICATE_TEMPLATES[0].id,
    completionDate: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await certificatesApi.listAll(statusFilter);
      setRecords(list);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to load certificate registry.',
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setLoading(false);
      return;
    }
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('create');
    setNotice(null);
    try {
      const created = await certificatesApi.create(form);
      setShowCreate(false);
      setForm({
        studentId: '',
        studentName: '',
        qualificationId: 'qual-general',
        qualificationName: '',
        awardingBodyName: 'HIGHTECH COLLEGE',
        awardClassification: '',
        programmeCode: 'ICT',
        certificateType: 'DIPLOMA',
        templateId: DEFAULT_CERTIFICATE_TEMPLATES[0].id,
        completionDate: '',
      });
      setNotice({ tone: 'ok', text: `Created draft certificate ${created.certificateNumber}.` });
      await load();
    } catch (err) {
      setNotice({ tone: 'err', text: err instanceof Error ? err.message : 'Failed to create certificate.' });
    } finally {
      setBusy(null);
    }
  };

  const runAction = async (id: string, label: string, fn: () => Promise<unknown>) => {
    setBusy(`${label}-${id}`);
    setNotice(null);
    setIssuedLink(null);
    try {
      const res = await fn();
      if (label === 'issue' && res && typeof res === 'object' && 'verificationUrl' in res) {
        const url = (res as CertificateRecord).verificationUrl;
        if (url) setIssuedLink(url);
      }
      setNotice({ tone: 'ok', text: `Certificate ${label} completed.` });
      await load();
      if (selectedDetail?.certificate.id === id) {
        const detail = await certificatesApi.getDetail(id);
        setSelectedDetail(detail);
      }
    } catch (err) {
      setNotice({ tone: 'err', text: err instanceof Error ? err.message : `Failed to ${label} certificate.` });
    } finally {
      setBusy(null);
    }
  };

  const handleInspect = async (id: string) => {
    try {
      const detail = await certificatesApi.getDetail(id);
      setSelectedDetail(detail);
    } catch (err) {
      setNotice({ tone: 'err', text: err instanceof Error ? err.message : 'Unable to load audit log.' });
    }
  };

  const copyLink = async () => {
    if (!issuedLink || typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(issuedLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-[var(--ht-text)]">
            Certificate Issuance &amp; QR Verification Registry
          </h3>
          <p className="text-xs text-[var(--ht-text-muted)]">
            Lifecycle: Draft → Pending Approval → Approved → Generated → Issued. Revoked records are retained permanently for audit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter certificates by status"
            className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] px-3 py-2 text-xs font-semibold text-[var(--ht-text)]"
          >
            {['ALL', 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'GENERATED', 'ISSUED', 'REVOKED', 'SUPERSEDED', 'REPLACED'].map((s) => (
              <option key={s} value={s}>
                {s === 'ALL' ? 'All statuses' : s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] px-3 py-2 text-xs font-bold text-[var(--ht-text)] cursor-pointer"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer"
          >
            <Plus size={14} aria-hidden="true" />
            <span>{showCreate ? 'Close' : 'New Certificate Draft'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role={notice.tone === 'err' ? 'alert' : 'status'}
          className={
            notice.tone === 'err'
              ? 'rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-semibold text-red-800 dark:text-red-200'
              : 'rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200'
          }
        >
          {notice.text}
        </div>
      )}

      {issuedLink && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2 text-xs">
          <p className="font-extrabold text-amber-900 dark:text-amber-200">
            One-Time Verification Link (embedded in issued PDF QR — only its hash is stored):
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 break-all rounded bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-[11px] text-[var(--ht-text)] border border-[var(--ht-border)]">
              {issuedLink}
            </code>
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#102D50] px-3 py-1.5 font-bold text-white cursor-pointer"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4 text-xs"
        >
          <h4 className="text-sm font-extrabold text-[var(--ht-text)]">Draft New Certificate</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Student UID *</span>
              <input
                required
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Graduate Full Name *</span>
              <input
                required
                value={form.studentName}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Programme Code (for serial) *</span>
              <input
                required
                value={form.programmeCode}
                onChange={(e) => setForm({ ...form, programmeCode: e.target.value.toUpperCase() })}
                placeholder="ICT"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 font-mono text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Certificate Type</span>
              <select
                value={form.certificateType}
                onChange={(e) => setForm({ ...form, certificateType: e.target.value as CertificateType })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              >
                {VALID_CERTIFICATE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {CERTIFICATE_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-bold text-[var(--ht-text-muted)]">Qualification Name *</span>
              <input
                required
                value={form.qualificationName}
                onChange={(e) => setForm({ ...form, qualificationName: e.target.value })}
                placeholder="Diploma in Information Communication Technology"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Award Classification</span>
              <input
                value={form.awardClassification}
                onChange={(e) => setForm({ ...form, awardClassification: e.target.value })}
                placeholder="Distinction / Credit / Pass"
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Awarding Body</span>
              <input
                value={form.awardingBodyName}
                onChange={(e) => setForm({ ...form, awardingBodyName: e.target.value })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[var(--ht-text-muted)]">Template</span>
              <select
                value={form.templateId}
                onChange={(e) => setForm({ ...form, templateId: e.target.value })}
                className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
              >
                {DEFAULT_CERTIFICATE_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={busy === 'create'}
              className="rounded-lg bg-[#1769AA] px-4 py-2 font-extrabold text-white cursor-pointer"
            >
              {busy === 'create' ? 'Allocating Serial...' : 'Create Draft'}
            </button>
          </div>
        </form>
      )}

      {/* Registry Table */}
      <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--ht-border)] bg-[var(--ht-surface-muted)] text-[11px] uppercase tracking-wider text-[var(--ht-text-subtle)]">
            <tr>
              <th className="px-4 py-3">Serial / Type</th>
              <th className="px-4 py-3">Graduate</th>
              <th className="px-4 py-3">Qualification</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ht-border)]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-[var(--ht-text-muted)]">
                  Loading certificate records...
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[var(--ht-text-muted)]">
                  <Award size={20} className="mx-auto mb-1 text-[var(--ht-text-subtle)]" aria-hidden="true" />
                  No certificate records match this filter.
                </td>
              </tr>
            ) : (
              records.map((rec) => (
                <tr key={rec.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-[var(--ht-text)]">{rec.certificateNumber}</p>
                    <p className="text-[11px] text-[var(--ht-text-subtle)]">
                      {CERTIFICATE_TYPE_LABELS[rec.certificateType]}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[var(--ht-text)]">{rec.studentName}</p>
                    <p className="font-mono text-[11px] text-[var(--ht-text-subtle)]">{rec.studentId}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[var(--ht-text)]">{rec.qualificationName}</p>
                    <p className="text-[11px] text-[var(--ht-text-muted)]">
                      {rec.awardClassification || 'Standard Award'}
                      {rec.issuedAt ? ` · Issued ${formatNairobiDateTime(rec.issuedAt)}` : ''}
                    </p>
                    {rec.correctionNote && (
                      <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
                        Correction note: {rec.correctionNote}
                      </p>
                    )}
                  </td>
                  <td className={`px-4 py-3 font-extrabold ${STATUS_CLASS[rec.status] ?? ''}`}>
                    {rec.status.replace(/_/g, ' ')}
                  </td>
                  <td className="px-4 py-3 space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {rec.status === 'DRAFT' && (
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => void runAction(rec.id, 'submit', () => certificatesApi.submit(rec.id))}
                          className="rounded border border-[var(--ht-border)] px-2.5 py-1 font-bold text-[var(--ht-text)] cursor-pointer"
                        >
                          Submit
                        </button>
                      )}
                      {rec.status === 'PENDING_APPROVAL' && (
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => void runAction(rec.id, 'approve', () => certificatesApi.approve(rec.id))}
                          className="rounded bg-[#1769AA] px-2.5 py-1 font-bold text-white cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {(rec.status === 'APPROVED' || rec.status === 'GENERATED') && (
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => void runAction(rec.id, 'generate', () => certificatesApi.generate(rec.id))}
                          className="rounded border border-[var(--ht-border)] px-2.5 py-1 font-bold text-[var(--ht-text)] cursor-pointer"
                        >
                          Generate PDF
                        </button>
                      )}
                      {rec.status === 'GENERATED' && (
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => void runAction(rec.id, 'issue', () => certificatesApi.issue(rec.id))}
                          className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 font-bold text-white cursor-pointer"
                        >
                          <FileCheck2 size={11} />
                          <span>Issue</span>
                        </button>
                      )}
                      {rec.status === 'ISSUED' && (
                        <a
                          href={certificatesApi.downloadUrl(rec.id)}
                          className="inline-flex items-center gap-1 rounded bg-[#102D50] px-2.5 py-1 font-bold text-white"
                        >
                          <Download size={11} />
                          <span>PDF</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleInspect(rec.id)}
                        className="rounded border border-[var(--ht-border)] px-2.5 py-1 font-semibold text-[var(--ht-text-muted)] cursor-pointer"
                      >
                        Audit
                      </button>
                    </div>
                    {(rec.status === 'ISSUED' || rec.status === 'APPROVED' || rec.status === 'GENERATED' || rec.status === 'REVOKED') && (
                      <div className="flex flex-wrap items-center gap-1">
                        <input
                          placeholder="Reason for revoke / replace"
                          value={reasonDrafts[rec.id] ?? ''}
                          onChange={(e) => setReasonDrafts({ ...reasonDrafts, [rec.id]: e.target.value })}
                          className="w-40 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-2 py-1 text-[11px] text-[var(--ht-text)]"
                        />
                        {rec.status !== 'REVOKED' && (
                          <button
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() =>
                              void runAction(rec.id, 'revoke', () =>
                                certificatesApi.revoke(rec.id, reasonDrafts[rec.id] ?? '')
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-red-300 dark:border-red-800 px-2 py-1 text-[10px] font-bold text-red-700 dark:text-red-300 cursor-pointer"
                          >
                            <ShieldAlert size={10} />
                            <span>Revoke</span>
                          </button>
                        )}
                        {(rec.status === 'ISSUED' || rec.status === 'REVOKED') && (
                          <button
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() =>
                              void runAction(rec.id, 'replace', () =>
                                certificatesApi.replace(rec.id, { reason: reasonDrafts[rec.id] ?? '' })
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-[var(--ht-border)] px-2 py-1 text-[10px] font-bold text-[var(--ht-text)] cursor-pointer"
                          >
                            <RotateCcw size={10} />
                            <span>Replace</span>
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Audit Trail Drawer */}
      {selectedDetail && (
        <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h4 className="font-extrabold text-[var(--ht-text)]">
              Audit Trail · {selectedDetail.certificate.certificateNumber}
            </h4>
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="text-[var(--ht-text-muted)] hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>
          {selectedDetail.certificate.documentHash && (
            <p className="font-mono text-[11px] text-[var(--ht-text-subtle)] break-all">
              SHA-256: {selectedDetail.certificate.documentHash}
            </p>
          )}
          <div className="divide-y divide-[var(--ht-border)]">
            {selectedDetail.auditLogs.map((log) => (
              <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-bold text-[var(--ht-text)]">{log.action}</span>
                  {log.previousStatus && log.newStatus && (
                    <span className="text-[var(--ht-text-muted)]">
                      {' '}
                      · {log.previousStatus} → {log.newStatus}
                    </span>
                  )}
                  {log.reason && <p className="text-[var(--ht-text-muted)]">{log.reason}</p>}
                </div>
                <span className="font-mono text-[11px] text-[var(--ht-text-subtle)]">
                  {log.actorUid} · {formatNairobiDateTime(log.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default CertificateManagementDesk;
