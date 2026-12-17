import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import { AuthContext } from '../../../../auth/AuthProvider';
import { PortalCard, PortalEmptyState, PortalPageHeader } from '../../../../components/ui/PortalUI';
import { downloadStudentDocument } from '../../../../lib/download';
import ModuleDocumentRepository from '../../../documents/ModuleDocumentRepository';
import {
  ExamWorkspaceProps,
  examWorkspaceFetch,
  formatCountdownLabel,
  getStatusTextClasses,
} from './examWorkspaceUtils';

interface LiveAssessmentItem {
  id: string;
  code: string;
  title: string;
  unitCode: string;
  subject: string;
  kind: string;
  assessmentMode: string;
  durationMinutes: number | null;
  totalMarks: number | null;
  endsAt: string | null;
  status: string;
}

interface AssignmentDocumentItem {
  id: string;
  title: string;
  fileName: string;
  fileSizeBytes?: number;
  courseOrClass?: string;
  status: string;
  createdAt: string;
  uploadedByName?: string;
}

export default function AssignmentsPage({
  onNavigate,
  onNotify,
}: ExamWorkspaceProps) {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const regNo = user?.registrationNumber || 'STUDENT';

  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'SUBMITTED' | 'GRADED'>('ALL');
  const [assessments, setAssessments] = useState<LiveAssessmentItem[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentDocumentItem[]>([]);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const [asmData, docsData] = await Promise.all([
        examWorkspaceFetch<{ assessments?: LiveAssessmentItem[] }>(
          '/api/student/academic/assessments'
        ),
        examWorkspaceFetch<{ documents?: AssignmentDocumentItem[]; items?: AssignmentDocumentItem[] }>(
          '/api/documents?category=ASSIGNMENT_SUBMISSION&limit=100'
        ),
      ]);
      setAssessments(asmData?.assessments ?? []);
      setSubmissions(docsData?.documents ?? docsData?.items ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const courseworkAssessments = assessments.filter((a) => {
    const mode = `${a.assessmentMode} ${a.kind}`.toLowerCase();
    return (
      a.kind !== 'CBT_EXAM' ||
      mode.includes('assignment') ||
      mode.includes('coursework') ||
      mode.includes('project') ||
      mode.includes('theory')
    );
  });

  const normalizedTasks = courseworkAssessments.map((item) => {
    const norm = item.status.toUpperCase();
    const bucket: 'PENDING' | 'SUBMITTED' | 'GRADED' =
      norm === 'RELEASED' || norm === 'MARKED' || norm === 'COMPLETED'
        ? 'GRADED'
        : norm === 'SUBMITTED'
        ? 'SUBMITTED'
        : 'PENDING';
    const matchingUpload = submissions.find(
      (doc) =>
        (doc.courseOrClass ?? '').toUpperCase().includes(item.unitCode.toUpperCase()) ||
        doc.title.toLowerCase().includes(item.unitCode.toLowerCase())
    );
    return {
      ...item,
      bucket: matchingUpload && bucket === 'PENDING' ? 'SUBMITTED' : bucket,
      matchingUpload,
    };
  });

  const filteredTasks = normalizedTasks.filter((t) =>
    filter === 'ALL' ? true : t.bucket === filter
  );

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Assignments"
        title="Assignments & Coursework"
        description="Submit assignment files, project reports, and laboratory coursework into the audited student submission vault."
      >
        <button
          type="button"
          onClick={() =>
            void loadAssignments().then(() => onNotify('ok', 'Coursework register synchronized.'))
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => onNavigate('exams-assessments')}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
        >
          View All Assessments
        </button>
      </PortalPageHeader>

      <PortalCard
        title="Coursework & Lab Assignment Submissions"
        description="Track unit coursework briefs and verify uploaded PDF/DOCX/ZIP submission receipts."
        action={
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-lg">
            {(['ALL', 'PENDING', 'SUBMITTED', 'GRADED'] as const).map((statusKey) => {
              const count =
                statusKey === 'ALL'
                  ? normalizedTasks.length
                  : normalizedTasks.filter((a) => a.bucket === statusKey).length;
              return (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setFilter(statusKey)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    filter === statusKey
                      ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {statusKey === 'ALL'
                    ? `All (${count})`
                    : `${statusKey.charAt(0) + statusKey.slice(1).toLowerCase()} (${count})`}
                </button>
              );
            })}
          </div>
        }
      >
        {filteredTasks.length === 0 ? (
          <PortalEmptyState
            title="No coursework assignments in this category"
            description={
              loading
                ? 'Loading enrolled unit assignments...'
                : 'Enrolled unit coursework tasks and assignment submissions appear here once published by your lecturer.'
            }
            actionLabel="View All Assessments"
            onAction={() => onNavigate('exams-assessments')}
          />
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {filteredTasks.map((asg) => (
              <div key={asg.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="font-semibold text-[#1769AA] dark:text-blue-400">
                        {asg.unitCode}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                        {asg.endsAt ? `Due ${new Date(asg.endsAt).toLocaleDateString()}` : formatCountdownLabel(asg.endsAt)}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <span className={`font-semibold ${getStatusTextClasses(asg.status)}`}>
                        {asg.bucket}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {asg.title}
                    </h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {asg.subject} · {asg.assessmentMode} · {asg.totalMarks ?? 100} marks
                    </p>
                    {asg.matchingUpload && (
                      <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                        Vault submission: {asg.matchingUpload.fileName} (
                        {new Date(asg.matchingUpload.createdAt).toLocaleDateString()})
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {asg.matchingUpload && (
                      <button
                        type="button"
                        onClick={() => {
                          downloadStudentDocument(
                            `Submission_Receipt_${asg.unitCode.replace(/\s+/g, '_')}.txt`,
                            `HIGHTECH COLLEGE ASSIGNMENT RECEIPT\nUnit: ${asg.unitCode}\nTitle: ${asg.title}\nStudent: ${user?.fullName ?? 'Student'} (${regNo})\nFile: ${asg.matchingUpload?.fileName}\nRecorded: ${asg.matchingUpload?.createdAt}\n`
                          );
                          onNotify('ok', `Downloaded submission receipt for ${asg.unitCode}.`);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <Download size={13} /> Receipt
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate('exams-practical')}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#1769AA] text-slate-800 dark:text-slate-200 font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <FileText size={13} /> Workspace
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </PortalCard>

      <PortalCard
        title={`Uploaded Assignment Submissions (${submissions.length})`}
        description="Files recorded directly in the college Central DMS for lecturer grading."
      >
        {submissions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No uploaded assignment files yet. Use the Assignment File Submissions uploader below to submit your coursework.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {submissions.map((doc) => (
              <div
                key={doc.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                    {doc.courseOrClass || 'COURSEWORK'} · {doc.status}
                  </span>
                  <strong className="block text-sm font-semibold text-slate-900 dark:text-white">
                    {doc.title}
                  </strong>
                  <span className="text-slate-500 dark:text-slate-400 font-mono">
                    {doc.fileName} · {new Date(doc.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </PortalCard>

      <ModuleDocumentRepository
        moduleKey="STUDENT"
        fixedCategory="ASSIGNMENT_SUBMISSION"
        isStudentView={true}
        compact={true}
        defaultRecipient="Unit Lecturer"
        title="Assignment File Submissions (Central DMS)"
        description="Upload Word, PDF, PowerPoint, Excel, or archived lab coursework directly into the audited submission vault."
      />
    </div>
  );
}
