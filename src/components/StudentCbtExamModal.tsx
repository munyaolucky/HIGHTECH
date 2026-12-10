import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import confetti from 'canvas-confetti';

export interface CbtQuestionItem {
  id: string;
  prompt: string;
  type: string;
  options?: string[];
  marks: number;
}

interface StudentCbtExamModalProps {
  isOpen: boolean;
  studentRegNo: string;
  studentName: string;
  programme: string;
  examId?: string;
  examTitle?: string;
  questions?: CbtQuestionItem[];
  onClose: () => void;
  onFinished?: (score: number, maxScore: number) => void;
}

export default function StudentCbtExamModal({
  isOpen,
  studentRegNo,
  studentName,
  programme,
  examId,
  examTitle,
  questions: propQuestions,
  onClose,
  onFinished,
}: StudentCbtExamModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [resolvedTitle, setResolvedTitle] = useState(examTitle || 'Online CBT Examination');
  const [questions, setQuestions] = useState<CbtQuestionItem[]>(propQuestions ?? []);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<{
    score: number;
    maxScore: number;
    status: string;
    message?: string;
  } | null>(null);

  const loadLiveSession = useCallback(async () => {
    if (propQuestions && propQuestions.length > 0) {
      setQuestions(propQuestions);
      setSecondsRemaining(600);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      let targetExamId = examId;
      if (!targetExamId) {
        const listRes = await fetch('/api/student/exam-sessions/exams', { credentials: 'include' });
        const listJson = await listRes.json().catch(() => ({}));
        if (!listRes.ok || !listJson.success) {
          throw new Error(listJson.error || 'Unable to load available online exams.');
        }
        const catalog = Array.isArray(listJson.data?.exams)
          ? listJson.data.exams
          : Array.isArray(listJson.data)
          ? listJson.data
          : [];
        const openExam = catalog.find((ex: { windowOpen?: boolean }) => ex.windowOpen) ?? catalog[0];
        if (!openExam) {
          throw new Error('No published online CBT examinations are currently open for your account.');
        }
        targetExamId = openExam.id;
        setResolvedTitle(openExam.title || examTitle || 'Online CBT Examination');
      }

      const startRes = await fetch('/api/student/exam-sessions/start', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId: targetExamId }),
      });
      const startJson = await startRes.json().catch(() => ({}));
      if (!startRes.ok || !startJson.success || !startJson.data) {
        throw new Error(startJson.error || 'Failed to launch secure CBT examination session.');
      }

      const session = startJson.data.session ?? startJson.data;
      setSessionId(session.id || null);
      setResolvedTitle(session.examTitle || examTitle || 'Online CBT Examination');

      const mapped: CbtQuestionItem[] = (Array.isArray(session.questions) ? session.questions : []).map(
        (q: Record<string, unknown>, idx: number) => ({
          id: String(q.id || `q-${idx + 1}`),
          prompt: String(q.text || q.prompt || ''),
          type: String(q.type || 'SINGLE_CHOICE'),
          options: Array.isArray(q.options)
            ? q.options.map((opt: unknown) =>
                typeof opt === 'string'
                  ? opt
                  : String((opt as { text?: string; id?: string }).text || (opt as { id?: string }).id || '')
              )
            : q.type === 'TRUE_FALSE'
            ? ['True', 'False']
            : undefined,
          marks: Number(q.marks || 1),
        })
      );
      setQuestions(mapped);

      if (session.expiresAt) {
        const diff = Math.max(
          0,
          Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000)
        );
        setSecondsRemaining(diff);
      } else {
        setSecondsRemaining(Number(session.durationMinutes || 30) * 60);
      }

      if (Array.isArray(session.answers)) {
        const existingMap: Record<string, string> = {};
        for (const a of session.answers) {
          if (a && typeof a === 'object' && 'questionId' in a) {
            const qId = String((a as { questionId: string }).questionId);
            const val = (a as { textAnswer?: string; selectedOptionIds?: string[] }).textAnswer ??
              (a as { selectedOptionIds?: string[] }).selectedOptionIds?.[0] ??
              '';
            if (val) existingMap[qId] = val;
          }
        }
        setAnswers(existingMap);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start CBT examination.');
    } finally {
      setLoading(false);
    }
  }, [examId, examTitle, propQuestions]);

  useEffect(() => {
    if (!isOpen) {
      setCurrentIdx(0);
      setAnswers({});
      setSecondsRemaining(0);
      setIsSubmitted(false);
      setSubmissionResult(null);
      setSessionId(null);
      setError(null);
      return;
    }
    void loadLiveSession();
  }, [isOpen, loadLiveSession]);

  const handleSubmitTest = useCallback(async () => {
    if (submitting || isSubmitted) return;
    setSubmitting(true);
    setError(null);
    try {
      const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
      if (sessionId) {
        const answerPayload = Object.entries(answers).map(([questionId, val]) => ({
          questionId,
          textAnswer: val,
          selectedOptionIds: [val],
        }));

        await fetch(`/api/student/exam-sessions/${encodeURIComponent(sessionId)}/answers`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: answerPayload }),
        });

        const subRes = await fetch(
          `/api/student/exam-sessions/${encodeURIComponent(sessionId)}/submit`,
          {
            method: 'POST',
            credentials: 'include',
          }
        );
        const subJson = await subRes.json().catch(() => ({}));
        if (!subRes.ok || !subJson.success) {
          throw new Error(subJson.error || 'Failed to submit examination session.');
        }

        const submittedSession = subJson.data?.session ?? subJson.data ?? {};
        const earned = Number(submittedSession.autoScore ?? submittedSession.score ?? 0);
        setSubmissionResult({
          score: earned,
          maxScore: totalMarks,
          status: String(submittedSession.status || 'SUBMITTED'),
          message: 'Your answers have been encrypted and submitted for moderation.',
        });
        setIsSubmitted(true);
        if (totalMarks > 0 && earned >= totalMarks * 0.6) {
          try {
            confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
          } catch {
            // ignore
          }
        }
        onFinished?.(earned, totalMarks);
      } else {
        setSubmissionResult({
          score: 0,
          maxScore: totalMarks,
          status: 'SUBMITTED',
          message: 'Your session responses have been recorded.',
        });
        setIsSubmitted(true);
        onFinished?.(0, totalMarks);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit CBT session.');
    } finally {
      setSubmitting(false);
    }
  }, [answers, isSubmitted, onFinished, questions, sessionId, submitting]);

  useEffect(() => {
    if (!isOpen || isSubmitted || loading || questions.length === 0 || secondsRemaining <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsRemaining((sec) => {
        if (sec <= 1) {
          window.clearInterval(timer);
          void handleSubmitTest();
          return 0;
        }
        return sec - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isOpen, isSubmitted, loading, questions.length, secondsRemaining, handleSubmitTest]);

  if (!isOpen) return null;

  const currentQ = questions[currentIdx];
  const maxPossible = questions.reduce((s, q) => s + q.marks, 0);

  const handleSelectOption = async (opt: string) => {
    if (isSubmitted || !currentQ) return;
    const updated = { ...answers, [currentQ.id]: opt };
    setAnswers(updated);
    if (sessionId) {
      try {
        await fetch(`/api/student/exam-sessions/${encodeURIComponent(sessionId)}/answers`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: [{ questionId: currentQ.id, textAnswer: opt, selectedOptionIds: [opt] }],
          }),
        });
      } catch {
        // autosave retries on submit
      }
    }
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 my-6">
        <div className="bg-[#092c60] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <h2 className="text-sm font-bold tracking-tight">{resolvedTitle}</h2>
            </div>
            <p className="text-[11px] text-blue-200 mt-0.5 font-mono">
              Candidate: {studentName || 'Student'} ({studentRegNo || 'Unassigned'})
              {programme ? ` · ${programme}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {!isSubmitted && secondsRemaining > 0 && (
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono font-bold text-xs ${
                  secondsRemaining < 120
                    ? 'bg-rose-600 text-white'
                    : 'bg-white/10 text-emerald-300'
                }`}
              >
                <Clock size={14} />
                <span>{formatTimer(secondsRemaining)}</span>
              </div>
            )}
            <button
              onClick={onClose}
              type="button"
              aria-label="Close examination modal"
              className="p-1.5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg transition"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {loading ? (
            <div className="py-12 text-center space-y-3">
              <Loader2 size={24} className="mx-auto text-[#092c60] animate-spin" />
              <p className="text-xs text-slate-600 font-medium">
                Loading verified examination questions from server...
              </p>
            </div>
          ) : error ? (
            <div className="p-5 bg-red-50 border border-red-200 rounded-xl space-y-3 text-xs text-red-800">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle size={16} />
                <span>Unable to Start Examination Session</span>
              </div>
              <p>{error}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-[#092c60] text-white font-semibold rounded-lg"
              >
                Return to Online Exams
              </button>
            </div>
          ) : isSubmitted && submissionResult ? (
            <div className="space-y-6">
              <div className="text-center p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <CheckCircle2 size={36} className="mx-auto text-emerald-600" />
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    CBT Examination Submitted
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">{submissionResult.message}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 max-w-xs mx-auto text-xs font-mono">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block uppercase">
                      Session Status
                    </span>
                    <strong className="text-sm font-bold text-slate-900 block mt-0.5">
                      {submissionResult.status}
                    </strong>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold block uppercase">
                      Total Marks
                    </span>
                    <strong className="text-sm font-bold text-[#092c60] block mt-0.5">
                      {submissionResult.maxScore} Marks
                    </strong>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 bg-[#092c60] hover:bg-[#061f46] text-white font-bold text-xs rounded-xl shadow transition"
                >
                  Return to Student Dashboard
                </button>
              </div>
            </div>
          ) : currentQ ? (
            <>
              <div>
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 mb-1.5">
                  <span>
                    Question <strong className="text-slate-900">{currentIdx + 1}</strong> of{' '}
                    <strong>{questions.length}</strong>
                  </span>
                  <span>
                    {Math.round(((currentIdx + 1) / questions.length) * 100)}% Completed
                  </span>
                </div>
                <progress
                  value={currentIdx + 1}
                  max={questions.length}
                  aria-label="Examination question progress"
                  className="ht-progress ht-progress--primary"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <span className="px-2.5 py-1 rounded bg-blue-100 text-[#092c60] text-[10px] font-bold font-mono">
                    {currentQ.marks} MARKS
                  </span>
                  <span className="text-xs text-slate-500 font-mono">
                    Q{currentIdx + 1} · {maxPossible} Total
                  </span>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                  {currentQ.prompt}
                </h3>

                {currentQ.options && currentQ.options.length > 0 ? (
                  <div className="space-y-2 pt-2">
                    {currentQ.options.map((opt, i) => {
                      const isSelected = answers[currentQ.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => void handleSelectOption(opt)}
                          className={`w-full text-left p-3.5 rounded-xl border text-xs sm:text-sm font-medium transition flex items-center justify-between ${
                            isSelected
                              ? 'border-[#092c60] bg-[#092c60] text-white shadow-sm'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold ${
                                isSelected
                                  ? 'bg-amber-400 text-[#092c60]'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {String.fromCharCode(65 + i)}
                            </span>
                            <span>{opt}</span>
                          </span>
                          {isSelected && <CheckCircle2 size={16} className="text-amber-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    value={answers[currentQ.id] ?? ''}
                    onChange={(e) => void handleSelectOption(e.target.value)}
                    placeholder="Type your examination answer here..."
                    className="w-full p-3.5 text-sm bg-white border border-slate-300 rounded-xl focus:border-[#092c60]"
                  />
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-semibold text-xs rounded-xl disabled:opacity-40 hover:bg-slate-50 transition flex items-center gap-1.5"
                >
                  <ArrowLeft size={14} /> Previous
                </button>

                <div className="flex items-center gap-2">
                  {currentIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                      className="px-4 py-2 bg-[#092c60] hover:bg-[#061f46] text-white font-semibold text-xs rounded-xl transition flex items-center gap-1.5"
                    >
                      Next <ArrowRight size={14} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmitTest()}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow transition flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 size={15} />
                      {submitting ? 'Submitting...' : 'Finalize & Submit CBT Exam'}
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="py-10 text-center text-xs text-slate-600">
              No questions are available in this examination session.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
