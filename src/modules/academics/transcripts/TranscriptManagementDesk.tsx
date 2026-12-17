import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileCheck2,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { AcademicExportActions } from '../../../components/ui/AcademicExportActions';
import { formatNairobiDateTime } from '../../college-events/countdown/countdown.engine';
import {
  OFFICIAL_RESULT_STATUSES,
  VALID_GRADING_METHODS,
  type AcademicTranscript,
  type GradingMethod,
  type GradingScheme,
  type GradingSchemeBand,
  type TranscriptAuditLog,
  type TranscriptType,
  type UnitAttemptType,
} from './transcript.types';
import { transcriptsApi } from './transcripts.api';

type DeskTab = 'queue' | 'schemes';

const STATUS_TEXT_CLASS: Record<string, string> = {
  DRAFT: 'text-slate-600 dark:text-slate-300',
  PENDING_APPROVAL: 'text-amber-800 dark:text-amber-300',
  APPROVED: 'text-sky-800 dark:text-sky-300',
  ISSUED: 'text-emerald-700 dark:text-emerald-300',
  REVOKED: 'text-red-700 dark:text-red-300',
  SUPERSEDED: 'text-amber-700 dark:text-amber-300',
};

interface EditableUnitRow {
  unitCode: string;
  unitName: string;
  academicYear: string;
  semester: string;
  creditUnits: string;
  courseworkScore: string;
  examinationScore: string;
  finalScore: string;
  resultStatus: string;
  attemptType: UnitAttemptType;
}

function createEmptyUnitRow(): EditableUnitRow {
  return {
    unitCode: '',
    unitName: '',
    academicYear: String(new Date().getFullYear()),
    semester: 'Semester 1',
    creditUnits: '3',
    courseworkScore: '',
    examinationScore: '',
    finalScore: '',
    resultStatus: 'APPROVED',
    attemptType: 'REGULAR',
  };
}

interface EditableBandRow {
  grade: string;
  minimumScore: string;
  maximumScore: string;
  gradePoints: string;
  description: string;
  passing: boolean;
}

function createEmptyBandRow(): EditableBandRow {
  return {
    grade: '',
    minimumScore: '0',
    maximumScore: '100',
    gradePoints: '',
    description: '',
    passing: true,
  };
}

export function TranscriptManagementDesk() {
  const [tab, setTab] = useState<DeskTab>('queue');
  const [transcripts, setTranscripts] = useState<AcademicTranscript[]>([]);
  const [schemes, setSchemes] = useState<GradingScheme[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [issuedLink, setIssuedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Create request form
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestForm, setRequestForm] = useState({
    studentId: '',
    studentName: '',
    admissionNumber: '',
    programmeId: 'prog-general',
    programmeName: '',
    qualificationName: '',
    transcriptType: 'INTERIM' as TranscriptType,
    gradingSchemeId: '',
    purpose: '',
  });

  // Prepare / version snapshot panel
  const [prepareTarget, setPrepareTarget] = useState<AcademicTranscript | null>(null);
  const [prepareType, setPrepareType] = useState<TranscriptType>('INTERIM');
  const [prepareSchemeId, setPrepareSchemeId] = useState('');
  const [prepareCompletionApproved, setPrepareCompletionApproved] = useState(false);
  const [prepareMalpracticeHold, setPrepareMalpracticeHold] = useState(false);
  const [prepareClassification, setPrepareClassification] = useState('');
  const [prepareUnits, setPrepareUnits] = useState<EditableUnitRow[]>([createEmptyUnitRow()]);

  // Revoke reasons per row & detail inspector
  const [revokeReasons, setRevokeReasons] = useState<Record<string, string>>({});
  const [selectedDetail, setSelectedDetail] = useState<{
    transcript: AcademicTranscript;
    auditLogs: TranscriptAuditLog[];
  } | null>(null);

  // Grading scheme editor
  const [showSchemeForm, setShowSchemeForm] = useState(false);
  const [editingSchemeId, setEditingSchemeId] = useState<string | null>(null);
  const [schemeForm, setSchemeForm] = useState({
    name: '',
    code: '',
    method: 'GPA' as GradingMethod,
    maximumScore: '100',
    passingScore: '40',
    maximumGradePoints: '4',
    active: true,
  });
  const [schemeBands, setSchemeBands] = useState<EditableBandRow[]>([createEmptyBandRow()]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, schemeList] = await Promise.all([
        transcriptsApi.listAll(statusFilter),
        transcriptsApi.listGradingSchemes(),
      ]);
      setTranscripts(list);
      setSchemes(schemeList);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to load transcript desk.',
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
    void loadData();
  }, [loadData]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('create-request');
    setNotice(null);
    try {
      const created = await transcriptsApi.request({
        ...requestForm,
        qualificationName: requestForm.qualificationName.trim() || requestForm.programmeName.trim(),
        gradingSchemeId: requestForm.gradingSchemeId || undefined,
      });
      setShowRequestForm(false);
      setRequestForm({
        studentId: '',
        studentName: '',
        admissionNumber: '',
        programmeId: 'prog-general',
        programmeName: '',
        qualificationName: '',
        transcriptType: 'INTERIM',
        gradingSchemeId: '',
        purpose: '',
      });
      setNotice({ tone: 'ok', text: `Created transcript request ${created.transcriptNumber}.` });
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to create transcript request.',
      });
    } finally {
      setBusy(null);
    }
  };

  const openPreparePanel = async (rec: AcademicTranscript) => {
    setNotice(null);
    setBusy(`load-prepare-${rec.id}`);
    try {
      const detail = await transcriptsApi.getDetail(rec.id);
      const t = detail.transcript;
      setPrepareTarget(t);
      setPrepareType(t.transcriptType);
      setPrepareSchemeId(t.gradingSchemeId ?? schemes[0]?.id ?? '');
      setPrepareCompletionApproved(t.transcriptType === 'FINAL' && t.status !== 'DRAFT');
      setPrepareMalpracticeHold(false);
      setPrepareClassification(t.classification ?? '');
      if (t.units && t.units.length > 0) {
        setPrepareUnits(
          t.units.map((u) => ({
            unitCode: u.unitCode,
            unitName: u.unitName,
            academicYear: u.academicYear,
            semester: u.semester,
            creditUnits: String(u.creditUnits),
            courseworkScore: u.courseworkScore !== null && u.courseworkScore !== undefined ? String(u.courseworkScore) : '',
            examinationScore: u.examinationScore !== null && u.examinationScore !== undefined ? String(u.examinationScore) : '',
            finalScore: u.finalScore !== null && u.finalScore !== undefined ? String(u.finalScore) : '',
            resultStatus: u.resultStatus,
            attemptType: u.attemptType,
          }))
        );
      } else {
        setPrepareUnits([createEmptyUnitRow()]);
      }
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to load transcript units.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handlePrepareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prepareTarget) return;
    setBusy('prepare-submit');
    setNotice(null);
    try {
      const payloadUnits = prepareUnits.map((u) => ({
        unitCode: u.unitCode.trim(),
        unitName: u.unitName.trim(),
        academicYear: u.academicYear.trim(),
        semester: u.semester.trim(),
        creditUnits: Number(u.creditUnits),
        courseworkScore: u.courseworkScore.trim() === '' ? null : Number(u.courseworkScore),
        examinationScore: u.examinationScore.trim() === '' ? null : Number(u.examinationScore),
        finalScore: u.finalScore.trim() === '' ? null : Number(u.finalScore),
        resultStatus: u.resultStatus,
        attemptType: u.attemptType,
      }));
      const prepared = await transcriptsApi.prepare(prepareTarget.id, {
        transcriptType: prepareType,
        gradingSchemeId: prepareSchemeId || undefined,
        programmeCompletionApproved: prepareCompletionApproved,
        hasActiveMalpracticeHold: prepareMalpracticeHold,
        classification: prepareClassification.trim() || undefined,
        units: payloadUnits,
      });
      setPrepareTarget(null);
      setNotice({
        tone: 'ok',
        text: `Prepared ${prepared.transcriptNumber} (v${prepared.version}) and queued for approval.`,
      });
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to prepare transcript snapshot.',
      });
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
        const url = (res as AcademicTranscript).verificationUrl;
        if (url) setIssuedLink(url);
      }
      setNotice({ tone: 'ok', text: `Transcript ${label} completed.` });
      await loadData();
      if (selectedDetail?.transcript.id === id) {
        const detail = await transcriptsApi.getDetail(id);
        setSelectedDetail(detail);
      }
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : `Unable to ${label} transcript.`,
      });
    } finally {
      setBusy(null);
    }
  };

  const handleInspect = async (id: string) => {
    setNotice(null);
    try {
      const detail = await transcriptsApi.getDetail(id);
      setSelectedDetail(detail);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to load transcript detail.',
      });
    }
  };

  const copyLink = async () => {
    if (!issuedLink || typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(issuedLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const openNewScheme = () => {
    setEditingSchemeId(null);
    setSchemeForm({
      name: '',
      code: '',
      method: 'GPA',
      maximumScore: '100',
      passingScore: '40',
      maximumGradePoints: '4',
      active: true,
    });
    setSchemeBands([
      { grade: 'A', minimumScore: '70', maximumScore: '100', gradePoints: '4', description: 'Distinction', passing: true },
      { grade: 'B', minimumScore: '60', maximumScore: '69.99', gradePoints: '3', description: 'Credit', passing: true },
      { grade: 'C', minimumScore: '50', maximumScore: '59.99', gradePoints: '2', description: 'Credit', passing: true },
      { grade: 'D', minimumScore: '40', maximumScore: '49.99', gradePoints: '1', description: 'Pass', passing: true },
      { grade: 'F', minimumScore: '0', maximumScore: '39.99', gradePoints: '0', description: 'Fail', passing: false },
    ]);
    setShowSchemeForm(true);
  };

  const openEditScheme = (scheme: GradingScheme) => {
    setEditingSchemeId(scheme.id);
    setSchemeForm({
      name: scheme.name,
      code: scheme.code,
      method: scheme.method,
      maximumScore: String(scheme.maximumScore),
      passingScore: String(scheme.passingScore),
      maximumGradePoints:
        scheme.maximumGradePoints !== null && scheme.maximumGradePoints !== undefined
          ? String(scheme.maximumGradePoints)
          : '',
      active: scheme.active,
    });
    setSchemeBands(
      scheme.bands.map((b) => ({
        grade: b.grade,
        minimumScore: String(b.minimumScore),
        maximumScore: String(b.maximumScore),
        gradePoints: b.gradePoints !== null && b.gradePoints !== undefined ? String(b.gradePoints) : '',
        description: b.description ?? '',
        passing: b.passing,
      }))
    );
    setShowSchemeForm(true);
  };

  const handleSaveScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('save-scheme');
    setNotice(null);
    try {
      const bands: GradingSchemeBand[] = schemeBands.map((b) => ({
        grade: b.grade.trim().toUpperCase(),
        minimumScore: Number(b.minimumScore),
        maximumScore: Number(b.maximumScore),
        gradePoints: b.gradePoints.trim() === '' ? null : Number(b.gradePoints),
        description: b.description.trim() || null,
        passing: b.passing,
      }));
      const payload = {
        name: schemeForm.name.trim(),
        code: schemeForm.code.trim().toUpperCase(),
        method: schemeForm.method,
        maximumScore: Number(schemeForm.maximumScore),
        passingScore: Number(schemeForm.passingScore),
        maximumGradePoints:
          schemeForm.maximumGradePoints.trim() === '' ? null : Number(schemeForm.maximumGradePoints),
        active: schemeForm.active,
        bands,
      };
      if (editingSchemeId) {
        await transcriptsApi.updateGradingScheme(editingSchemeId, payload);
        setNotice({ tone: 'ok', text: `Updated grading scheme ${payload.code}.` });
      } else {
        await transcriptsApi.createGradingScheme(payload);
        setNotice({ tone: 'ok', text: `Created grading scheme ${payload.code}.` });
      }
      setShowSchemeForm(false);
      setEditingSchemeId(null);
      await loadData();
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to save grading scheme.',
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--ht-text)]">
            Academic Transcripts &amp; Grading Schemes
          </h3>
          <p className="text-xs text-[var(--ht-text-muted)]">
            Snapshots accept only approved or published results. Issued transcripts are immutable;
            re-preparing creates a new version and supersedes the prior release on issue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Transcript management sections"
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--ht-surface-muted)] border border-[var(--ht-border)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'queue'}
              onClick={() => setTab('queue')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'queue'
                  ? 'bg-[#102D50] text-white'
                  : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)]'
              }`}
            >
              <FileText size={13} aria-hidden="true" />
              <span>Transcript Queue</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'schemes'}
              onClick={() => setTab('schemes')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'schemes'
                  ? 'bg-[#102D50] text-white'
                  : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)]'
              }`}
            >
              <Layers size={13} aria-hidden="true" />
              <span>Grading Schemes</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] px-3 py-2 text-xs font-semibold text-[var(--ht-text)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Refresh</span>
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
          <p className="font-bold text-amber-900 dark:text-amber-200">
            One-Time Verification Link (embedded in issued transcript QR — only its SHA-256 hash is stored):
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 break-all rounded bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-[11px] text-[var(--ht-text)] border border-[var(--ht-border)]">
              {issuedLink}
            </code>
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#102D50] px-3 py-1.5 font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: TRANSCRIPT QUEUE */}
      {tab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter transcripts by status"
              className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] px-3 py-2 text-xs font-semibold text-[var(--ht-text)]"
            >
              {['ALL', 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'REVOKED', 'SUPERSEDED'].map((s) => (
                <option key={s} value={s}>
                  {s === 'ALL' ? 'All statuses' : s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-2">
              <AcademicExportActions
                ariaLabel="Export transcript queue register"
                onSuccess={(text) => setNotice({ tone: 'ok', text })}
                onError={(text) => setNotice({ tone: 'err', text })}
                items={[
                  {
                    id: 'export-transcript-register-csv',
                    label: 'Export Register CSV',
                    format: 'csv',
                    variant: 'secondary',
                    title: 'Download the filtered transcript register as CSV',
                    onExport: () => transcriptsApi.downloadQueueCsv(statusFilter),
                  },
                ]}
              />
              <button
                type="button"
                onClick={() => setShowRequestForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus size={14} aria-hidden="true" />
                <span>{showRequestForm ? 'Close' : 'New Transcript Request'}</span>
              </button>
            </div>
          </div>

          {showRequestForm && (
            <form
              onSubmit={handleCreateRequest}
              className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4 text-xs"
            >
              <h4 className="text-sm font-bold text-[var(--ht-text)]">Create Transcript Request</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Student UID *</span>
                  <input
                    required
                    value={requestForm.studentId}
                    onChange={(e) => setRequestForm({ ...requestForm, studentId: e.target.value })}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 font-mono text-[var(--ht-text)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Student Full Name *</span>
                  <input
                    required
                    value={requestForm.studentName}
                    onChange={(e) => setRequestForm({ ...requestForm, studentName: e.target.value })}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Admission Number</span>
                  <input
                    value={requestForm.admissionNumber}
                    onChange={(e) => setRequestForm({ ...requestForm, admissionNumber: e.target.value })}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 font-mono text-[var(--ht-text)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Programme Name *</span>
                  <input
                    required
                    value={requestForm.programmeName}
                    onChange={(e) => setRequestForm({ ...requestForm, programmeName: e.target.value })}
                    placeholder="Diploma in Information Communication Technology"
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Qualification Name</span>
                  <input
                    value={requestForm.qualificationName}
                    onChange={(e) => setRequestForm({ ...requestForm, qualificationName: e.target.value })}
                    placeholder="Defaults to programme name"
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Edition</span>
                  <select
                    value={requestForm.transcriptType}
                    onChange={(e) =>
                      setRequestForm({ ...requestForm, transcriptType: e.target.value as TranscriptType })
                    }
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  >
                    <option value="INTERIM">Interim Transcript</option>
                    <option value="FINAL">Final Official Transcript</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Grading Scheme</span>
                  <select
                    value={requestForm.gradingSchemeId}
                    onChange={(e) => setRequestForm({ ...requestForm, gradingSchemeId: e.target.value })}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  >
                    <option value="">Default active scheme</option>
                    {schemes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 md:col-span-2">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Purpose / Notes</span>
                  <input
                    value={requestForm.purpose}
                    onChange={(e) => setRequestForm({ ...requestForm, purpose: e.target.value })}
                    placeholder="Employment verification, university transfer, or graduation archive"
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busy === 'create-request'}
                  className="rounded-lg bg-[#1769AA] px-4 py-2 font-semibold text-white cursor-pointer"
                >
                  {busy === 'create-request' ? 'Creating...' : 'Create Request'}
                </button>
              </div>
            </form>
          )}

          {/* Prepare / New Version Panel */}
          {prepareTarget && (
            <form
              onSubmit={handlePrepareSubmit}
              className="rounded-xl border border-[#1769AA]/40 bg-[var(--ht-surface)] p-5 space-y-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ht-border)] pb-3">
                <div>
                  <h4 className="text-sm font-bold text-[var(--ht-text)]">
                    {prepareTarget.status === 'ISSUED'
                      ? `Prepare Version ${prepareTarget.version + 1} · ${prepareTarget.transcriptNumber}`
                      : `Prepare Snapshot · ${prepareTarget.transcriptNumber}`}
                  </h4>
                  <p className="text-[11px] text-[var(--ht-text-muted)]">
                    {prepareTarget.studentName} · {prepareTarget.programmeName}.
                    {prepareTarget.status === 'ISSUED'
                      ? ' The currently issued version remains valid until this revision is issued.'
                      : ' Only APPROVED or PUBLISHED unit results are accepted by the registry.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrepareTarget(null)}
                  className="text-[var(--ht-text-muted)] hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Transcript Type</span>
                  <select
                    value={prepareType}
                    onChange={(e) => setPrepareType(e.target.value as TranscriptType)}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  >
                    <option value="INTERIM">INTERIM</option>
                    <option value="FINAL">FINAL</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Grading Scheme</span>
                  <select
                    value={prepareSchemeId}
                    onChange={(e) => setPrepareSchemeId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  >
                    {schemes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">
                    Classification Override (optional)
                  </span>
                  <input
                    value={prepareClassification}
                    onChange={(e) => setPrepareClassification(e.target.value)}
                    placeholder="Auto-calculated if blank"
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-5">
                <label className="inline-flex items-center gap-2 font-semibold text-[var(--ht-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prepareCompletionApproved}
                    onChange={(e) => setPrepareCompletionApproved(e.target.checked)}
                  />
                  <span>Programme completion approved (required for FINAL)</span>
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-[var(--ht-text-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prepareMalpracticeHold}
                    onChange={(e) => setPrepareMalpracticeHold(e.target.checked)}
                  />
                  <span>Active examination malpractice hold</span>
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--ht-text)]">Unit Result Rows</span>
                  <button
                    type="button"
                    onClick={() => setPrepareUnits((rows) => [...rows, createEmptyUnitRow()])}
                    className="inline-flex items-center gap-1 rounded border border-[var(--ht-border)] px-2.5 py-1 font-semibold text-[var(--ht-text)] cursor-pointer"
                  >
                    <Plus size={12} aria-hidden="true" />
                    <span>Add Unit</span>
                  </button>
                </div>

                <div className="overflow-x-auto border border-[var(--ht-border)] rounded-lg">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[var(--ht-surface-muted)] border-b border-[var(--ht-border)] text-[var(--ht-text-muted)]">
                      <tr>
                        <th className="px-2 py-2">Code *</th>
                        <th className="px-2 py-2">Unit Title *</th>
                        <th className="px-2 py-2">Year</th>
                        <th className="px-2 py-2">Semester</th>
                        <th className="px-2 py-2">Credits</th>
                        <th className="px-2 py-2">CAT</th>
                        <th className="px-2 py-2">Exam</th>
                        <th className="px-2 py-2">Final</th>
                        <th className="px-2 py-2">Status</th>
                        <th className="px-2 py-2">Attempt</th>
                        <th className="px-2 py-2" aria-label="Remove row" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ht-border)]">
                      {prepareUnits.map((row, idx) => (
                        <tr key={idx}>
                          <td className="p-1.5">
                            <input
                              required
                              value={row.unitCode}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, unitCode: e.target.value } : r))
                                )
                              }
                              placeholder="ICT101"
                              className="w-20 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              required
                              value={row.unitName}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, unitName: e.target.value } : r))
                                )
                              }
                              placeholder="Structured Programming"
                              className="w-40 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={row.academicYear}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, academicYear: e.target.value } : r))
                                )
                              }
                              className="w-20 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={row.semester}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, semester: e.target.value } : r))
                                )
                              }
                              className="w-24 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="0.5"
                              min="0.5"
                              value={row.creditUnits}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, creditUnits: e.target.value } : r))
                                )
                              }
                              className="w-14 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={row.courseworkScore}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, courseworkScore: e.target.value } : r
                                  )
                                )
                              }
                              className="w-14 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={row.examinationScore}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, examinationScore: e.target.value } : r
                                  )
                                )
                              }
                              className="w-14 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={row.finalScore}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, finalScore: e.target.value } : r))
                                )
                              }
                              placeholder="Auto"
                              className="w-16 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={row.resultStatus}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, resultStatus: e.target.value } : r))
                                )
                              }
                              className="rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1"
                            >
                              {OFFICIAL_RESULT_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1.5">
                            <select
                              value={row.attemptType}
                              onChange={(e) =>
                                setPrepareUnits((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, attemptType: e.target.value as UnitAttemptType }
                                      : r
                                  )
                                )
                              }
                              className="rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1"
                            >
                              {(['REGULAR', 'SUPPLEMENTARY', 'REPEAT', 'EXEMPT', 'TRANSFER'] as const).map(
                                (at) => (
                                  <option key={at} value={at}>
                                    {at}
                                  </option>
                                )
                              )}
                            </select>
                          </td>
                          <td className="p-1.5 text-center">
                            {prepareUnits.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Remove unit row ${idx + 1}`}
                                onClick={() =>
                                  setPrepareUnits((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-red-700 dark:text-red-300 hover:opacity-80 cursor-pointer"
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busy === 'prepare-submit'}
                  className="rounded-lg bg-[#1769AA] px-4 py-2 font-semibold text-white cursor-pointer"
                >
                  {busy === 'prepare-submit' ? 'Computing Snapshot...' : 'Save Snapshot for Approval'}
                </button>
              </div>
            </form>
          )}

          {/* Transcript Table */}
          <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--ht-border)] bg-[var(--ht-surface-muted)] text-[11px] font-semibold text-[var(--ht-text-muted)]">
                <tr>
                  <th className="px-4 py-3">Reference / Edition</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Programme &amp; Summary</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ht-border)]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[var(--ht-text-muted)]">
                      Loading transcript queue...
                    </td>
                  </tr>
                ) : transcripts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--ht-text-muted)]">
                      <FileText size={20} className="mx-auto mb-1 text-[var(--ht-text-subtle)]" aria-hidden="true" />
                      No transcript records match this filter.
                    </td>
                  </tr>
                ) : (
                  transcripts.map((rec) => (
                    <tr key={rec.id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold tabular-nums text-[var(--ht-text)]">
                          {rec.transcriptNumber}
                        </p>
                        <p className="text-[11px] text-[var(--ht-text-subtle)] tabular-nums">
                          {rec.transcriptType === 'FINAL' ? 'Final' : 'Interim'} · v{rec.version}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[var(--ht-text)]">{rec.studentName}</p>
                        <p className="font-mono text-[11px] text-[var(--ht-text-subtle)]">
                          {rec.admissionNumber || rec.studentId}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[var(--ht-text)]">{rec.programmeName}</p>
                        <p className="text-[11px] text-[var(--ht-text-muted)] tabular-nums">
                          {rec.cumulativeGpa !== null && rec.cumulativeGpa !== undefined
                            ? `GPA ${rec.cumulativeGpa.toFixed(2)}`
                            : 'Snapshot pending'}
                          {rec.cumulativeAverage !== null && rec.cumulativeAverage !== undefined
                            ? ` · Avg ${rec.cumulativeAverage.toFixed(1)}%`
                            : ''}
                          {rec.classification ? ` · ${rec.classification}` : ''}
                        </p>
                        {rec.correctionRequestNote && (
                          <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
                            Correction note: {rec.correctionRequestNote}
                          </p>
                        )}
                      </td>
                      <td className={`px-4 py-3 font-bold ${STATUS_TEXT_CLASS[rec.status] ?? ''}`}>
                        {rec.status.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3 space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {(rec.status === 'DRAFT' ||
                            rec.status === 'PENDING_APPROVAL' ||
                            rec.status === 'APPROVED') && (
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() => void openPreparePanel(rec)}
                              className="rounded border border-[var(--ht-border)] px-2.5 py-1 font-semibold text-[var(--ht-text)] cursor-pointer whitespace-nowrap"
                            >
                              Prepare
                            </button>
                          )}
                          {rec.status === 'ISSUED' && (
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() => void openPreparePanel(rec)}
                              className="rounded border border-[var(--ht-border)] px-2.5 py-1 font-semibold text-[var(--ht-text)] cursor-pointer whitespace-nowrap"
                            >
                              New Version
                            </button>
                          )}
                          {rec.status === 'PENDING_APPROVAL' && (
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() =>
                                void runAction(rec.id, 'approve', () => transcriptsApi.approve(rec.id))
                              }
                              className="rounded bg-[#1769AA] px-2.5 py-1 font-semibold text-white cursor-pointer whitespace-nowrap"
                            >
                              Approve
                            </button>
                          )}
                          {rec.status === 'APPROVED' && (
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() =>
                                void runAction(rec.id, 'issue', () => transcriptsApi.issue(rec.id))
                              }
                              className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white cursor-pointer whitespace-nowrap"
                            >
                              <FileCheck2 size={11} aria-hidden="true" />
                              <span>Issue</span>
                            </button>
                          )}
                          {rec.status === 'ISSUED' && (
                            <AcademicExportActions
                              compact
                              ariaLabel={`Export issued transcript ${rec.transcriptNumber}`}
                              onSuccess={(text) => setNotice({ tone: 'ok', text })}
                              onError={(text) => setNotice({ tone: 'err', text })}
                              items={[
                                {
                                  id: `row-pdf-${rec.id}`,
                                  label: 'PDF',
                                  format: 'pdf',
                                  variant: 'primary',
                                  onExport: () =>
                                    transcriptsApi.downloadTranscript(rec.id, 'pdf', rec.transcriptNumber),
                                },
                                {
                                  id: `row-csv-${rec.id}`,
                                  label: 'CSV',
                                  format: 'csv',
                                  variant: 'secondary',
                                  onExport: () =>
                                    transcriptsApi.downloadTranscript(rec.id, 'csv', rec.transcriptNumber),
                                },
                              ]}
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => void handleInspect(rec.id)}
                            className="rounded border border-[var(--ht-border)] px-2.5 py-1 font-semibold text-[var(--ht-text-muted)] cursor-pointer whitespace-nowrap"
                          >
                            Inspect
                          </button>
                        </div>

                        {(rec.status === 'APPROVED' || rec.status === 'ISSUED') && (
                          <div className="flex flex-wrap items-center gap-1">
                            <input
                              placeholder="Revocation reason"
                              aria-label={`Revocation reason for ${rec.transcriptNumber}`}
                              value={revokeReasons[rec.id] ?? ''}
                              onChange={(e) =>
                                setRevokeReasons({ ...revokeReasons, [rec.id]: e.target.value })
                              }
                              className="w-36 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-2 py-1 text-[11px] text-[var(--ht-text)]"
                            />
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() =>
                                void runAction(rec.id, 'revoke', () =>
                                  transcriptsApi.revoke(rec.id, revokeReasons[rec.id] ?? '')
                                )
                              }
                              className="inline-flex items-center gap-1 rounded border border-red-300 dark:border-red-800 px-2 py-1 text-[10px] font-bold text-red-700 dark:text-red-300 cursor-pointer whitespace-nowrap"
                            >
                              <ShieldAlert size={10} aria-hidden="true" />
                              <span>Revoke</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Inspector */}
          {selectedDetail && (
            <section className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ht-border)] pb-3">
                <div>
                  <h4 className="font-bold text-[var(--ht-text)]">
                    Snapshot &amp; Audit · {selectedDetail.transcript.transcriptNumber}
                  </h4>
                  <p className="text-[11px] text-[var(--ht-text-muted)]">
                    {selectedDetail.transcript.studentName} · {selectedDetail.transcript.programmeName}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {selectedDetail.transcript.status === 'ISSUED' && (
                    <AcademicExportActions
                      compact
                      ariaLabel={`Export inspected transcript ${selectedDetail.transcript.transcriptNumber}`}
                      onSuccess={(text) => setNotice({ tone: 'ok', text })}
                      onError={(text) => setNotice({ tone: 'err', text })}
                      items={[
                        {
                          id: `inspector-pdf-${selectedDetail.transcript.id}`,
                          label: 'PDF',
                          format: 'pdf',
                          variant: 'primary',
                          onExport: () =>
                            transcriptsApi.downloadTranscript(
                              selectedDetail.transcript.id,
                              'pdf',
                              selectedDetail.transcript.transcriptNumber
                            ),
                        },
                        {
                          id: `inspector-csv-${selectedDetail.transcript.id}`,
                          label: 'CSV',
                          format: 'csv',
                          variant: 'secondary',
                          onExport: () =>
                            transcriptsApi.downloadTranscript(
                              selectedDetail.transcript.id,
                              'csv',
                              selectedDetail.transcript.transcriptNumber
                            ),
                        },
                      ]}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedDetail(null)}
                    className="text-[var(--ht-text-muted)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Close
                  </button>
                </div>
              </div>

              {selectedDetail.transcript.documentHash && (
                <p className="font-mono text-[11px] text-[var(--ht-text-subtle)] break-all">
                  SHA-256: {selectedDetail.transcript.documentHash}
                </p>
              )}

              {selectedDetail.transcript.units && selectedDetail.transcript.units.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-[var(--ht-border)] text-[var(--ht-text-muted)]">
                      <tr>
                        <th className="py-1.5 pr-3">Term</th>
                        <th className="py-1.5 pr-3">Code</th>
                        <th className="py-1.5 pr-3">Unit</th>
                        <th className="py-1.5 pr-3 text-right">Credits</th>
                        <th className="py-1.5 pr-3 text-right">Score</th>
                        <th className="py-1.5 pr-3">Grade</th>
                        <th className="py-1.5 text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ht-border)] tabular-nums">
                      {selectedDetail.transcript.units.map((u, i) => (
                        <tr key={u.id ?? i}>
                          <td className="py-1.5 pr-3 text-[var(--ht-text-muted)]">
                            {u.academicYear} · {u.semester}
                          </td>
                          <td className="py-1.5 pr-3 font-mono font-semibold">{u.unitCode}</td>
                          <td className="py-1.5 pr-3">{u.unitName}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{u.creditUnits}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">
                            {u.finalScore !== null && u.finalScore !== undefined ? u.finalScore.toFixed(1) : '—'}
                          </td>
                          <td className="py-1.5 pr-3 font-bold">{u.grade ?? '—'}</td>
                          <td className="py-1.5 text-right font-mono">
                            {u.gradePoints !== null && u.gradePoints !== undefined ? u.gradePoints.toFixed(2) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="divide-y divide-[var(--ht-border)]">
                {selectedDetail.auditLogs.map((log) => (
                  <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[var(--ht-text)]">{log.action}</span>
                      {log.previousStatus && log.newStatus && (
                        <span className="text-[var(--ht-text-muted)]">
                          {' · '}
                          {log.previousStatus} → {log.newStatus}
                        </span>
                      )}
                      {log.reason && <p className="text-[var(--ht-text-muted)]">{log.reason}</p>}
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--ht-text-subtle)]">
                      {log.actorUid} ·{' '}
                      {formatNairobiDateTime(log.createdAt, {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: GRADING SCHEMES */}
      {tab === 'schemes' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={showSchemeForm ? () => setShowSchemeForm(false) : openNewScheme}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={14} aria-hidden="true" />
              <span>{showSchemeForm ? 'Close Editor' : 'New Grading Scheme'}</span>
            </button>
          </div>

          {showSchemeForm && (
            <form
              onSubmit={handleSaveScheme}
              className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-4 text-xs"
            >
              <h4 className="text-sm font-bold text-[var(--ht-text)]">
                {editingSchemeId ? 'Edit Grading Scheme' : 'Create Grading Scheme'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Scheme Name *</span>
                  <input
                    required
                    value={schemeForm.name}
                    onChange={(e) => setSchemeForm({ ...schemeForm, name: e.target.value })}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Code *</span>
                  <input
                    required
                    disabled={Boolean(editingSchemeId)}
                    value={schemeForm.code}
                    onChange={(e) =>
                      setSchemeForm({ ...schemeForm, code: e.target.value.toUpperCase() })
                    }
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 font-mono text-[var(--ht-text)] disabled:opacity-60"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Method</span>
                  <select
                    disabled={Boolean(editingSchemeId)}
                    value={schemeForm.method}
                    onChange={(e) =>
                      setSchemeForm({ ...schemeForm, method: e.target.value as GradingMethod })
                    }
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-[var(--ht-text)] disabled:opacity-60"
                  >
                    {VALID_GRADING_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Maximum Score</span>
                  <input
                    type="number"
                    required
                    value={schemeForm.maximumScore}
                    onChange={(e) => setSchemeForm({ ...schemeForm, maximumScore: e.target.value })}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 font-mono tabular-nums text-[var(--ht-text)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">Passing Score</span>
                  <input
                    type="number"
                    required
                    value={schemeForm.passingScore}
                    onChange={(e) => setSchemeForm({ ...schemeForm, passingScore: e.target.value })}
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 font-mono tabular-nums text-[var(--ht-text)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ht-text-muted)]">
                    Max Grade Points (optional)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    value={schemeForm.maximumGradePoints}
                    onChange={(e) =>
                      setSchemeForm({ ...schemeForm, maximumGradePoints: e.target.value })
                    }
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 font-mono tabular-nums text-[var(--ht-text)]"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 font-semibold text-[var(--ht-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={schemeForm.active}
                  onChange={(e) => setSchemeForm({ ...schemeForm, active: e.target.checked })}
                />
                <span>Active scheme</span>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--ht-text)]">Non-Overlapping Grade Bands</span>
                  <button
                    type="button"
                    onClick={() => setSchemeBands((b) => [...b, createEmptyBandRow()])}
                    className="inline-flex items-center gap-1 rounded border border-[var(--ht-border)] px-2.5 py-1 font-semibold text-[var(--ht-text)] cursor-pointer"
                  >
                    <Plus size={12} aria-hidden="true" />
                    <span>Add Band</span>
                  </button>
                </div>

                <div className="overflow-x-auto border border-[var(--ht-border)] rounded-lg">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[var(--ht-surface-muted)] border-b border-[var(--ht-border)] text-[var(--ht-text-muted)]">
                      <tr>
                        <th className="px-2 py-2">Grade</th>
                        <th className="px-2 py-2">Min Score</th>
                        <th className="px-2 py-2">Max Score</th>
                        <th className="px-2 py-2">Points</th>
                        <th className="px-2 py-2">Description</th>
                        <th className="px-2 py-2">Passing</th>
                        <th className="px-2 py-2" aria-label="Remove band" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ht-border)]">
                      {schemeBands.map((band, idx) => (
                        <tr key={idx}>
                          <td className="p-1.5">
                            <input
                              required
                              value={band.grade}
                              onChange={(e) =>
                                setSchemeBands((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, grade: e.target.value } : r))
                                )
                              }
                              className="w-16 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="0.01"
                              required
                              value={band.minimumScore}
                              onChange={(e) =>
                                setSchemeBands((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, minimumScore: e.target.value } : r
                                  )
                                )
                              }
                              className="w-20 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="0.01"
                              required
                              value={band.maximumScore}
                              onChange={(e) =>
                                setSchemeBands((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, maximumScore: e.target.value } : r
                                  )
                                )
                              }
                              className="w-20 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={band.gradePoints}
                              onChange={(e) =>
                                setSchemeBands((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, gradePoints: e.target.value } : r
                                  )
                                )
                              }
                              className="w-16 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={band.description}
                              onChange={(e) =>
                                setSchemeBands((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, description: e.target.value } : r
                                  )
                                )
                              }
                              className="w-40 rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-1"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <input
                              type="checkbox"
                              aria-label={`Band ${idx + 1} passing`}
                              checked={band.passing}
                              onChange={(e) =>
                                setSchemeBands((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, passing: e.target.checked } : r
                                  )
                                )
                              }
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            {schemeBands.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Remove band ${idx + 1}`}
                                onClick={() =>
                                  setSchemeBands((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-red-700 dark:text-red-300 cursor-pointer"
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busy === 'save-scheme'}
                  className="rounded-lg bg-[#1769AA] px-4 py-2 font-semibold text-white cursor-pointer"
                >
                  {busy === 'save-scheme' ? 'Saving...' : 'Save Scheme'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {schemes.map((scheme) => (
              <article
                key={scheme.id}
                className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] font-bold text-[#1769AA] dark:text-sky-300">
                      {scheme.code} · {scheme.method} · {scheme.active ? 'Active' : 'Inactive'}
                    </p>
                    <h4 className="text-sm font-bold text-[var(--ht-text)] mt-0.5">{scheme.name}</h4>
                    <p className="text-[11px] text-[var(--ht-text-muted)] tabular-nums">
                      Max {scheme.maximumScore} · Pass {scheme.passingScore}
                      {scheme.maximumGradePoints !== null && scheme.maximumGradePoints !== undefined
                        ? ` · Scale ${scheme.maximumGradePoints.toFixed(1)}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditScheme(scheme)}
                    className="rounded border border-[var(--ht-border)] px-3 py-1 font-semibold text-[var(--ht-text)] cursor-pointer whitespace-nowrap"
                  >
                    Edit
                  </button>
                </div>

                <table className="w-full text-left text-[11px]">
                  <thead className="border-b border-[var(--ht-border)] text-[var(--ht-text-muted)]">
                    <tr>
                      <th className="py-1">Grade</th>
                      <th className="py-1">Range</th>
                      <th className="py-1 text-right">Points</th>
                      <th className="py-1 pl-3">Remark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ht-border)] tabular-nums">
                    {scheme.bands.map((b, i) => (
                      <tr key={b.id ?? i}>
                        <td className="py-1 font-mono font-bold">{b.grade}</td>
                        <td className="py-1 font-mono">
                          {b.minimumScore}–{b.maximumScore}
                        </td>
                        <td className="py-1 text-right font-mono">
                          {b.gradePoints !== null && b.gradePoints !== undefined ? b.gradePoints.toFixed(1) : '—'}
                        </td>
                        <td className="py-1 pl-3 text-[var(--ht-text-muted)]">
                          {b.description || (b.passing ? 'Pass' : 'Fail')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default TranscriptManagementDesk;
