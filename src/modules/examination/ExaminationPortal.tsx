import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  EyeOff,
  FileCheck2,
  FileText,
  Layers,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UserCheck,
} from 'lucide-react';
import { AuthContext } from '../../auth/AuthProvider';
import { QUESTION_TYPES_63_COMPLETE } from '../../data/masterFeatureCatalogue';
import { useSyncedPortalTab } from '../../context/PortalShellContext';
import type {
  CandidateQuestionSnapshot,
  CandidateResponseValue,
} from '../../types/examAssessment';
import QuestionRunnerWidget from './components/QuestionRunnerWidget';
import SecureExamSupervisorPanel from './SecureExamSupervisorPanel';
import ExaminationSupervisorDashboard from './ExaminationSupervisorDashboard';
import InvigilatorPortalWorkspace from './InvigilatorPortalWorkspace';
import ModuleDocumentRepository from '../documents/ModuleDocumentRepository';
import ExamTimetableScheduler from './ExamTimetableScheduler';
import ExamPdfCentre from './components/ExamPdfCentre';
import ExaminationStudioWorkspace from './components/ExaminationStudioWorkspace';

type ExamTab =
  | 'schedule'
  | 'questions'
  | 'studio'
  | 'studio_pdf'
  | 'runner'
  | 'marking'
  | 'incidents'
  | 'invigilator'
  | 'supervisor-dashboard'
  | 'supervisor'
  | 'exam_files'
  | 'pdf_centre';

interface QuestionBankRow {
  id: string;
  code: string;
  title: string;
  examBody: string;
  departmentId: string;
  programmeId: string;
  moduleCode: string;
  moduleTitle: string;
  topic: string;
  questionType: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  marks: number;
  prompt: string;
  options?: string[];
  status: 'DRAFT' | 'UNDER_REVIEW' | 'APPROVED' | 'ARCHIVED';
  version: number;
  authorName: string;
  approvedByName?: string;
}

interface ExamPaperRow {
  id: string;
  code: string;
  title: string;
  examBody: string;
  programmeId: string;
  moduleCode: string;
  durationMinutes: number;
  totalMarks: number;
  passMark: number;
  status: string;
  questionIds: string[];
  createdByName?: string;
  publishedByName?: string;
}

interface MarkingSubmissionRow {
  id: string;
  attemptRef: string;
  studentRegNo: string;
  studentName: string;
  moduleCode: string;
  examTitle: string;
  objectiveScore: number;
  manualScore: number;
  totalMarks: number;
  passMark: number;
  aiDraftScore?: number;
  aiDraftFeedback?: string;
  lecturerFeedback?: string;
  moderationStatus: string;
  markedByName?: string;
  approvedByName?: string;
}

interface ProgrammeRow {
  id: string;
  code: string;
  name: string;
}

interface SupervisorIncidentRow {
  id: string;
  sessionId: string;
  studentName: string;
  studentRegNo: string;
  examTitle: string;
  reason: string;
  severity: string;
  status: string;
  createdAt: string;
  reviewerNotes?: string;
}

interface AuditLogRow {
  id: string;
  action: string;
  actorName?: string;
  actor?: string;
  detail: string;
  createdAt?: string;
  timestampIso?: string;
}

interface ExamDashboardData {
  kpis?: {
    totalQuestions: number;
    approvedQuestions: number;
    awaitingReviewQuestions: number;
    draftQuestions: number;
    totalPapers: number;
    publishedPapers: number;
  };
  recentActivity?: AuditLogRow[];
}

interface PaperPreviewQuestion {
  id: string;
  code?: string;
  version?: number;
  questionType: string;
  marks: number;
  prompt: string;
  options?: string[];
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({ success: false, error: 'Invalid server response' }));
  if (!res.ok || !body.success) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body.data as T;
}

export default function ExaminationPortal() {
  const auth = useContext(AuthContext);
  const currentUser = auth?.user ?? null;

  const [activeTab, setActiveTab] = useSyncedPortalTab<ExamTab>('examination', 'questions');
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const notify = (type: 'ok' | 'err', text: string) => setBanner({ type, text });
  const [scheduleSubMode, setScheduleSubMode] = useState<'automated' | 'seating'>('automated');

  // Live backend state
  const [dashboard, setDashboard] = useState<ExamDashboardData | null>(null);
  const [questions, setQuestions] = useState<QuestionBankRow[]>([]);
  const [papers, setPapers] = useState<ExamPaperRow[]>([]);
  const [markings, setMarkings] = useState<MarkingSubmissionRow[]>([]);
  const [programmes, setProgrammes] = useState<ProgrammeRow[]>([]);
  const [invigilatorSessions, setInvigilatorSessions] = useState<
    Array<{
      id: string;
      examCode: string;
      examTitle: string;
      venue: string;
      scheduledDate: string;
      startTime: string;
      endTime: string;
      status: string;
      candidateCount: number;
    }>
  >([]);
  const [incidents, setIncidents] = useState<SupervisorIncidentRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [reportsSummary, setReportsSummary] = useState<{
    totalSubmissions?: number;
    releasedCount?: number;
    passRatePercent?: number;
  } | null>(null);

  // Question Bank state
  const [qSubView, setQSubView] = useState<'bank' | 'catalogue63'>('bank');
  const [qStatusFilter, setQStatusFilter] = useState<'ALL' | 'DRAFT' | 'UNDER_REVIEW' | 'APPROVED'>('ALL');
  const [qSearch, setQSearch] = useState('');
  const [cat63Filter, setCat63Filter] = useState('ALL');
  const [showNewQForm, setShowNewQForm] = useState(false);
  const [newQ, setNewQ] = useState({
    code: '',
    examBody: 'HI_TECH_INTERNAL',
    programmeId: '',
    moduleCode: '',
    topic: '',
    difficulty: 'MEDIUM' as 'EASY' | 'MEDIUM' | 'HARD',
    questionType: 'SINGLE_CHOICE_MCQ',
    marks: 5,
    prompt: '',
    optionsRaw: '',
    correctAnswerKey: '',
  });

  // Assessment Studio state
  const [newPaper, setNewPaper] = useState({
    code: '',
    title: '',
    examBody: 'HI_TECH_INTERNAL',
    programmeId: '',
    moduleCode: '',
    durationMinutes: 60,
    totalMarks: 50,
    passMark: 25,
    selectedQuestionIds: [] as string[],
  });

  // Paper Preview Runner state
  const [previewPaperId, setPreviewPaperId] = useState('');
  const [previewQuestions, setPreviewQuestions] = useState<PaperPreviewQuestion[]>([]);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewQIdx, setPreviewQIdx] = useState(0);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, CandidateResponseValue>>({});

  // Marking & Moderation state
  const [selectedMarkingId, setSelectedMarkingId] = useState('');
  const [manualScoreInput, setManualScoreInput] = useState<number>(0);
  const [lecturerNoteInput, setLecturerNoteInput] = useState('');
  const [moderatorNoteInput, setModeratorNoteInput] = useState('');

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [
        dashRes,
        qRes,
        papersRes,
        markingRes,
        catalogRes,
        reportsRes,
        invigRes,
        supRes,
        supAuditRes,
      ] = await Promise.allSettled([
        apiJson<ExamDashboardData>('/api/exam-admin/dashboard'),
        apiJson<QuestionBankRow[]>('/api/exam-admin/questions'),
        apiJson<ExamPaperRow[]>('/api/exam-admin/papers'),
        apiJson<MarkingSubmissionRow[]>('/api/exam-admin/marking'),
        apiJson<{ programmes?: ProgrammeRow[] }>('/api/academic/catalog'),
        apiJson<{ totalSubmissions?: number; releasedCount?: number; passRatePercent?: number }>(
          '/api/exam-admin/reports'
        ),
        apiJson<{
          sessions?: Array<{
            id: string;
            examCode: string;
            examTitle: string;
            venue: string;
            scheduledDate: string;
            startTime: string;
            endTime: string;
            status: string;
            candidateCount: number;
          }>;
        }>('/api/invigilator/dashboard'),
        apiJson<{ incidents?: SupervisorIncidentRow[] }>('/api/exams/supervisor/sessions'),
        apiJson<{ auditLogs?: AuditLogRow[] }>('/api/exams/supervisor/audit'),
      ]);

      if (dashRes.status === 'fulfilled') setDashboard(dashRes.value);
      if (qRes.status === 'fulfilled') setQuestions(Array.isArray(qRes.value) ? qRes.value : []);
      if (papersRes.status === 'fulfilled') {
        const list = Array.isArray(papersRes.value) ? papersRes.value : [];
        setPapers(list);
        if (list.length > 0 && !previewPaperId) {
          setPreviewPaperId(list[0].id);
        }
      }
      if (markingRes.status === 'fulfilled') {
        const list = Array.isArray(markingRes.value) ? markingRes.value : [];
        setMarkings(list);
        if (list.length > 0 && !selectedMarkingId) {
          setSelectedMarkingId(list[0].id);
          setManualScoreInput(list[0].manualScore ?? 0);
          setLecturerNoteInput(list[0].lecturerFeedback ?? '');
        }
      }
      if (catalogRes.status === 'fulfilled') {
        const progs = Array.isArray(catalogRes.value?.programmes) ? catalogRes.value.programmes : [];
        setProgrammes(progs);
        if (progs.length > 0) {
          setNewQ((prev) => ({ ...prev, programmeId: prev.programmeId || progs[0].id }));
          setNewPaper((prev) => ({ ...prev, programmeId: prev.programmeId || progs[0].id }));
        }
      }
      if (reportsRes.status === 'fulfilled') setReportsSummary(reportsRes.value);
      if (invigRes.status === 'fulfilled') {
        setInvigilatorSessions(
          Array.isArray(invigRes.value?.sessions) ? invigRes.value.sessions : []
        );
      }
      if (supRes.status === 'fulfilled') {
        setIncidents(Array.isArray(supRes.value?.incidents) ? supRes.value.incidents : []);
      }
      if (supAuditRes.status === 'fulfilled') {
        setAuditLogs(
          Array.isArray(supAuditRes.value?.auditLogs) ? supAuditRes.value.auditLogs : []
        );
      }
    } finally {
      setLoading(false);
    }
  }, [previewPaperId, selectedMarkingId]);

  useEffect(() => {
    void loadWorkspace();
  }, []);

  const filteredBank = useMemo(() => {
    const term = qSearch.trim().toLowerCase();
    return questions.filter((q) => {
      const matchesStatus = qStatusFilter === 'ALL' || q.status === qStatusFilter;
      const matchesTerm =
        !term ||
        q.code.toLowerCase().includes(term) ||
        q.moduleCode.toLowerCase().includes(term) ||
        q.topic.toLowerCase().includes(term) ||
        q.prompt.toLowerCase().includes(term);
      return matchesStatus && matchesTerm;
    });
  }, [questions, qStatusFilter, qSearch]);

  const catalogueCategories = useMemo(
    () => ['ALL', ...Array.from(new Set(QUESTION_TYPES_63_COMPLETE.map((c) => c.category)))],
    []
  );

  const filtered63 = useMemo(() => {
    const term = qSearch.trim().toLowerCase();
    return QUESTION_TYPES_63_COMPLETE.filter((item) => {
      const matchesCat = cat63Filter === 'ALL' || item.category === cat63Filter;
      const matchesTerm =
        !term ||
        item.name.toLowerCase().includes(term) ||
        item.code.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term);
      return matchesCat && matchesTerm;
    });
  }, [cat63Filter, qSearch]);

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const options =
        newQ.questionType === 'SINGLE_CHOICE_MCQ' || newQ.questionType === 'MULTIPLE_RESPONSE_MCQ'
          ? newQ.optionsRaw
              .split('|')
              .map((s) => s.trim())
              .filter(Boolean)
          : newQ.questionType === 'TRUE_FALSE'
          ? ['True', 'False']
          : undefined;

      const created = await apiJson<QuestionBankRow>('/api/exam-admin/questions', {
        method: 'POST',
        body: JSON.stringify({
          code: newQ.code.trim() || undefined,
          examBody: newQ.examBody,
          programmeId: newQ.programmeId || programmes[0]?.id,
          moduleCode: newQ.moduleCode.trim(),
          topic: newQ.topic.trim(),
          difficulty: newQ.difficulty,
          questionType: newQ.questionType,
          marks: Number(newQ.marks),
          prompt: newQ.prompt.trim(),
          options,
          correctAnswerKey: newQ.correctAnswerKey.trim(),
        }),
      });
      notify('ok', `Saved draft question ${created.code} v${created.version}.`);
      setShowNewQForm(false);
      setNewQ((prev) => ({ ...prev, code: '', prompt: '', optionsRaw: '', correctAnswerKey: '' }));
      await loadWorkspace();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to save question draft.');
    }
  };

  const handleQuestionTransition = async (
    questionId: string,
    status: 'UNDER_REVIEW' | 'APPROVED' | 'DRAFT',
    comment?: string
  ) => {
    try {
      const updated = await apiJson<QuestionBankRow>(
        `/api/exam-admin/questions/${encodeURIComponent(questionId)}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ status, comment }),
        }
      );
      notify('ok', `${updated.code} transitioned to ${updated.status}.`);
      await loadWorkspace();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to update question status.');
    }
  };

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiJson<ExamPaperRow>('/api/exam-admin/papers', {
        method: 'POST',
        body: JSON.stringify({
          code: newPaper.code.trim() || undefined,
          title: newPaper.title.trim(),
          examBody: newPaper.examBody,
          programmeId: newPaper.programmeId || programmes[0]?.id,
          moduleCode: newPaper.moduleCode.trim(),
          durationMinutes: Number(newPaper.durationMinutes),
          totalMarks: Number(newPaper.totalMarks),
          passMark: Number(newPaper.passMark),
          questionIds: newPaper.selectedQuestionIds,
        }),
      });
      notify('ok', `Created exam blueprint ${created.code}.`);
      setNewPaper((prev) => ({ ...prev, code: '', title: '', selectedQuestionIds: [] }));
      await loadWorkspace();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to create exam paper.');
    }
  };

  const handlePublishPaper = async (paperId: string) => {
    try {
      const updated = await apiJson<ExamPaperRow>(
        `/api/exam-admin/papers/${encodeURIComponent(paperId)}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({ status: 'PUBLISHED' }),
        }
      );
      notify('ok', `Published exam paper ${updated.code}.`);
      await loadWorkspace();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to publish paper.');
    }
  };

  const handleSubmitPaperForApproval = async (paperId: string) => {
    try {
      const updated = await apiJson<ExamPaperRow>(
        `/api/exam-admin/papers/${encodeURIComponent(paperId)}/submit-approval`,
        {
          method: 'POST',
          body: JSON.stringify({ comment: 'Submitted for academic moderation review.' }),
        }
      );
      notify('ok', `${updated.code} submitted for moderation approval.`);
      await loadWorkspace();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to submit paper for approval.');
    }
  };

  const handleLaunchPreview = async (paperId: string) => {
    if (!paperId) return;
    try {
      const data = await apiJson<{
        paper?: ExamPaperRow;
        questions?: PaperPreviewQuestion[];
      }>(`/api/exam-admin/papers/${encodeURIComponent(paperId)}/preview?includeAnswerKey=false`);
      setPreviewPaperId(paperId);
      setPreviewTitle(data.paper?.title || 'Examination Paper Preview');
      setPreviewQuestions(Array.isArray(data.questions) ? data.questions : []);
      setPreviewQIdx(0);
      setPreviewAnswers({});
      setActiveTab('runner');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to load candidate paper preview.');
    }
  };

  const activeMarking = markings.find((m) => m.id === selectedMarkingId) ?? markings[0] ?? null;

  const handleSaveHumanMarking = async () => {
    if (!activeMarking) return;
    try {
      await apiJson(`/api/exam-admin/marking/${encodeURIComponent(activeMarking.id)}/grade`, {
        method: 'POST',
        body: JSON.stringify({
          manualScore: manualScoreInput,
          lecturerFeedback: lecturerNoteInput,
        }),
      });
      notify('ok', `Saved verified score for script ${activeMarking.attemptRef}.`);
      await loadWorkspace();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to save marks.');
    }
  };

  const handleApproveRelease = async () => {
    if (!activeMarking) return;
    try {
      await apiJson(
        `/api/exam-admin/marking/${encodeURIComponent(activeMarking.id)}/approve-release`,
        {
          method: 'POST',
          body: JSON.stringify({ moderatorNote: moderatorNoteInput }),
        }
      );
      notify('ok', `Released moderated result for ${activeMarking.attemptRef}.`);
      await loadWorkspace();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to release result.');
    }
  };

  const handleReviewIncident = async (incidentId: string, status: 'RESOLVED' | 'DISMISSED') => {
    try {
      await apiJson(`/api/exams/supervisor/incidents/${encodeURIComponent(incidentId)}/review`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          reviewerNotes: `Reviewed by ${currentUser?.fullName || 'Examinations Officer'}`,
        }),
      });
      notify('ok', `Incident ${incidentId} updated to ${status}.`);
      await loadWorkspace();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to update incident.');
    }
  };

  const mapToRunnerQuestion = (q: PaperPreviewQuestion): CandidateQuestionSnapshot => {
    let kind: CandidateQuestionSnapshot['kind'] = 'SHORT_ANSWER';
    if (q.questionType === 'SINGLE_CHOICE_MCQ') kind = 'MCQ_SINGLE';
    else if (q.questionType === 'MULTIPLE_RESPONSE_MCQ') kind = 'MCQ_MULTI';
    else if (q.questionType === 'TRUE_FALSE') kind = 'TRUE_FALSE_UNCERTAIN';
    else if (q.questionType === 'NUMERICAL') kind = 'NUMERIC_TOLERANCE';
    else if (q.questionType === 'ESSAY') kind = 'ESSAY_RUBRIC';

    return {
      snapshotId: q.id,
      questionId: q.id,
      code: q.code || q.id,
      version: q.version ?? 1,
      kind,
      catalogueTypeId: 1,
      marks: q.marks,
      prompt: q.prompt,
      autoMarkable: kind === 'MCQ_SINGLE' || kind === 'MCQ_MULTI',
      options: q.options,
    };
  };

  const tabs: { id: ExamTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'schedule', label: 'Schedule & Seating', icon: Calendar },
    { id: 'questions', label: 'Question Bank & 63 Formats', icon: Layers },
    { id: 'studio', label: 'Assessment Studio', icon: BookOpen },
    { id: 'studio_pdf', label: 'PDF-to-Exam Studio', icon: FileCheck2 },
    { id: 'runner', label: 'Live CBT Preview', icon: Code2 },
    { id: 'marking', label: 'Anonymous Marking & Analysis', icon: ClipboardCheck },
    { id: 'incidents', label: 'Incidents & Audit Trail', icon: ShieldAlert },
    { id: 'exam_files', label: 'Examination Files & Papers', icon: FileCheck2 },
    { id: 'pdf_centre', label: 'PDF & Print Centre', icon: FileText },
    { id: 'invigilator', label: 'Invigilator Operations', icon: UserCheck },
    { id: 'supervisor-dashboard', label: 'Supervisor Dashboard', icon: Activity },
    { id: 'supervisor', label: 'Secure Exam Supervisor & Config', icon: Lock },
  ];

  const kpis = dashboard?.kpis;
  const approvedCount = kpis?.approvedQuestions ?? questions.filter((q) => q.status === 'APPROVED').length;
  const totalQCount = kpis?.totalQuestions ?? questions.length;
  const publishedPaperCount = kpis?.publishedPapers ?? papers.filter((p) => p.status === 'PUBLISHED').length;
  const awaitingMarkingCount = markings.filter((m) => m.moderationStatus !== 'RELEASED').length;
  const openIncidentCount = incidents.filter((i) => i.status === 'OPEN').length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">
              HI-TECH Examination &amp; Assessment Governance
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#092c60]">
              Examinations, Question Governance &amp; CBT Operations
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              Governs KNEC, TVET CDACC, KASNEB, and Internal assessments with independent question approval,
              CBT delivery, anonymous marking, and clash-free venue timetabling.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <span className="block text-[11px] text-slate-500">Signed-in Operator</span>
              <strong className="text-[#092c60]">
                {currentUser?.fullName || 'Examination Staff'}
                {currentUser?.roles?.[0] ? ` (${currentUser.roles[0].replace(/_/g, ' ')})` : ''}
              </strong>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadWorkspace()}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={14} /> {loading ? 'Syncing...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
          <div>
            <span className="text-slate-500 block">Approved Bank Items</span>
            <strong className="text-lg font-bold text-slate-900 font-mono tabular-nums">
              {approvedCount}
            </strong>
            <span className="text-slate-500 ml-1.5">/ {totalQCount} total</span>
          </div>
          <div>
            <span className="text-slate-500 block">Published Exam Papers</span>
            <strong className="text-lg font-bold text-slate-900 font-mono tabular-nums">
              {publishedPaperCount}
            </strong>
            <span className="text-slate-500 ml-1.5">/ {papers.length} blueprints</span>
          </div>
          <div>
            <span className="text-slate-500 block">Awaiting Moderation</span>
            <strong className="text-lg font-bold text-amber-700 font-mono tabular-nums">
              {awaitingMarkingCount}
            </strong>
            <span className="text-slate-500 ml-1.5">scripts</span>
          </div>
          <div>
            <span className="text-slate-500 block">Invigilator Sessions</span>
            <strong className="text-lg font-bold text-emerald-700 font-mono tabular-nums">
              {invigilatorSessions.length}
            </strong>
            <span className="text-slate-500 ml-1.5">scheduled</span>
          </div>
          <div>
            <span className="text-slate-500 block">Open Incidents</span>
            <strong className="text-lg font-bold text-slate-900 font-mono tabular-nums">
              {openIncidentCount}
            </strong>
            <span className="text-slate-500 ml-1.5">logged</span>
          </div>
          <div>
            <span className="text-slate-500 block">Catalogue Types</span>
            <strong className="text-lg font-bold text-[#092c60] font-mono tabular-nums">
              {QUESTION_TYPES_63_COMPLETE.length}
            </strong>
            <span className="text-slate-500 ml-1.5">supported formats</span>
          </div>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-4 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-2 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#092c60] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-[#092c60]">
                Examination Timetable &amp; Hall Seating Governance
              </h2>
              <p className="text-xs text-slate-500">
                Switch between automated course-registration timetabling and live sitting sessions.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setScheduleSubMode('automated')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  scheduleSubMode === 'automated'
                    ? 'bg-[#092c60] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Automated Conflict-Free Scheduler
              </button>
              <button
                type="button"
                onClick={() => setScheduleSubMode('seating')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  scheduleSubMode === 'seating'
                    ? 'bg-[#092c60] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live Hall Sittings ({invigilatorSessions.length})
              </button>
            </div>
          </div>

          {scheduleSubMode === 'automated' ? (
            <ExamTimetableScheduler onNotify={notify} />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Scheduled Examination Sittings</h3>
                  <p className="text-xs text-slate-500">
                    Manage candidate check-in and seat attendance from Invigilator Operations
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('invigilator')}
                  className="px-3 py-1.5 bg-[#092c60] text-white text-xs font-semibold rounded-lg"
                >
                  Open Invigilator Operations
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Exam Code</th>
                      <th className="py-2.5 px-4 font-semibold">Title</th>
                      <th className="py-2.5 px-4 font-semibold">Venue</th>
                      <th className="py-2.5 px-4 font-semibold">Schedule</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Candidates</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invigilatorSessions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          No examination hall sittings currently scheduled.
                        </td>
                      </tr>
                    ) : (
                      invigilatorSessions.map((sess) => (
                        <tr key={sess.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-bold text-[#092c60]">{sess.examCode}</td>
                          <td className="py-3 px-4 font-medium text-slate-900">{sess.examTitle}</td>
                          <td className="py-3 px-4 text-slate-700">{sess.venue}</td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {sess.scheduledDate} · {sess.startTime}–{sess.endTime}
                          </td>
                          <td className="py-3 px-4 text-right font-mono">{sess.candidateCount}</td>
                          <td className="py-3 px-4 font-semibold text-slate-800">{sess.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'questions' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setQSubView('bank')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition ${
                  qSubView === 'bank'
                    ? 'bg-[#092c60] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Governed Question Bank ({questions.length})
              </button>
              <button
                type="button"
                onClick={() => setQSubView('catalogue63')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition ${
                  qSubView === 'catalogue63'
                    ? 'bg-[#092c60] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {QUESTION_TYPES_63_COMPLETE.length} Configurable Question Formats
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={qSearch}
                  onChange={(e) => setQSearch(e.target.value)}
                  placeholder="Search code, unit, topic or format..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-64"
                />
              </div>
              {qSubView === 'bank' && (
                <button
                  type="button"
                  onClick={() => setShowNewQForm((s) => !s)}
                  className="px-3.5 py-1.5 bg-[#0875e8] hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus size={14} /> New Question Draft
                </button>
              )}
            </div>
          </div>

          {qSubView === 'bank' && (
            <>
              {showNewQForm && (
                <form
                  onSubmit={(e) => void handleCreateQuestion(e)}
                  className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Author New Question Bank Item
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowNewQForm(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-600 mb-1">Question Code</label>
                      <input
                        type="text"
                        placeholder="Auto-generated if blank"
                        value={newQ.code}
                        onChange={(e) => setNewQ({ ...newQ, code: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Module / Unit Code</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. ICT 201"
                        value={newQ.moduleCode}
                        onChange={(e) => setNewQ({ ...newQ, moduleCode: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Topic</label>
                      <input
                        type="text"
                        required
                        placeholder="Topic name"
                        value={newQ.topic}
                        onChange={(e) => setNewQ({ ...newQ, topic: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Question Type</label>
                      <select
                        value={newQ.questionType}
                        onChange={(e) => setNewQ({ ...newQ, questionType: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      >
                        <option value="SINGLE_CHOICE_MCQ">Single Choice MCQ</option>
                        <option value="MULTIPLE_RESPONSE_MCQ">Multiple Response MCQ</option>
                        <option value="TRUE_FALSE">True / False</option>
                        <option value="SHORT_ANSWER">Short Answer</option>
                        <option value="ESSAY">Structured Essay</option>
                        <option value="NUMERICAL">Numerical</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Marks</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={newQ.marks}
                        onChange={(e) => setNewQ({ ...newQ, marks: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>

                  <div className="text-xs space-y-3">
                    <div>
                      <label className="block text-slate-600 mb-1">Question Prompt</label>
                      <textarea
                        rows={2}
                        required
                        value={newQ.prompt}
                        onChange={(e) => setNewQ({ ...newQ, prompt: e.target.value })}
                        placeholder="Enter clear academic question text..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>

                    {(newQ.questionType === 'SINGLE_CHOICE_MCQ' ||
                      newQ.questionType === 'MULTIPLE_RESPONSE_MCQ') && (
                      <div>
                        <label className="block text-slate-600 mb-1">Options (separated by | )</label>
                        <input
                          type="text"
                          required
                          placeholder="Option A | Option B | Option C | Option D"
                          value={newQ.optionsRaw}
                          onChange={(e) => setNewQ({ ...newQ, optionsRaw: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-slate-600 mb-1">Answer Key / Marking Guide</label>
                      <input
                        type="text"
                        required
                        placeholder="Exact correct option or marking key"
                        value={newQ.correctAnswerKey}
                        onChange={(e) => setNewQ({ ...newQ, correctAnswerKey: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#092c60] text-white text-xs font-semibold rounded-lg"
                  >
                    Save as DRAFT Question
                  </button>
                </form>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {(['ALL', 'DRAFT', 'UNDER_REVIEW', 'APPROVED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setQStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg border font-medium transition ${
                      qStatusFilter === st
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {st} ({st === 'ALL' ? questions.length : questions.filter((q) => q.status === st).length})
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {filteredBank.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                    No question bank items match your current filter.
                  </div>
                ) : (
                  filteredBank.map((q) => (
                    <div
                      key={q.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-[#092c60]">{q.code}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">v{q.version}</span>
                          <span>·</span>
                          <span>{q.moduleCode}</span>
                          <span>·</span>
                          <span>{q.questionType}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">{q.marks} marks</span>
                          <span>·</span>
                          <span
                            className={`font-semibold ${
                              q.status === 'APPROVED'
                                ? 'text-emerald-700'
                                : q.status === 'UNDER_REVIEW'
                                ? 'text-amber-700'
                                : 'text-slate-700'
                            }`}
                          >
                            {q.status}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{q.prompt}</p>
                        <p className="text-xs text-slate-500">
                          Author: {q.authorName}
                          {q.approvedByName ? ` · Approved by: ${q.approvedByName}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {q.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => void handleQuestionTransition(q.id, 'UNDER_REVIEW')}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold rounded-lg flex items-center gap-1.5"
                          >
                            <Send size={13} /> Submit Review
                          </button>
                        )}
                        {(q.status === 'DRAFT' || q.status === 'UNDER_REVIEW') && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuestionTransition(
                                  q.id,
                                  'APPROVED',
                                  'Approved after moderation check.'
                                )
                              }
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                            >
                              <CheckCircle2 size={13} /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuestionTransition(q.id, 'DRAFT', 'Returned for revision.')
                              }
                              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg"
                            >
                              Return Draft
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {qSubView === 'catalogue63' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Complete {QUESTION_TYPES_63_COMPLETE.length} Configurable Assessment Formats
                  </h3>
                  <p className="text-xs text-slate-500">
                    Supported interactive and rubric-assessed item specifications.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {catalogueCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCat63Filter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        cat63Filter === cat
                          ? 'bg-[#092c60] text-white border-[#092c60]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered63.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {item.code} · {item.category} · {item.autoMarkable ? 'Auto-Marked' : 'Human Rubric'}
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 mt-1">{item.name}</h4>
                      <p className="text-xs text-slate-600 mt-1">{item.description}</p>
                    </div>
                    <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-500">
                      Rule: <strong className="text-slate-700">{item.gradingMechanism}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={(e) => void handleCreatePaper(e)}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900">Build Exam Paper Blueprint</h3>
            <p className="text-xs text-slate-500">
              Assemble approved question bank items into a governed assessment paper.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">Paper Code (optional)</label>
                <input
                  type="text"
                  placeholder="Auto-generated if blank"
                  value={newPaper.code}
                  onChange={(e) => setNewPaper({ ...newPaper, code: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Paper Title</label>
                <input
                  type="text"
                  required
                  placeholder="Enter examination paper title"
                  value={newPaper.title}
                  onChange={(e) => setNewPaper({ ...newPaper, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-600 mb-1">Module Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ICT 201"
                    value={newPaper.moduleCode}
                    onChange={(e) => setNewPaper({ ...newPaper, moduleCode: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Duration (mins)</label>
                  <input
                    type="number"
                    min={5}
                    value={newPaper.durationMinutes}
                    onChange={(e) =>
                      setNewPaper({ ...newPaper, durationMinutes: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              {programmes.length > 0 && (
                <div>
                  <label className="block text-slate-600 mb-1">Programme</label>
                  <select
                    value={newPaper.programmeId}
                    onChange={(e) => setNewPaper({ ...newPaper, programmeId: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  >
                    {programmes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-slate-600 mb-1">Select Approved Questions</label>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1">
                  {questions
                    .filter((q) => q.status === 'APPROVED')
                    .map((q) => {
                      const checked = newPaper.selectedQuestionIds.includes(q.id);
                      return (
                        <label key={q.id} className="flex items-center gap-2 text-xs cursor-pointer py-0.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? newPaper.selectedQuestionIds.filter((id) => id !== q.id)
                                : [...newPaper.selectedQuestionIds, q.id];
                              setNewPaper({ ...newPaper, selectedQuestionIds: next });
                            }}
                          />
                          <span className="font-mono font-semibold text-slate-800">{q.code}</span>
                          <span className="text-slate-500 truncate">
                            ({q.moduleCode} · {q.marks}m)
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#092c60] hover:bg-[#0d3a7d] text-white text-xs font-semibold rounded-xl"
            >
              Create Assessment Blueprint
            </button>
          </form>

          <div className="lg:col-span-2 space-y-4">
            {papers.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                No examination paper blueprints created yet.
              </div>
            ) : (
              papers.map((asm) => (
                <div
                  key={asm.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500">
                      <span className="font-mono font-bold text-[#092c60]">{asm.code}</span>
                      <span> · {asm.examBody} · {asm.moduleCode} · </span>
                      <span
                        className={`font-semibold ${
                          asm.status === 'PUBLISHED' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {asm.status}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{asm.title}</h3>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {asm.totalMarks} marks · {asm.durationMinutes} min · {asm.questionIds.length} questions
                      {asm.publishedByName ? ` · Published by: ${asm.publishedByName}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {asm.status === 'DRAFT' && (
                      <button
                        type="button"
                        onClick={() => void handleSubmitPaperForApproval(asm.id)}
                        className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold rounded-xl flex items-center gap-1.5"
                      >
                        <Send size={13} /> Submit Approval
                      </button>
                    )}
                    {asm.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => void handlePublishPaper(asm.id)}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5"
                      >
                        <ShieldCheck size={14} /> Verify &amp; Publish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleLaunchPreview(asm.id)}
                      className="px-3.5 py-2 bg-[#0875e8] hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5"
                    >
                      <Play size={14} /> Preview CBT Paper
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'runner' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Candidate Paper Preview (Answer Keys Stripped)
              </h2>
              <p className="text-xs text-slate-600">
                Inspect published blueprints as candidates experience them in the CBT engine.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={previewPaperId}
                onChange={(e) => void handleLaunchPreview(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              >
                <option value="">-- Select exam paper --</option>
                {papers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {previewQuestions.length === 0 ? (
            <div className="py-10 text-center space-y-3 text-xs text-slate-500">
              <p>Select an exam paper above to preview its candidate snapshot.</p>
              {papers[0] && (
                <button
                  type="button"
                  onClick={() => void handleLaunchPreview(papers[0].id)}
                  className="px-4 py-2 bg-[#092c60] text-white font-semibold rounded-lg"
                >
                  Load {papers[0].code}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <strong className="text-sm text-[#092c60]">{previewTitle}</strong>
                <span className="font-mono">
                  Question {previewQIdx + 1} of {previewQuestions.length}
                </span>
              </div>

              {previewQuestions[previewQIdx] && (
                <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                  <div className="flex justify-between text-xs font-mono text-slate-600">
                    <span>{previewQuestions[previewQIdx].code}</span>
                    <span>{previewQuestions[previewQIdx].marks} marks</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {previewQuestions[previewQIdx].prompt}
                  </p>
                  <QuestionRunnerWidget
                    question={mapToRunnerQuestion(previewQuestions[previewQIdx])}
                    value={previewAnswers[previewQuestions[previewQIdx].id]}
                    onChange={(val) =>
                      setPreviewAnswers((prev) => ({
                        ...prev,
                        [previewQuestions[previewQIdx].id]: val,
                      }))
                    }
                  />
                </div>
              )}

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={previewQIdx === 0}
                  onClick={() => setPreviewQIdx((i) => Math.max(0, i - 1))}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-lg disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={previewQIdx >= previewQuestions.length - 1}
                  onClick={() => setPreviewQIdx((i) => i + 1)}
                  className="px-4 py-2 text-xs font-semibold bg-[#092c60] text-white rounded-lg disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'marking' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <EyeOff size={16} className="text-[#092c60]" /> Marking &amp; Moderation Queue
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {markings.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No scripts currently in marking queue.</p>
                ) : (
                  markings.map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => {
                        setSelectedMarkingId(att.id);
                        setManualScoreInput(att.manualScore ?? 0);
                        setLecturerNoteInput(att.lecturerFeedback ?? '');
                      }}
                      className={`w-full p-3.5 rounded-xl border text-left transition ${
                        activeMarking?.id === att.id
                          ? 'border-[#092c60] bg-slate-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-[#092c60]">{att.attemptRef}</span>
                        <span className="font-mono tabular-nums font-semibold">
                          {att.objectiveScore + att.manualScore}/{att.totalMarks}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 font-medium mt-1 truncate">
                        {att.examTitle}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {att.studentRegNo} · {att.moderationStatus}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              {!activeMarking ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Select a script from the queue to record marks or release moderated results.
                </p>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                      <p className="text-xs font-mono text-slate-500">
                        {activeMarking.attemptRef} · {activeMarking.studentRegNo} ·{' '}
                        {activeMarking.studentName}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">
                        {activeMarking.examTitle}
                      </h3>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-xs text-slate-500 block">Combined Score</span>
                      <strong className="text-lg font-bold text-[#092c60]">
                        {activeMarking.objectiveScore + manualScoreInput} / {activeMarking.totalMarks}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Manual / Essay Score (0–{Math.max(0, activeMarking.totalMarks - activeMarking.objectiveScore)})
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, activeMarking.totalMarks - activeMarking.objectiveScore)}
                        value={manualScoreInput}
                        onChange={(e) => setManualScoreInput(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Moderation Release Note
                      </label>
                      <input
                        type="text"
                        value={moderatorNoteInput}
                        onChange={(e) => setModeratorNoteInput(e.target.value)}
                        placeholder="Optional moderator approval note"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="text-xs">
                    <label className="block font-medium text-slate-700 mb-1">
                      Lecturer Assessment Feedback
                    </label>
                    <textarea
                      rows={3}
                      value={lecturerNoteInput}
                      onChange={(e) => setLecturerNoteInput(e.target.value)}
                      placeholder="Enter formal marking commentary..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleSaveHumanMarking()}
                      className="px-4 py-2 bg-[#092c60] text-white text-xs font-semibold rounded-xl"
                    >
                      Save Verified Marks
                    </button>
                    {activeMarking.moderationStatus !== 'RELEASED' && (
                      <button
                        type="button"
                        onClick={() => void handleApproveRelease()}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5"
                      >
                        <Unlock size={14} /> Approve &amp; Release Result
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {reportsSummary && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block">Total Marked Submissions</span>
                <strong className="text-lg font-bold text-slate-900 font-mono">
                  {reportsSummary.totalSubmissions ?? markings.length}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Released Results</span>
                <strong className="text-lg font-bold text-emerald-700 font-mono">
                  {reportsSummary.releasedCount ?? 0}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Cohort Pass Rate</span>
                <strong className="text-lg font-bold text-[#092c60] font-mono flex items-center gap-1.5">
                  <BarChart3 size={16} />
                  {reportsSummary.passRatePercent ?? 0}%
                </strong>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'incidents' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              Examination Security &amp; Proctor Incidents
            </h3>
            <div className="space-y-3">
              {incidents.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No examination security incidents reported.</p>
              ) : (
                incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-mono text-slate-500">
                      <span>
                        {inc.id} · {inc.studentRegNo} · {inc.severity}
                      </span>
                      <span
                        className={
                          inc.status === 'RESOLVED'
                            ? 'text-emerald-700 font-bold'
                            : 'text-red-700 font-bold'
                        }
                      >
                        {inc.status}
                      </span>
                    </div>
                    <p className="text-slate-900 font-medium">{inc.reason}</p>
                    <p className="text-slate-500">
                      {inc.studentName} · {inc.examTitle}
                    </p>
                    {inc.status === 'OPEN' && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleReviewIncident(inc.id, 'RESOLVED')}
                          className="px-2.5 py-1 bg-emerald-600 text-white font-semibold rounded-lg"
                        >
                          Mark Resolved
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewIncident(inc.id, 'DISMISSED')}
                          className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 font-semibold rounded-lg"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Lock size={15} className="text-[#092c60]" /> Recent Examination Audit Trail
            </h3>
            <div className="space-y-1.5 max-h-96 overflow-y-auto text-xs font-mono">
              {[...auditLogs, ...(dashboard?.recentActivity ?? [])].length === 0 ? (
                <p className="text-slate-500 py-4 font-sans">No examination audit records yet.</p>
              ) : (
                [...auditLogs, ...(dashboard?.recentActivity ?? [])].map((ev) => (
                  <div
                    key={ev.id}
                    className="py-1.5 border-b border-slate-100 flex flex-wrap gap-2 text-slate-600"
                  >
                    <span className="text-slate-400">
                      {ev.createdAt || ev.timestampIso
                        ? new Date(ev.createdAt || ev.timestampIso || '').toLocaleTimeString()
                        : ''}
                    </span>
                    <span className="font-bold text-[#092c60]">{ev.action}</span>
                    <span>({ev.actorName || ev.actor || 'System'})</span>
                    <span className="text-slate-800">— {ev.detail}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'invigilator' && <InvigilatorPortalWorkspace />}
      {activeTab === 'supervisor-dashboard' && <ExaminationSupervisorDashboard onNotify={notify} />}
      {activeTab === 'supervisor' && <SecureExamSupervisorPanel onNotify={notify} />}

      {activeTab === 'exam_files' && (
        <ModuleDocumentRepository
          moduleKey="EXAMINATION"
          allowedCategories={['EXAM_SCHEDULE', 'ACADEMIC_CLASS_RESOURCE']}
          defaultRecipient="Examinations & Moderation Directorate"
          title="Examination Papers, Marking Schemes & Moderated Scripts"
          description="Restricted Examination Directorate repository for exam question papers, marking schemes, answer keys, and moderation reports."
          securityBanner="Unpublished Exam Paper Isolation Guard: Students are strictly blocked by server RBAC from accessing unpublished EXAM_SCHEDULE files, marking schemes, or answer keys."
        />
      )}

      {activeTab === 'studio_pdf' && (
        <ExaminationStudioWorkspace mode="EXAM_OFFICE" onNotify={notify} />
      )}

      {activeTab === 'pdf_centre' && <ExamPdfCentre mode="staff" onNotify={notify} />}
    </div>
  );
}
