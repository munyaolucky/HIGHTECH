import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import {
  learningCommunicationApi,
  type AssessmentDetailData,
  type AssessmentItem,
  type CourseItem,
} from '../services/learningCommunicationApi';

interface ExaminationCentreProps {
  courses: CourseItem[];
  actorRole: string;
  permissions: string[];
  onRefreshSummary?: () => void;
}

const QUESTION_TYPES = [
  'MCQ',
  'TRUE_FALSE',
  'SHORT_ANSWER',
  'LONG_ANSWER',
  'ESSAY',
  'MATCHING',
  'FILL_BLANK',
  'PRACTICAL',
  'PROGRAMMING',
] as const;

export default function ExaminationCentre({
  courses,
  actorRole,
  permissions,
  onRefreshSummary,
}: ExaminationCentreProps) {
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [detail, setDetail] = useState<AssessmentDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Create Assessment form
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [assessmentType, setAssessmentType] = useState('CAT');
  const [deliveryMode, setDeliveryMode] = useState<'ONLINE' | 'PHYSICAL' | 'HYBRID'>('ONLINE');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [totalMarks, setTotalMarks] = useState(30);
  const [venueName, setVenueName] = useState('');

  // Question builder
  const [qType, setQType] = useState<string>('MCQ');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptionsText, setQOptionsText] = useState('');
  const [qAnswer, setQAnswer] = useState('');
  const [qMarks, setQMarks] = useState(2);

  // Active Student CBT Attempt
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [answersByQuestion, setAnswersByQuestion] = useState<Record<string, { selectedOption?: string; responseText?: string }>>({});
  const [secondsRemaining, setSecondsRemaining] = useState<number>(0);

  // Physical seating builder
  const [venues, setVenues] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [seatStudentName, setSeatStudentName] = useState('');
  const [seatStudentReg, setSeatStudentReg] = useState('');
  const [seatNo, setSeatNo] = useState('');
  const [seatVenueId, setSeatVenueId] = useState('');

  const canCreateExam =
    actorRole === 'ADMIN' || actorRole === 'SUPER_ADMIN' || permissions.includes('exam:create');
  const canModerate =
    actorRole === 'ADMIN' || actorRole === 'SUPER_ADMIN' || permissions.includes('exam:moderate');
  const canPublish =
    actorRole === 'ADMIN' || actorRole === 'SUPER_ADMIN' || permissions.includes('exam:results_publish');
  const canManageVenues =
    actorRole === 'ADMIN' || actorRole === 'SUPER_ADMIN' || permissions.includes('exam:venue_manage');
  const isStudent = actorRole === 'STUDENT';

  useEffect(() => {
    if (!courseId && courses[0]?.id) setCourseId(courses[0].id);
  }, [courses, courseId]);

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [items, venueList] = await Promise.all([
        learningCommunicationApi.listAssessments(),
        learningCommunicationApi.listExamVenues().catch(() => []),
      ]);
      setAssessments(items);
      setVenues(venueList);
      if (venueList[0] && !seatVenueId) setSeatVenueId(venueList[0].id);
      if (items.length > 0 && !items.some((i) => i.id === selectedId)) {
        setSelectedId(items[0].id);
      } else if (items.length === 0) {
        setDetail(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assessments.');
    } finally {
      setLoading(false);
    }
  }, [seatVenueId, selectedId]);

  useEffect(() => {
    void loadAssessments();
  }, [loadAssessments]);

  const loadDetail = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const data = await learningCommunicationApi.getAssessmentDetail(id);
      setDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assessment details.');
    }
  }, []);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const handleSubmitAttempt = useCallback(
    async (autoSubmitted = false) => {
      if (!activeAttemptId || !detail) return;
      const payloadAnswers = detail.questions.map((q) => ({
        questionId: q.id,
        selectedOption: answersByQuestion[q.id]?.selectedOption,
        responseText: answersByQuestion[q.id]?.responseText,
      }));
      await learningCommunicationApi.submitAttempt(activeAttemptId, {
        answers: payloadAnswers,
        autoSubmitted,
      });
      setActiveAttemptId(null);
      setSecondsRemaining(0);
      setNotice(
        autoSubmitted
          ? 'Time elapsed: your assessment was automatically submitted.'
          : 'Assessment submitted. Results remain pending lecturer review and moderation.'
      );
      await loadDetail(detail.assessment.id);
    },
    [activeAttemptId, answersByQuestion, detail, loadDetail]
  );

  // Countdown auto-submit timer when student attempt is active
  useEffect(() => {
    if (!activeAttemptId || secondsRemaining <= 0) return;
    const timer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleSubmitAttempt(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeAttemptId, secondsRemaining, handleSubmitAttempt]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
            Online &amp; Physical Examination Centre
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            CATs, assignments, timed online exams, physical venues, invigilation, and human-moderated marking
          </p>
        </div>

        {canCreateExam && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap shrink-0"
          >
            <Plus size={14} />
            <span>{showCreate ? 'Close' : 'Schedule Assessment'}</span>
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {showCreate && canCreateExam && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const created = await learningCommunicationApi.createAssessment({
              courseId,
              title,
              assessmentType,
              deliveryMode,
              durationMinutes,
              totalMarks,
              venueName: venueName || undefined,
              status: 'PUBLISHED',
            });
            setTitle('');
            setShowCreate(false);
            await loadAssessments();
            setSelectedId(created.id);
            onRefreshSummary?.();
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid gap-3 sm:grid-cols-6 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Course</label>
            <select
              required
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Assessment Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. CAT 1: Network Protocols"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Type</label>
            <select
              value={assessmentType}
              onChange={(e) => setAssessmentType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
            >
              <option value="CAT">CAT</option>
              <option value="ASSIGNMENT">Assignment</option>
              <option value="END_TERM">End-Term</option>
              <option value="PRACTICAL">Practical</option>
              <option value="SUPPLEMENTARY">Supplementary</option>
              <option value="SPECIAL">Special</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Mode</label>
            <select
              value={deliveryMode}
              onChange={(e) => setDeliveryMode(e.target.value as 'ONLINE' | 'PHYSICAL' | 'HYBRID')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
            >
              <option value="ONLINE">Online</option>
              <option value="PHYSICAL">Physical</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Mins</label>
            <input
              type="number"
              min={5}
              max={360}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Marks</label>
            <input
              type="number"
              min={1}
              max={500}
              value={totalMarks}
              onChange={(e) => setTotalMarks(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Physical Venue (if physical/hybrid)</label>
            <input
              type="text"
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="Optional: Hall A / Lab 2"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#1769AA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap"
          >
            Create Assessment
          </button>
        </form>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          <div className="px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold text-[#102D50] dark:text-white">Assessments</span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{assessments.length}</span>
          </div>
          {loading ? (
            <div className="p-6 text-xs text-slate-500">Loading examinations...</div>
          ) : assessments.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">No examinations scheduled yet.</div>
          ) : (
            assessments.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => setSelectedId(ex.id)}
                className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                  selectedId === ex.id ? 'bg-blue-50/70 dark:bg-slate-800' : ''
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-semibold text-[#1769AA]">
                    {ex.assessmentType} · {ex.deliveryMode}
                  </span>
                  <span className="tabular-nums">{ex.status}</span>
                </div>
                <div className="mt-1 text-xs font-bold text-slate-900 dark:text-white">{ex.title}</div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {ex.durationMinutes} mins · {ex.totalMarks} marks
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          {!detail ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Select an assessment to view questions, physical seating, or sit an online exam.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="text-xs text-slate-500">
                    {detail.assessment.assessmentType} · {detail.assessment.deliveryMode} ·{' '}
                    <span className="font-semibold">{detail.assessment.status}</span>
                  </div>
                  <h4 className="text-base font-bold text-[#102D50] dark:text-white mt-0.5">
                    {detail.assessment.title}
                  </h4>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-3 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} /> {detail.assessment.durationMinutes} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Award size={12} /> {detail.assessment.totalMarks} total marks
                    </span>
                    {detail.assessment.venueName && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} /> {detail.assessment.venueName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {isStudent && !activeAttemptId && detail.questions.length > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await learningCommunicationApi.startAttempt(detail.assessment.id);
                        if (res.attempt.status === 'IN_PROGRESS') {
                          setActiveAttemptId(res.attempt.id);
                          setSecondsRemaining(detail.assessment.durationMinutes * 60);
                        } else {
                          setNotice(`Existing attempt status: ${res.attempt.status}`);
                        }
                      }}
                      className="rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap"
                    >
                      Start Online Attempt
                    </button>
                  )}
                  {canModerate && (
                    <button
                      type="button"
                      onClick={async () => {
                        await learningCommunicationApi.moderateAssessment(detail.assessment.id);
                        setNotice('Lecturer moderation & human review recorded.');
                        await loadDetail(detail.assessment.id);
                        await loadAssessments();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
                    >
                      <ShieldCheck size={13} />
                      <span>Approve Moderation</span>
                    </button>
                  )}
                  {canPublish && (
                    <button
                      type="button"
                      onClick={async () => {
                        await learningCommunicationApi.publishAssessmentResults(detail.assessment.id);
                        setNotice('Moderated results published to students.');
                        await loadDetail(detail.assessment.id);
                        await loadAssessments();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <CheckCircle2 size={13} />
                      <span>Publish Results</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Active CBT Runner for Student */}
              {activeAttemptId ? (
                <div className="space-y-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#102D50] dark:text-white">
                      Active Timed Examination Session
                    </span>
                    <span className="font-mono text-xs font-bold text-red-700 dark:text-red-300 tabular-nums">
                      Time Left: {Math.floor(secondsRemaining / 60)}m {String(secondsRemaining % 60).padStart(2, '0')}s
                    </span>
                  </div>

                  {detail.questions.map((q, idx) => (
                    <div key={q.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Q{idx + 1}. {q.prompt} ({q.marks} marks)
                      </div>
                      {q.options.length > 0 ? (
                        <div className="space-y-1.5">
                          {q.options.map((opt) => (
                            <label key={opt} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                              <input
                                type="radio"
                                name={`q-${q.id}`}
                                checked={answersByQuestion[q.id]?.selectedOption === opt}
                                onChange={() =>
                                  setAnswersByQuestion((prev) => ({
                                    ...prev,
                                    [q.id]: { ...prev[q.id], selectedOption: opt },
                                  }))
                                }
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <textarea
                          rows={3}
                          value={answersByQuestion[q.id]?.responseText ?? ''}
                          onChange={(e) =>
                            setAnswersByQuestion((prev) => ({
                              ...prev,
                              [q.id]: { ...prev[q.id], responseText: e.target.value },
                            }))
                          }
                          placeholder="Enter your answer..."
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                        />
                      )}
                    </div>
                  ))}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleSubmitAttempt(false)}
                      className="rounded-lg bg-[#1769AA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102D50]"
                    >
                      Submit Assessment
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Lecturer Question Bank Builder */}
                  {canCreateExam && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await learningCommunicationApi.addQuestion(detail.assessment.id, {
                          questionType: qType,
                          prompt: qPrompt,
                          options: qOptionsText
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                          correctAnswer: qAnswer || undefined,
                          marks: qMarks,
                        });
                        setQPrompt('');
                        setQOptionsText('');
                        setQAnswer('');
                        await loadDetail(detail.assessment.id);
                      }}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3"
                    >
                      <div className="text-xs font-bold text-[#102D50] dark:text-white">
                        Add Question ({detail.questions.length} configured)
                      </div>
                      <div className="grid gap-2 sm:grid-cols-4">
                        <select
                          value={qType}
                          onChange={(e) => setQType(e.target.value)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        >
                          {QUESTION_TYPES.map((qt) => (
                            <option key={qt} value={qt}>{qt}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={qPrompt}
                          onChange={(e) => setQPrompt(e.target.value)}
                          placeholder="Question prompt"
                          className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          value={qMarks}
                          onChange={(e) => setQMarks(Number(e.target.value))}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <textarea
                          rows={2}
                          value={qOptionsText}
                          onChange={(e) => setQOptionsText(e.target.value)}
                          placeholder="Options (one per line for MCQ / True-False)"
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                        />
                        <div className="flex flex-col justify-between gap-2">
                          <input
                            type="text"
                            value={qAnswer}
                            onChange={(e) => setQAnswer(e.target.value)}
                            placeholder="Exact correct answer (for auto-grading objective items)"
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white self-end whitespace-nowrap"
                          >
                            Add Question
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {/* Attempts & Results Table */}
                  <div className="space-y-2">
                    <h5 className="text-xs font-bold text-[#102D50] dark:text-white flex items-center gap-1.5">
                      <ClipboardCheck size={14} className="text-[#1769AA]" />
                      Candidate Attempts &amp; Marking ({detail.attempts.length})
                    </h5>
                    {detail.attempts.length === 0 ? (
                      <p className="text-xs text-slate-500">No candidate submissions yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                        {detail.attempts.map((att) => (
                          <div key={att.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {att.studentName}
                              </span>{' '}
                              <span className="text-slate-500 font-mono">{att.studentRegNo}</span>
                            </div>
                            <div className="flex items-center gap-3 tabular-nums">
                              <span>{att.status}</span>
                              <span className="font-bold text-[#1769AA]">
                                {att.totalScore !== null ? `${att.totalScore}/${detail.assessment.totalMarks}` : 'Pending moderation'}
                              </span>
                              {isStudent && att.status === 'PUBLISHED' && att.appealStatus === 'NONE' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await learningCommunicationApi.appealAttempt(
                                      att.id,
                                      'Requesting lecturer script verification and re-marking.'
                                    );
                                    setNotice('Examination appeal submitted.');
                                    await loadDetail(detail.assessment.id);
                                  }}
                                  className="text-xs font-semibold text-amber-700 hover:underline"
                                >
                                  Request Appeal
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Physical Exam Seating & Booklet Tracking */}
                  {(detail.assessment.deliveryMode === 'PHYSICAL' || detail.assessment.deliveryMode === 'HYBRID') && (
                    <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                      <h5 className="text-xs font-bold text-[#102D50] dark:text-white">
                        Physical Exam Venues &amp; Candidate Seating ({detail.seating.length})
                      </h5>
                      {canManageVenues && venues.length > 0 && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            await learningCommunicationApi.assignExamSeat(detail.assessment.id, {
                              venueId: seatVenueId || venues[0].id,
                              studentUserId: seatStudentReg || seatStudentName,
                              studentName: seatStudentName,
                              studentRegNo: seatStudentReg,
                              seatNumber: seatNo,
                            });
                            setSeatStudentName('');
                            setSeatStudentReg('');
                            setSeatNo('');
                            await loadDetail(detail.assessment.id);
                          }}
                          className="grid gap-2 sm:grid-cols-5"
                        >
                          <select
                            value={seatVenueId}
                            onChange={(e) => setSeatVenueId(e.target.value)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                          >
                            {venues.map((v) => (
                              <option key={v.id} value={v.id}>{v.code} · {v.name}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            required
                            value={seatStudentName}
                            onChange={(e) => setSeatStudentName(e.target.value)}
                            placeholder="Candidate name"
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            value={seatStudentReg}
                            onChange={(e) => setSeatStudentReg(e.target.value)}
                            placeholder="Reg number"
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            required
                            value={seatNo}
                            onChange={(e) => setSeatNo(e.target.value)}
                            placeholder="Seat (e.g. A-14)"
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            Assign Seat
                          </button>
                        </form>
                      )}
                      {detail.seating.map((seat) => (
                        <div key={seat.id} className="text-xs text-slate-700 dark:text-slate-200 flex justify-between py-1">
                          <span>
                            {seat.studentName} ({seat.studentRegNo}) · Seat {seat.seatNumber}
                          </span>
                          <span className="font-mono text-slate-500">{seat.attendanceStatus}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
