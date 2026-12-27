import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  Plus,
  RefreshCw,
  UserCheck,
  Wrench,
} from 'lucide-react';
import ExamVenueDirections from '../../../components/campus/ExamVenueDirections';
import { practicalApi } from './api';
import { calculateRubricScore } from './rubric';
import type {
  AttendanceStatus,
  PracticalAssessment,
  PracticalAssessmentType,
  PracticalCandidate,
  PracticalCompetency,
  PracticalProjectProgress,
} from './types';

interface PracticalWorkspacePanelProps {
  onNotify: (type: 'ok' | 'err', text: string) => void;
}

const ASSESSMENT_TYPES: PracticalAssessmentType[] = [
  'LABORATORY',
  'WORKSHOP',
  'FIELDWORK',
  'PROJECT',
  'DEMONSTRATION',
  'SIMULATION',
  'ORAL_PRACTICAL',
];

export default function PracticalWorkspacePanel({ onNotify }: PracticalWorkspacePanelProps) {
  const [assessments, setAssessments] = useState<PracticalAssessment[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [subTab, setSubTab] = useState<'attendance' | 'rubric' | 'projects'>('attendance');

  const [candidates, setCandidates] = useState<PracticalCandidate[]>([]);
  const [competencies, setCompetencies] = useState<PracticalCompetency[]>([]);
  const [progress, setProgress] = useState<PracticalProjectProgress | null>(null);

  // Create practical assessment form
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    unitId: '',
    venue: 'Kitengela Campus · ICT & Engineering Lab 1',
    assessmentType: 'LABORATORY' as PracticalAssessmentType,
    durationMinutes: 120,
    totalMarks: 100,
    passMarks: 50,
    instructions: '',
  });

  // Candidate & competency forms
  const [candForm, setCandForm] = useState({ studentId: '', studentName: '', stationCode: '' });
  const [compForm, setCompForm] = useState({ competencyName: '', maximumMarks: 25, weight: 1 });
  const [markingStudentId, setMarkingStudentId] = useState('');
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, number>>({});
  const [markingFeedback, setMarkingFeedback] = useState('');

  // Project task & review forms
  const [taskForm, setTaskForm] = useState({
    title: '',
    instructions: '',
    maximumMarks: 50,
    allowedExtensions: 'pdf, zip, drawio, py, sql',
  });
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, { marks: string; feedback: string }>>({});

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await practicalApi.listAssessments();
      setAssessments(list);
      setSelectedId((prev) => prev || list[0]?.id || '');
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Unable to load practical assessments.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  const loadSelectedDetails = useCallback(
    async (assessmentId: string) => {
      if (!assessmentId) return;
      try {
        const [cands, comps, proj] = await Promise.all([
          practicalApi.listCandidates(assessmentId),
          practicalApi.listCompetencies(assessmentId),
          practicalApi.getProjectProgress(assessmentId),
        ]);
        setCandidates(cands);
        setCompetencies(comps);
        setProgress(proj);
        setMarkingStudentId((prev) => prev || cands[0]?.studentId || '');
      } catch (err) {
        onNotify('err', err instanceof Error ? err.message : 'Failed to load practical details.');
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void loadAssessments();
  }, [loadAssessments]);

  useEffect(() => {
    if (selectedId) void loadSelectedDetails(selectedId);
  }, [selectedId, loadSelectedDetails]);

  const activeAssessment = assessments.find((a) => a.id === selectedId) ?? null;

  const rubricSummary = useMemo(
    () =>
      calculateRubricScore(
        competencies.map((c) => ({
          id: c.id,
          name: c.competencyName,
          awardedMarks: scoreDrafts[c.id] ?? 0,
          maximumMarks: c.maximumMarks,
          weight: c.weight,
        }))
      ),
    [competencies, scoreDrafts]
  );

  const handleCreateAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const start = new Date();
      const end = new Date(start.getTime() + createForm.durationMinutes * 60_000);
      const created = await practicalApi.createAssessment({
        ...createForm,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
      });
      setAssessments((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setCreateForm({
        title: '',
        unitId: '',
        venue: 'Kitengela Campus · ICT & Engineering Lab 1',
        assessmentType: 'LABORATORY',
        durationMinutes: 120,
        totalMarks: 100,
        passMarks: 50,
        instructions: '',
      });
      setShowCreate(false);
      onNotify('ok', `Created practical assessment "${created.title}".`);
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Unable to create practical assessment.');
    }
  };

  const handleAttendanceUpdate = async (studentId: string, status: AttendanceStatus) => {
    if (!activeAssessment) return;
    try {
      await practicalApi.recordAttendance(activeAssessment.id, [
        { studentId, attendanceStatus: status },
      ]);
      onNotify('ok', `Attendance updated to ${status}.`);
      await loadSelectedDetails(activeAssessment.id);
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Attendance update failed.');
    }
  };

  const handleSaveRubricResult = async () => {
    if (!activeAssessment || !markingStudentId) {
      onNotify('err', 'Select a candidate before saving competency marks.');
      return;
    }
    if (!rubricSummary.isValid || competencies.length === 0) {
      onNotify('err', rubricSummary.errors[0] || 'Add at least one competency first.');
      return;
    }
    try {
      await practicalApi.saveResult(activeAssessment.id, {
        studentId: markingStudentId,
        competencyScores: competencies.map((c) => ({
          competencyId: c.id,
          awardedMarks: scoreDrafts[c.id] ?? 0,
          maximumMarks: c.maximumMarks,
        })),
        feedback: markingFeedback.trim() || undefined,
      });
      onNotify('ok', `Saved competency score (${rubricSummary.weightedPercentage}%) for candidate.`);
      setMarkingFeedback('');
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Unable to save competency marks.');
    }
  };

  const completionPercent =
    progress && progress.submissionsCount > 0
      ? Math.round((progress.assessedCount / progress.submissionsCount) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#092c60] flex items-center gap-2">
            <Wrench size={18} className="text-[#0866d7]" />
            <span>Practical Assessments &amp; Project Workspace</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Manage lab, workshop, and competency-based assessments, attendance registers, rubric marking, and versioned project reviews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAssessments()}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#092c60] hover:bg-[#0d3a7d] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus size={14} />
            <span>New Practical Assessment</span>
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => void handleCreateAssessment(e)}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs"
        >
          <h3 className="text-sm font-bold text-slate-900">Schedule Practical Assessment</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Assessment title"
              value={createForm.title}
              onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg sm:col-span-2"
            />
            <input
              type="text"
              required
              placeholder="Unit Code (e.g. ICT 204)"
              value={createForm.unitId}
              onChange={(e) => setCreateForm({ ...createForm, unitId: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg"
            />
            <select
              value={createForm.assessmentType}
              onChange={(e) =>
                setCreateForm({
                  ...createForm,
                  assessmentType: e.target.value as PracticalAssessmentType,
                })
              }
              className="px-3 py-2 border border-slate-300 rounded-lg"
            >
              {ASSESSMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Venue / Workshop Lab"
              value={createForm.venue}
              onChange={(e) => setCreateForm({ ...createForm, venue: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg sm:col-span-2"
            />
            <input
              type="number"
              min={15}
              max={600}
              placeholder="Duration (mins)"
              value={createForm.durationMinutes}
              onChange={(e) =>
                setCreateForm({ ...createForm, durationMinutes: Number(e.target.value) })
              }
              className="px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
            <input
              type="number"
              min={1}
              max={1000}
              placeholder="Total marks"
              value={createForm.totalMarks}
              onChange={(e) =>
                setCreateForm({ ...createForm, totalMarks: Number(e.target.value) })
              }
              className="px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Candidate safety, tools, and practical instructions..."
            value={createForm.instructions}
            onChange={(e) => setCreateForm({ ...createForm, instructions: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3.5 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#0866d7] hover:bg-blue-700 text-white rounded-lg font-semibold"
            >
              Save Practical Assessment
            </button>
          </div>
        </form>
      )}

      {assessments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            {loading ? 'Loading practical assessments...' : 'No practical assessments created yet'}
          </p>
          <p className="text-xs text-slate-500">
            Create a laboratory, workshop, or project assessment to manage candidate attendance, competency rubrics, and submissions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-200">
            {assessments.map((a) => {
              const selected = a.id === activeAssessment?.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className={`w-full text-left p-4 text-xs space-y-1 transition ${
                    selected ? 'bg-blue-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-bold text-[#0866d7]">
                      {a.unitId} · {a.assessmentType}
                    </span>
                    <span className="text-slate-600">{a.status}</span>
                  </div>
                  <p className="text-sm font-bold text-[#092c60]">{a.title}</p>
                  <p className="text-slate-500 font-mono tabular-nums">
                    {a.durationMinutes} min · {a.totalMarks} marks
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 space-y-5">
            {activeAssessment && (
              <>
                <ExamVenueDirections
                  venueName={activeAssessment.venue || 'Practical Laboratory Block'}
                  sessionTimeLabel={`${activeAssessment.durationMinutes} min session`}
                />

                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-xl w-fit">
                  {(
                    [
                      { id: 'attendance', label: 'Attendance Register', icon: UserCheck },
                      { id: 'rubric', label: 'Competency Rubric', icon: ClipboardCheck },
                      { id: 'projects', label: 'Project Tasks & Reviews', icon: FolderKanban },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSubTab(t.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                          subTab === t.id
                            ? 'bg-[#092c60] text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Icon size={14} />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                {subTab === 'attendance' && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          await practicalApi.addCandidate(activeAssessment.id, candForm);
                          setCandForm({ studentId: '', studentName: '', stationCode: '' });
                          onNotify('ok', 'Candidate allocated to practical session.');
                          await loadSelectedDetails(activeAssessment.id);
                        } catch (err) {
                          onNotify('err', err instanceof Error ? err.message : 'Allocation failed.');
                        }
                      }}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pb-4 border-b border-slate-200"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Student ID / Reg No"
                        value={candForm.studentId}
                        onChange={(e) => setCandForm({ ...candForm, studentId: e.target.value })}
                        className="px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Candidate full name"
                        value={candForm.studentName}
                        onChange={(e) => setCandForm({ ...candForm, studentName: e.target.value })}
                        className="px-3 py-2 border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Station code (e.g. STN-01)"
                        value={candForm.stationCode}
                        onChange={(e) => setCandForm({ ...candForm, stationCode: e.target.value })}
                        className="px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 bg-[#092c60] text-white font-semibold rounded-lg"
                      >
                        Allocate Candidate
                      </button>
                    </form>

                    {candidates.length === 0 ? (
                      <p className="text-slate-500">No candidates allocated to this session yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {candidates.map((c) => (
                          <div
                            key={c.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <strong className="text-slate-900">{c.studentName}</strong>
                              <span className="ml-2 font-mono text-slate-500">{c.studentId}</span>
                              {c.stationCode && (
                                <span className="ml-2 font-mono text-[#0866d7]">
                                  Station {c.stationCode}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as AttendanceStatus[]).map(
                                (status) => {
                                  const active = c.attendance?.attendanceStatus === status;
                                  return (
                                    <button
                                      key={status}
                                      type="button"
                                      onClick={() => void handleAttendanceUpdate(c.studentId, status)}
                                      className={`px-2.5 py-1 rounded-lg border font-semibold ${
                                        active
                                          ? 'bg-[#092c60] text-white border-[#092c60]'
                                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                      }`}
                                    >
                                      {status}
                                    </button>
                                  );
                                }
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {subTab === 'rubric' && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          await practicalApi.addCompetency(activeAssessment.id, compForm);
                          setCompForm({ competencyName: '', maximumMarks: 25, weight: 1 });
                          onNotify('ok', 'Competency added to rubric.');
                          await loadSelectedDetails(activeAssessment.id);
                        } catch (err) {
                          onNotify('err', err instanceof Error ? err.message : 'Failed to add competency.');
                        }
                      }}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pb-4 border-b border-slate-200"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Competency criterion"
                        value={compForm.competencyName}
                        onChange={(e) =>
                          setCompForm({ ...compForm, competencyName: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg sm:col-span-2"
                      />
                      <input
                        type="number"
                        min={1}
                        max={500}
                        placeholder="Max marks"
                        value={compForm.maximumMarks}
                        onChange={(e) =>
                          setCompForm({ ...compForm, maximumMarks: Number(e.target.value) })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 bg-[#092c60] text-white font-semibold rounded-lg"
                      >
                        Add Criterion
                      </button>
                    </form>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <select
                        value={markingStudentId}
                        onChange={(e) => setMarkingStudentId(e.target.value)}
                        aria-label="Select candidate to mark"
                        className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="">Select allocated candidate...</option>
                        {candidates.map((c) => (
                          <option key={c.id} value={c.studentId}>
                            {c.studentName} ({c.studentId})
                          </option>
                        ))}
                      </select>

                      <div className="font-mono text-sm font-bold text-[#092c60] tabular-nums">
                        {rubricSummary.totalAwarded} / {rubricSummary.totalMaximum} (
                        {rubricSummary.weightedPercentage}%)
                      </div>
                    </div>

                    {competencies.length === 0 ? (
                      <p className="text-slate-500">Add rubric competencies to begin marking.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {competencies.map((comp) => (
                          <div
                            key={comp.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200"
                          >
                            <div>
                              <strong className="text-slate-900">{comp.competencyName}</strong>
                              <span className="ml-2 font-mono text-slate-500">
                                Max {comp.maximumMarks} · Weight {comp.weight}
                              </span>
                            </div>
                            <input
                              type="number"
                              min={0}
                              max={comp.maximumMarks}
                              step="0.5"
                              value={scoreDrafts[comp.id] ?? 0}
                              onChange={(e) =>
                                setScoreDrafts({
                                  ...scoreDrafts,
                                  [comp.id]: Number(e.target.value),
                                })
                              }
                              aria-label={`Marks for ${comp.competencyName}`}
                              className="w-24 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-right bg-white"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <textarea
                      rows={2}
                      placeholder="Assessor feedback and competency observations..."
                      value={markingFeedback}
                      onChange={(e) => setMarkingFeedback(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleSaveRubricResult()}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 size={14} />
                        <span>Submit Competency Marks</span>
                      </button>
                    </div>
                  </div>
                )}

                {subTab === 'projects' && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <strong className="text-sm text-slate-900">
                          Review Progress ({progress?.assessedCount ?? 0} / {progress?.submissionsCount ?? 0})
                        </strong>
                        <progress
                          max={100}
                          value={completionPercent}
                          className="w-56 h-2 accent-[#092c60] block"
                        />
                      </div>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {progress?.totalTasks ?? 0} task(s) · {progress?.returnedCount ?? 0} returned
                      </span>
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          const exts = taskForm.allowedExtensions
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          await practicalApi.createProjectTask(activeAssessment.id, {
                            title: taskForm.title,
                            instructions: taskForm.instructions,
                            submissionType: 'FILE',
                            maximumFileSizeMb: 20,
                            allowedExtensions: exts,
                            maximumMarks: taskForm.maximumMarks,
                          });
                          setTaskForm({
                            title: '',
                            instructions: '',
                            maximumMarks: 50,
                            allowedExtensions: 'pdf, zip, drawio, py, sql',
                          });
                          onNotify('ok', 'Project milestone task added.');
                          await loadSelectedDetails(activeAssessment.id);
                        } catch (err) {
                          onNotify('err', err instanceof Error ? err.message : 'Unable to create task.');
                        }
                      }}
                      className="space-y-2.5 pb-4 border-b border-slate-200"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          required
                          placeholder="Project task title"
                          value={taskForm.title}
                          onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                          className="px-3 py-2 border border-slate-300 rounded-lg sm:col-span-2"
                        />
                        <input
                          type="number"
                          min={1}
                          placeholder="Max marks"
                          value={taskForm.maximumMarks}
                          onChange={(e) =>
                            setTaskForm({ ...taskForm, maximumMarks: Number(e.target.value) })
                          }
                          className="px-3 py-2 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Deliverable instructions..."
                        value={taskForm.instructions}
                        onChange={(e) =>
                          setTaskForm({ ...taskForm, instructions: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          placeholder="Allowed extensions (e.g. pdf, zip, py)"
                          value={taskForm.allowedExtensions}
                          onChange={(e) =>
                            setTaskForm({ ...taskForm, allowedExtensions: e.target.value })
                          }
                          className="px-3 py-2 border border-slate-300 rounded-lg font-mono flex-1 min-w-[200px]"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 bg-[#092c60] text-white font-semibold rounded-lg"
                        >
                          Add Project Task
                        </button>
                      </div>
                    </form>

                    {(progress?.submissions ?? []).length === 0 ? (
                      <p className="text-slate-500">
                        No student project submissions recorded yet. Tasks appear in the student portal once created.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {progress?.submissions.map((sub) => {
                          const draft = reviewDrafts[sub.id] ?? { marks: '', feedback: '' };
                          return (
                            <div
                              key={sub.id}
                              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <strong>
                                  {sub.studentName || sub.studentId} · v{sub.latestVersion}
                                </strong>
                                <span className="font-mono font-semibold text-[#0866d7]">
                                  {sub.submissionStatus}
                                </span>
                              </div>
                              {sub.submissionText && (
                                <p className="text-slate-700">{sub.submissionText}</p>
                              )}
                              {sub.submissionUrl && (
                                <a
                                  href={sub.submissionUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#0866d7] underline break-all"
                                >
                                  {sub.submissionUrl}
                                </a>
                              )}
                              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="Marks"
                                  value={draft.marks}
                                  onChange={(e) =>
                                    setReviewDrafts({
                                      ...reviewDrafts,
                                      [sub.id]: { ...draft, marks: e.target.value },
                                    })
                                  }
                                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                                />
                                <input
                                  type="text"
                                  placeholder="Assessor feedback..."
                                  value={draft.feedback}
                                  onChange={(e) =>
                                    setReviewDrafts({
                                      ...reviewDrafts,
                                      [sub.id]: { ...draft, feedback: e.target.value },
                                    })
                                  }
                                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white sm:col-span-2"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await practicalApi.reviewSubmission(sub.id, {
                                        reviewStatus: 'COMPLETED',
                                        marksAwarded: draft.marks ? Number(draft.marks) : null,
                                        feedback: draft.feedback,
                                      });
                                      onNotify('ok', 'Submission review saved.');
                                      await loadSelectedDetails(activeAssessment.id);
                                    } catch (err) {
                                      onNotify(
                                        'err',
                                        err instanceof Error ? err.message : 'Review failed.'
                                      );
                                    }
                                  }}
                                  className="px-3 py-1.5 bg-emerald-700 text-white font-semibold rounded-lg"
                                >
                                  Save Review
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
