import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileArchive,
  FileCheck2,
  FileKey2,
  FileText,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

type DownloadablePaper = {
  sessionId: string;
  examId: string;
  examTitle: string;
  examCode: string;
  submittedAt: string | null;
  markedPaperAvailable: boolean;
  resultStatus: string;
};

type DocumentAction = 'question-paper' | 'answer-key' | 'marking-report' | 'examination-pack';

type Props = {
  mode?: 'staff' | 'student' | 'both';
  onNotify?: (type: 'ok' | 'err', message: string) => void;
};

const actionMeta: Record<DocumentAction, { title: string; detail: string; icon: React.ElementType; permission: string }> = {
  'question-paper': {
    title: 'Question paper',
    detail: 'Structured candidate paper with instructions, marks, response spaces and page numbering.',
    icon: BookOpen,
    permission: 'Examinations management',
  },
  'answer-key': {
    title: 'Confidential answer key',
    detail: 'Restricted marking reference. Never expose this document to candidate accounts.',
    icon: FileKey2,
    permission: 'Exam marking',
  },
  'marking-report': {
    title: 'Marking and results report',
    detail: 'Cohort summary, marker records, moderation decisions and result-release status.',
    icon: FileCheck2,
    permission: 'Examination analytics',
  },
  'examination-pack': {
    title: 'Examination pack cover',
    detail: 'Creates a controlled cover sheet for the examination document pack.',
    icon: FileArchive,
    permission: 'Examinations management + exam marking',
  },
};

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    return body?.error || `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

function saveBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export default function ExamPdfCentre({ mode = 'both', onNotify }: Props) {
  const [examId, setExamId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [papers, setPapers] = useState<DownloadablePaper[]>([]);
  const [staffExams, setStaffExams] = useState<Array<{ id: string; code: string; title: string; isPublished: boolean }>>([]);
  const [loadingPapers, setLoadingPapers] = useState(false);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [includeExplanations, setIncludeExplanations] = useState(true);

  const canShowStaff = mode !== 'student';
  const canShowStudent = mode !== 'staff';

  const notify = useCallback((type: 'ok' | 'err', message: string) => {
    if (type === 'ok') {
      setSuccess(message);
      setError('');
    } else {
      setError(message);
      setSuccess('');
    }
    onNotify?.(type, message);
  }, [onNotify]);

  const loadStudentPapers = useCallback(async () => {
    setLoadingPapers(true);
    setError('');
    try {
      const response = await fetch('/api/student/exam-pdfs/available', { credentials: 'include' });
      if (!response.ok) throw new Error(await readError(response));
      const body = await response.json();
      setPapers(Array.isArray(body.data) ? body.data : []);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to load your examination papers.';
      setError(message);
    } finally {
      setLoadingPapers(false);
    }
  }, []);

  useEffect(() => {
    if (canShowStudent) void loadStudentPapers();
  }, [canShowStudent, loadStudentPapers]);

  useEffect(() => {
    if (!canShowStaff) return;
    void fetch('/api/exams/supervisor/studio/exams', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (Array.isArray(body?.data?.exams)) {
          setStaffExams(body.data.exams);
        }
      })
      .catch(() => undefined);
  }, [canShowStaff]);

  const staffActions = useMemo(() => Object.entries(actionMeta) as [DocumentAction, typeof actionMeta[DocumentAction]][], []);

  const downloadStaffDocument = async (action: DocumentAction) => {
    const normalizedId = examId.trim();
    if (!normalizedId) {
      notify('err', 'Enter the examination ID before generating a PDF.');
      return;
    }
    setActiveAction(action);
    setError('');
    setSuccess('');
    try {
      const response = await fetch(`/api/exams/pdf/${encodeURIComponent(normalizedId)}/${action}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/pdf' },
      });
      if (!response.ok) throw new Error(await readError(response));
      const blob = await response.blob();
      if (blob.type && !blob.type.includes('pdf')) throw new Error('The server did not return a PDF document.');
      const disposition = response.headers.get('content-disposition') ?? '';
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
      const filename = filenameMatch?.[1] ?? `${normalizedId}-${action}.pdf`;
      saveBlob(blob, filename);
      notify('ok', `${actionMeta[action].title} generated successfully.`);
    } catch (cause) {
      notify('err', cause instanceof Error ? cause.message : 'PDF generation failed.');
    } finally {
      setActiveAction(null);
    }
  };

  const downloadStaffMarkedPaper = async () => {
    const normalizedSessionId = sessionId.trim();
    if (!normalizedSessionId) {
      notify('err', 'Enter the submitted examination session ID.');
      return;
    }
    setActiveAction('staff-marked-paper');
    try {
      const response = await fetch(`/api/exams/pdf/sessions/${encodeURIComponent(normalizedSessionId)}/marked-paper?includeExplanations=${includeExplanations}`, {
        credentials: 'include',
        headers: { Accept: 'application/pdf' },
      });
      if (!response.ok) throw new Error(await readError(response));
      const blob = await response.blob();
      const disposition = response.headers.get('content-disposition') ?? '';
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
      saveBlob(blob, filenameMatch?.[1] ?? `${normalizedSessionId}-marked-paper.pdf`);
      notify('ok', 'Marked examination paper generated.');
    } catch (cause) {
      notify('err', cause instanceof Error ? cause.message : 'Unable to generate marked paper.');
    } finally {
      setActiveAction(null);
    }
  };

  const downloadStudentPaper = async (paper: DownloadablePaper) => {
    if (!paper.markedPaperAvailable) return;
    setActiveAction(paper.sessionId);
    setError('');
    try {
      const response = await fetch(`/api/student/exam-pdfs/sessions/${encodeURIComponent(paper.sessionId)}/marked-paper`, {
        credentials: 'include',
        headers: { Accept: 'application/pdf' },
      });
      if (!response.ok) throw new Error(await readError(response));
      const blob = await response.blob();
      saveBlob(blob, `${paper.examCode}-marked-answer-paper.pdf`);
      notify('ok', 'Your marked answer paper has been downloaded.');
    } catch (cause) {
      notify('err', cause instanceof Error ? cause.message : 'Unable to download the marked paper.');
    } finally {
      setActiveAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Examination services</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">PDF &amp; Print Centre</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              Generate structured examination papers, restricted marking references, marked scripts and controlled reports.
              Every generated document is recorded in the examination audit trail.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
            <ShieldCheck size={16} /> Role-protected downloads
          </div>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" /> <span>{error}</span>
        </div>
      )}
      {success && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 size={18} /> {success}
        </div>
      )}

      {canShowStaff && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <h3 className="font-semibold text-slate-900">Staff document generation</h3>
            <p className="mt-1 text-sm text-slate-600">The API checks the signed-in staff member’s examination permission before returning each PDF.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="pdf-exam-select">
                Select Examination
              </label>
              <select
                id="pdf-exam-select"
                value={examId}
                onChange={(event) => setExamId(event.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">-- Choose an exam --</option>
                {staffExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.code} — {ex.title} ({ex.isPublished ? 'Published' : 'Draft'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="pdf-exam-id">
                Or Enter Examination ID
              </label>
              <input
                id="pdf-exam-id"
                value={examId}
                onChange={(event) => setExamId(event.target.value)}
                placeholder="Enter the secure examination ID"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {staffActions.map(([action, meta]) => {
              const Icon = meta.icon;
              const busy = activeAction === action;
              return (
                <article key={action} className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-blue-50 p-2 text-blue-800"><Icon size={20} /></div>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-slate-900">{meta.title}</h4>
                      <p className="mt-1 text-sm leading-5 text-slate-600">{meta.detail}</p>
                      <p className="mt-2 text-xs text-slate-500">Permission: {meta.permission}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(activeAction) || !examId.trim()}
                    onClick={() => void downloadStaffDocument(action)}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#123b70] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d2d56] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                    {busy ? 'Generating…' : 'Generate PDF'}
                  </button>
                </article>
              );
            })}
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <h4 className="font-semibold text-slate-900">Marked candidate script (staff)</h4>
            <p className="mt-1 text-sm text-slate-600">Export a submitted candidate script after marking and result release. The server verifies the session and approved result.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input value={sessionId} onChange={(event) => setSessionId(event.target.value)} placeholder="Submitted session ID" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button type="button" disabled={Boolean(activeAction) || !sessionId.trim()} onClick={() => void downloadStaffMarkedPaper()} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {activeAction === 'staff-marked-paper' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Generate marked paper
              </button>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={includeExplanations} onChange={(event) => setIncludeExplanations(event.target.checked)} />
            Include question explanations in marked scripts where the server has an approved explanation.
          </label>
          <p className="text-xs leading-5 text-slate-500">
            Marked scripts and answer keys are sensitive records. Do not share them outside the approved marking and results process.
            The server remains authoritative for access; hiding a control in this interface is not a security boundary.
          </p>
        </section>
      )}

      {canShowStudent && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-900">My marked examination papers</h3>
              <p className="mt-1 text-sm text-slate-600">Only your own submitted examinations are listed. A paper becomes downloadable after the final result is released.</p>
            </div>
            <button type="button" onClick={() => void loadStudentPapers()} disabled={loadingPapers} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              {loadingPapers ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh
            </button>
          </div>
          {loadingPapers ? (
            <div className="flex items-center gap-2 py-8 text-sm text-slate-500"><Loader2 size={18} className="animate-spin" /> Loading your examination records…</div>
          ) : papers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">No submitted examination papers are available for this account.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {papers.map((paper) => (
                <div key={paper.sessionId} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{paper.examTitle}</p>
                    <p className="mt-1 text-xs text-slate-500">{paper.examCode} · Submitted {paper.submittedAt ? new Date(paper.submittedAt).toLocaleString() : '—'}</p>
                    <p className="mt-1 text-xs text-slate-600">Result: {paper.resultStatus}</p>
                  </div>
                  {paper.markedPaperAvailable ? (
                    <button type="button" disabled={Boolean(activeAction)} onClick={() => void downloadStudentPaper(paper)} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
                      {activeAction === paper.sessionId ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Download marked paper
                    </button>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800"><LockKeyhole size={15} /> Awaiting result release</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <footer className="rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-600">
        <strong className="text-slate-800">Print quality:</strong> A4 portrait layout, readable question numbering, candidate instructions,
        marks per question, response spaces, page numbering and text labels alongside colour indicators. Printed black-and-white copies
        retain the words CORRECT, INCORRECT and MANUAL MARKING so meaning is not dependent on colour.
      </footer>
    </div>
  );
}
