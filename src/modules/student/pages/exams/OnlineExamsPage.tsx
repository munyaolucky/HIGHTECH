import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  ExternalLink,
  FileDown,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { AuthContext } from '../../../../auth/AuthProvider';
import StudentCbtExamModal from '../../../../components/StudentCbtExamModal';
import { PortalCard, PortalEmptyState, PortalPageHeader } from '../../../../components/ui/PortalUI';
import {
  buildFallbackCatalog,
  fetchAvailableSecureExams,
  resumeServerSecureExamSession,
  startServerSecureExamSession,
  type SecureExamCatalogItem,
} from '../../exams/secure/secureExamData';
import type { ExamSession } from '../../exams/secure/examTypes';
import SecureExamPage from '../../exams/secure/SecureExamPage';
import {
  ExamWorkspaceProps,
  examWorkspaceFetch,
  getStatusTextClasses,
} from './examWorkspaceUtils';

interface LivePdfExamItem {
  id: string;
  examTitle: string;
  unitCode: string;
  totalMarks: number;
  durationMinutes: number;
  status: string;
  downloadUrl?: string;
}

interface LiveReleasedAttemptItem {
  id: string;
  attemptRef: string;
  examTitle: string;
  moduleCode: string;
  totalScore: number;
  totalMarks: number;
  grade: string;
  submittedAt: string;
}

export default function OnlineExamsPage({
  onNavigate,
  onNotify,
  onRefresh,
  onSwitchPortal,
  onLaunchSecureExam,
}: ExamWorkspaceProps) {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const regNo = user?.registrationNumber || 'STUDENT';
  const studentName = user?.fullName || 'Student';
  const programme = user?.department || 'Enrolled Programme';

  const [loading, setLoading] = useState(false);
  const [practiceModalOpen, setPracticeModalOpen] = useState(false);
  const [secureCatalog, setSecureCatalog] = useState<SecureExamCatalogItem[]>(() =>
    typeof window === 'undefined' ? buildFallbackCatalog() : []
  );
  const [serverBackedSecure, setServerBackedSecure] = useState(false);
  const [pdfExams, setPdfExams] = useState<LivePdfExamItem[]>([]);
  const [releasedResults, setReleasedResults] = useState<LiveReleasedAttemptItem[]>([]);
  const [launchingExamId, setLaunchingExamId] = useState<string | null>(null);
  const [inlineSecureSession, setInlineSecureSession] = useState<ExamSession | null>(null);

  const loadOnlineExams = useCallback(async () => {
    setLoading(true);
    try {
      const [secureRes, pdfRes, resultsRes] = await Promise.all([
        fetchAvailableSecureExams(),
        examWorkspaceFetch<{ papers?: LivePdfExamItem[]; exams?: LivePdfExamItem[] }>(
          '/api/student/exam-pdfs/available'
        ),
        examWorkspaceFetch<{ results?: LiveReleasedAttemptItem[] }>(
          '/api/student/academic/results'
        ),
      ]);

      setSecureCatalog(secureRes.serverBacked ? secureRes.items : []);
      setServerBackedSecure(secureRes.serverBacked);
      setPdfExams(pdfRes?.papers ?? pdfRes?.exams ?? []);
      setReleasedResults(resultsRes?.results ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOnlineExams();
  }, [loadOnlineExams]);

  const handleLaunchSecureExamMode = async (item: SecureExamCatalogItem) => {
    if (!serverBackedSecure) {
      onNotify('err', 'Sign in with your student account to start a server-proctored CBT session.');
      return;
    }
    setLaunchingExamId(item.id);
    try {
      const candidate = { name: studentName, regNo };
      let session: ExamSession | null = null;
      if (item.activeSessionId) {
        session = await resumeServerSecureExamSession(item.activeSessionId, candidate);
      } else {
        session = await startServerSecureExamSession(item.id, candidate);
      }
      if (!session) {
        onNotify('err', 'Unable to initialize secure CBT session on the server. Verify eligibility.');
        return;
      }
      if (onLaunchSecureExam) {
        onLaunchSecureExam(session);
      } else {
        setInlineSecureSession(session);
      }
    } finally {
      setLaunchingExamId(null);
    }
  };

  if (inlineSecureSession) {
    return (
      <SecureExamPage
        initialSession={inlineSecureSession}
        onExitPortal={() => {
          setInlineSecureSession(null);
          void loadOnlineExams();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Online Exams"
        title="Online Exams (CBT Sessions)"
        description="Launch timed examinations inside HIGHTECH COLLEGE's isolated Secure Examination Environment with fullscreen enforcement, clipboard protection, and server-clock autosave."
      >
        <button
          type="button"
          onClick={() =>
            void loadOnlineExams().then(() => onNotify('ok', 'Online CBT catalog refreshed.'))
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => setPracticeModalOpen(true)}
          className="px-3.5 py-2 rounded-lg bg-[#1769AA] hover:bg-[#12568E] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Play size={14} /> Open CBT Workspace
        </button>
        {onSwitchPortal && (
          <button
            type="button"
            onClick={() => onSwitchPortal('examination')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ExternalLink size={14} /> Full Examination Engine
          </button>
        )}
      </PortalPageHeader>

      <PortalCard
        title={`Secure Exam Mode Sessions (${secureCatalog.length})`}
        description="Starting a secure exam leaves the normal student portal chrome and enables fullscreen, clipboard blocking, shortcut filtering, and focus monitoring."
      >
        {secureCatalog.length === 0 ? (
          <PortalEmptyState
            title={loading ? 'Loading secure exam catalog...' : 'No active online CBT windows available'}
            description="Published CBT examinations for your enrolled units appear here during open examination windows."
            actionLabel="Check Exam Timetable"
            onAction={() => onNavigate('exams-timetable')}
          />
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {secureCatalog.map((item) => (
              <div
                key={item.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-[#1769AA] dark:text-blue-400">
                      {item.unitCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.securityLevel === 'LEVEL_2_LOCKED'
                        ? 'Level 2 Locked Mode'
                        : 'Level 1 Web Secure Mode'}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h4>
                  <p className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    {item.durationMinutes} mins · {item.questionCount} questions · {item.totalMarks} marks · Attempts {item.attemptsUsed}/{item.maxAttempts}
                    {item.activeSessionId ? ' · Active session ready to resume' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline-flex items-center gap-1">
                    <Lock size={13} className="text-[#1769AA]" aria-hidden="true" />
                    <span>Isolated UI</span>
                  </span>
                  <button
                    type="button"
                    disabled={!item.windowOpen || launchingExamId === item.id}
                    onClick={() => void handleLaunchSecureExamMode(item)}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#102D50] hover:bg-[#1769AA] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>
                      {launchingExamId === item.id
                        ? 'Preparing…'
                        : item.activeSessionId
                        ? 'Resume Secure Exam'
                        : 'Launch Secure Exam Mode'}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </PortalCard>

      <PortalCard
        title={`Digital / PDF Converted Online Papers (${pdfExams.length})`}
        description="Structured PDF papers converted to interactive online assessments by lecturers."
      >
        {pdfExams.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            No lecturer PDF-to-online examination papers are currently open for download or attempt.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {pdfExams.map((paper) => (
              <div
                key={paper.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                    {paper.unitCode} · {paper.durationMinutes} mins · {paper.totalMarks} marks
                  </span>
                  <strong className="block text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {paper.examTitle}
                  </strong>
                  <span className={`font-semibold ${getStatusTextClasses(paper.status)}`}>
                    {paper.status}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {paper.downloadUrl && (
                    <a
                      href={paper.downloadUrl}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1"
                    >
                      <FileDown size={13} /> Paper PDF
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setPracticeModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold"
                  >
                    Open Online Paper
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </PortalCard>

      <PortalCard
        title={`Released CBT Outcomes (${releasedResults.length})`}
        description="Moderation workflow and official score release tracking."
      >
        {releasedResults.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            No officially released CBT examination results yet. Submitted scripts appear once moderated and approved by the Registrar.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {releasedResults.map((att) => (
              <div
                key={att.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                    {att.moduleCode} · Script {att.attemptRef}
                  </span>
                  <strong className="block text-sm font-semibold text-slate-900 dark:text-white">
                    {att.examTitle}
                  </strong>
                  <span className="text-slate-500 dark:text-slate-400">
                    Submitted {new Date(att.submittedAt).toLocaleString()}
                  </span>
                </div>
                <div className="sm:text-right font-mono tabular-nums">
                  <strong className="block text-sm font-semibold text-[#102D50] dark:text-white">
                    {att.totalScore} / {att.totalMarks}
                  </strong>
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                    Grade {att.grade}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </PortalCard>

      {practiceModalOpen && (
        <StudentCbtExamModal
          isOpen={practiceModalOpen}
          studentRegNo={regNo}
          studentName={studentName}
          programme={programme}
          onClose={() => setPracticeModalOpen(false)}
          onFinished={(score, maxScore) => {
            onNotify('ok', `Completed CBT session with ${score}/${maxScore} marks.`);
            onRefresh();
            void loadOnlineExams();
          }}
        />
      )}
    </div>
  );
}
