import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  Flame,
  Layers,
  Play,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trophy,
  Upload,
} from 'lucide-react';

interface CandidateMultiBodyViewsProps {
  view: 'learning-paths' | 'qualifications' | 'skills-passport';
  onNotify?: (type: 'ok' | 'err', message: string) => void;
}

async function mbCandApi<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({ success: false, error: 'Invalid response.' }));
  if (!res.ok || !body.success) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body.data as T;
}

function xpBarWidthClass(xpInLevel: number): string {
  if (xpInLevel >= 95) return 'w-full';
  if (xpInLevel >= 75) return 'w-3/4';
  if (xpInLevel >= 50) return 'w-1/2';
  if (xpInLevel >= 25) return 'w-1/4';
  if (xpInLevel > 0) return 'w-1/12';
  return 'w-0';
}

export default function CandidateMultiBodyViews({
  view,
  onNotify,
}: CandidateMultiBodyViewsProps) {
  const [loading, setLoading] = useState(true);

  // Learning Paths state
  const [learningHub, setLearningHub] = useState<any>(null);
  const [selectedPathway, setSelectedPathway] = useState<any>(null);
  const [activeLessonDetail, setActiveLessonDetail] = useState<any>(null);
  const [exerciseAnswers, setExerciseAnswers] = useState<Record<string, unknown>>({});
  const [exerciseFeedback, setExerciseFeedback] = useState<Record<string, any>>({});
  const [completingLesson, setCompletingLesson] = useState(false);

  // Multi-body Qualifications & Evidence state
  const [myQualifications, setMyQualifications] = useState<any[]>([]);
  const [catalogueQuals, setCatalogueQuals] = useState<any[]>([]);
  const [selectedSqId, setSelectedSqId] = useState<string>('');
  const [sqEligibility, setSqEligibility] = useState<any>(null);
  const [enrollQualId, setEnrollQualId] = useState<string>('');
  const [evidenceForm, setEvidenceForm] = useState({
    requirementId: '',
    textValue: '',
    fileUrl: '/platform/evidence/',
    externalExamRef: '',
  });

  // Digital Skills Passport state
  const [passport, setPassport] = useState<any>(null);
  const [skillsPassport, setSkillsPassport] = useState<any>(null);
  const [skillsCatalogue, setSkillsCatalogue] = useState<any>({ categories: [], skills: [] });
  const [skillEvForm, setSkillEvForm] = useState({
    skillId: 'skill-prod-001',
    evidenceType: 'PORTFOLIO',
    title: '',
    description: '',
    score: 80,
    maxScore: 100,
    documentId: '',
  });
  const [submittingSkillEv, setSubmittingSkillEv] = useState(false);

  const loadViewData = useCallback(async () => {
    setLoading(true);
    try {
      if (view === 'learning-paths') {
        const hub = await mbCandApi<any>('/api/learning/me');
        setLearningHub(hub);
        if (!selectedPathway && hub?.availablePathways?.[0]) {
          const detail = await mbCandApi<any>(
            `/api/learning/pathways/${encodeURIComponent(hub.availablePathways[0].id)}`
          );
          setSelectedPathway(detail);
        }
      } else if (view === 'qualifications') {
        const [mine, cat] = await Promise.all([
          mbCandApi<any[]>('/api/student-qualifications/me'),
          mbCandApi<any[]>('/api/qualifications?status=ACTIVE'),
        ]);
        setMyQualifications(mine);
        setCatalogueQuals(cat);
        if (!enrollQualId && cat[0]) {
          setEnrollQualId(cat[0].id);
        }
        if (!selectedSqId && mine[0]) {
          setSelectedSqId(mine[0].id);
          const ev = await mbCandApi<any>(
            `/api/student-qualifications/${encodeURIComponent(mine[0].id)}/eligibility`
          ).catch(() => null);
          setSqEligibility(ev);
          if (mine[0].requirements?.[0]) {
            setEvidenceForm((prev) => ({
              ...prev,
              requirementId: mine[0].requirements[0].id,
            }));
          }
        }
      } else {
        const [pData, spData, catData] = await Promise.all([
          mbCandApi<any>('/api/student-qualifications/passport/me'),
          mbCandApi<any>('/api/skills/passport/me').catch(() => null),
          mbCandApi<any>('/api/skills/catalogue').catch(() => ({ categories: [], skills: [] })),
        ]);
        setPassport(pData);
        setSkillsPassport(spData);
        setSkillsCatalogue(catData);
        if (catData?.skills?.[0]?.id) {
          setSkillEvForm((prev) =>
            prev.skillId ? prev : { ...prev, skillId: catData.skills[0].id }
          );
        }
      }
    } catch (err) {
      onNotify?.(
        'err',
        err instanceof Error ? err.message : 'Unable to load certification framework view.'
      );
    } finally {
      setLoading(false);
    }
  }, [view, selectedPathway, selectedSqId, enrollQualId, onNotify]);

  useEffect(() => {
    void loadViewData();
  }, [loadViewData]);

  const openPathway = async (pathwayId: string) => {
    try {
      await mbCandApi('/api/learning/enrollments', {
        method: 'POST',
        body: JSON.stringify({ pathwayId }),
      });
      const [hub, detail] = await Promise.all([
        mbCandApi<any>('/api/learning/me'),
        mbCandApi<any>(`/api/learning/pathways/${encodeURIComponent(pathwayId)}`),
      ]);
      setLearningHub(hub);
      setSelectedPathway(detail);
      setActiveLessonDetail(null);
    } catch (err) {
      onNotify?.('err', err instanceof Error ? err.message : 'Unable to open learning pathway.');
    }
  };

  const openLesson = async (lessonId: string) => {
    try {
      const detail = await mbCandApi<any>(`/api/learning/lessons/${encodeURIComponent(lessonId)}`);
      setActiveLessonDetail(detail);
      const initialAns: Record<string, unknown> = {};
      for (const ex of detail.exercises || []) {
        if (ex.exerciseType === 'ORDERING' && Array.isArray(ex.options)) {
          initialAns[ex.id] = [...ex.options];
        } else if (ex.exerciseType === 'MULTIPLE_SELECT') {
          initialAns[ex.id] = [];
        } else if (ex.exerciseType === 'MATCHING') {
          initialAns[ex.id] = {};
        }
      }
      setExerciseAnswers(initialAns);
      setExerciseFeedback({});
    } catch (err) {
      onNotify?.('err', err instanceof Error ? err.message : 'Lesson is currently locked.');
    }
  };

  const submitExercise = async (exerciseId: string) => {
    try {
      const res = await mbCandApi<any>(
        `/api/learning/exercises/${encodeURIComponent(exerciseId)}/attempts`,
        {
          method: 'POST',
          body: JSON.stringify({
            submittedAnswer: exerciseAnswers[exerciseId] ?? '',
          }),
        }
      );
      setExerciseFeedback((prev) => ({ ...prev, [exerciseId]: res }));
      const hub = await mbCandApi<any>('/api/learning/me');
      setLearningHub(hub);
      if (res.isCorrect) {
        onNotify?.(
          'ok',
          res.xpEarned > 0
            ? `Correct! Earned +${res.xpEarned} XP.`
            : 'Correct! Practice attempt verified.'
        );
      }
    } catch (err) {
      onNotify?.('err', err instanceof Error ? err.message : 'Unable to grade exercise.');
    }
  };

  const completeLesson = async (lessonId: string) => {
    setCompletingLesson(true);
    try {
      const res = await mbCandApi<any>(
        `/api/learning/lessons/${encodeURIComponent(lessonId)}/complete`,
        {
          method: 'POST',
          body: JSON.stringify({}),
        }
      );
      const hub = await mbCandApi<any>('/api/learning/me');
      setLearningHub(hub);
      onNotify?.(
        'ok',
        res.xpAwarded > 0
          ? `Lesson completed! Awarded +${res.xpAwarded} XP.`
          : 'Lesson marked completed.'
      );
      await openLesson(lessonId);
    } catch (err) {
      onNotify?.('err', err instanceof Error ? err.message : 'Complete an exercise first.');
    } finally {
      setCompletingLesson(false);
    }
  };

  if (loading && !learningHub && myQualifications.length === 0 && !passport) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-600 dark:text-slate-300">
        Loading certification framework...
      </div>
    );
  }

  // ==========================================================================
  // VIEW 1: INTERACTIVE LEARNING PATHS (DUOLINGO-STYLE)
  // ==========================================================================
  if (view === 'learning-paths') {
    const summary = learningHub?.summary || {
      totalXp: 0,
      currentLevel: 1,
      xpToNextLevel: 100,
      currentStreakDays: 0,
      completedLessonsCount: 0,
      badgesCount: 0,
    };
    const xpInLevel = 100 - (summary.xpToNextLevel ?? 100);

    return (
      <div className="space-y-6">
        {/* XP, Streak & Level Header */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles size={14} className="text-[#1769AA]" /> Total Practice XP
              </span>
              <strong className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white block">
                {summary.totalXp} XP
              </strong>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Trophy size={14} className="text-amber-600" /> Mastery Level
              </span>
              <strong className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white block">
                Level {summary.currentLevel}
              </strong>
              <div className="mt-1.5 w-full h-1.5 rounded bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div className={`h-full bg-[#1769AA] ${xpBarWidthClass(xpInLevel)}`} />
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Flame size={14} className="text-orange-600" /> Daily Streak
              </span>
              <strong className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white block">
                {summary.currentStreakDays} day(s)
              </strong>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Award size={14} className="text-emerald-600" /> Lessons &amp; Badges
              </span>
              <strong className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white block">
                {summary.completedLessonsCount} / {summary.badgesCount} badges
              </strong>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300">
            Interactive learning XP, daily streaks, and badges track self-paced skill practice only.
            Official qualification certificates still require passing verified assessments and authorised
            staff approval.
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.45fr] gap-6">
          {/* Pathway & Lesson Navigator */}
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <Compass size={16} /> Available Learning Pathways
              </h2>
              <div className="space-y-2.5">
                {(learningHub?.availablePathways || []).map((pw: any) => (
                  <div
                    key={pw.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      selectedPathway?.id === pw.id
                        ? 'border-[#1769AA] bg-blue-50/50 dark:bg-slate-800/70'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                          {pw.awardingBody?.shortName || pw.code} · {pw.level}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {pw.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => void openPathway(pw.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#102D50] text-white font-semibold whitespace-nowrap shrink-0"
                      >
                        Open Path
                      </button>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{pw.description}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {pw.moduleCount} module(s) · {pw.lessonCount} lesson(s) · ~{pw.estimatedHours} hrs
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Modules & Lessons */}
            {selectedPathway && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                  {selectedPathway.title} — Modules &amp; Lessons
                </h3>
                {(selectedPathway.modules || []).map((mod: any) => {
                  const unlocked = summary.totalXp >= (mod.unlockXpRequired || 0);
                  return (
                    <div
                      key={mod.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-slate-900 dark:text-white">
                          {mod.sequence}. {mod.title}
                        </strong>
                        <span className="font-mono text-[11px] text-slate-500">
                          {unlocked ? 'Unlocked' : `Unlocks at ${mod.unlockXpRequired} XP`}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {(mod.lessons || []).map((les: any) => {
                          const prog = (learningHub?.lessonProgress || []).find(
                            (p: any) => p.lessonId === les.id
                          );
                          const completed = prog?.status === 'COMPLETED';
                          return (
                            <div
                              key={les.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2"
                            >
                              <div>
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {les.title}
                                </span>
                                <span className="block font-mono text-[11px] text-slate-500">
                                  +{les.xpReward} XP · {les.exercises?.length || 0} exercises ·{' '}
                                  {completed ? 'COMPLETED' : prog ? 'IN PROGRESS' : 'READY'}
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={!unlocked}
                                onClick={() => void openLesson(les.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#1769AA] disabled:opacity-40 text-white font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                              >
                                <Play size={12} /> {completed ? 'Review' : 'Start'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Interactive Lesson & Exercise Runner */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
            {!activeLessonDetail ? (
              <div className="py-16 text-center space-y-2 text-slate-500 dark:text-slate-400">
                <BookOpen size={24} className="mx-auto text-[#1769AA]" />
                <p className="font-semibold text-slate-700 dark:text-slate-200">
                  Select a lesson from the pathway tree to start interactive practice.
                </p>
                <p>
                  All exercise grading is validated on the server with idempotent XP tracking.
                </p>
              </div>
            ) : (
              <>
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                      {activeLessonDetail.module?.code} · {activeLessonDetail.lesson?.code}
                    </span>
                    <h2 className="text-base font-bold text-[#102D50] dark:text-white">
                      {activeLessonDetail.lesson?.title}
                    </h2>
                  </div>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    +{activeLessonDetail.lesson?.xpReward} XP Lesson Bonus
                  </span>
                </div>

                {/* Concept Overview */}
                <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/60 p-4 space-y-2">
                  <p className="text-slate-800 dark:text-slate-200">
                    {activeLessonDetail.lesson?.content?.summary}
                  </p>
                  {activeLessonDetail.lesson?.content?.keyConcepts?.length > 0 && (
                    <ul className="list-disc pl-5 space-y-0.5 text-slate-700 dark:text-slate-300">
                      {activeLessonDetail.lesson.content.keyConcepts.map((kc: string) => (
                        <li key={kc}>{kc}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Exercises */}
                <div className="space-y-4">
                  {(activeLessonDetail.exercises || []).map((ex: any, idx: number) => {
                    const fb = exerciseFeedback[ex.id];
                    const curVal = exerciseAnswers[ex.id];

                    return (
                      <div
                        key={ex.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                            Exercise {idx + 1} · {ex.exerciseType}
                          </span>
                          <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                            +{ex.xpValue} XP
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {ex.prompt}
                        </p>

                        {(ex.exerciseType === 'MULTIPLE_CHOICE' ||
                          ex.exerciseType === 'TRUE_FALSE') && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(ex.options || []).map((opt: string) => {
                              const selected = curVal === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() =>
                                    setExerciseAnswers((prev) => ({ ...prev, [ex.id]: opt }))
                                  }
                                  className={`px-3 py-2 rounded-lg border text-left font-medium transition ${
                                    selected
                                      ? 'border-[#102D50] bg-[#102D50] text-white'
                                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {ex.exerciseType === 'MULTIPLE_SELECT' && (
                          <div className="space-y-1.5">
                            {(ex.options || []).map((opt: string) => {
                              const selectedList = Array.isArray(curVal) ? (curVal as string[]) : [];
                              const checked = selectedList.includes(opt);
                              return (
                                <label
                                  key={opt}
                                  className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      const next = e.target.checked
                                        ? [...selectedList, opt]
                                        : selectedList.filter((item) => item !== opt);
                                      setExerciseAnswers((prev) => ({ ...prev, [ex.id]: next }));
                                    }}
                                  />
                                  <span className="text-slate-800 dark:text-slate-200">{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {ex.exerciseType === 'ORDERING' && (
                          <div className="space-y-1.5">
                            {(Array.isArray(curVal) ? (curVal as string[]) : []).map(
                              (step: string, stepIdx: number, arr: string[]) => (
                                <div
                                  key={step}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2"
                                >
                                  <span>
                                    <strong className="font-mono">{stepIdx + 1}.</strong> {step}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={stepIdx === 0}
                                      onClick={() => {
                                        const copy = [...arr];
                                        [copy[stepIdx - 1], copy[stepIdx]] = [
                                          copy[stepIdx],
                                          copy[stepIdx - 1],
                                        ];
                                        setExerciseAnswers((prev) => ({ ...prev, [ex.id]: copy }));
                                      }}
                                      className="p-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-30"
                                    >
                                      <ArrowUp size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={stepIdx === arr.length - 1}
                                      onClick={() => {
                                        const copy = [...arr];
                                        [copy[stepIdx], copy[stepIdx + 1]] = [
                                          copy[stepIdx + 1],
                                          copy[stepIdx],
                                        ];
                                        setExerciseAnswers((prev) => ({ ...prev, [ex.id]: copy }));
                                      }}
                                      className="p-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-30"
                                    >
                                      <ArrowDown size={12} />
                                    </button>
                                  </div>
                                </div>
                              )
                            )}
                          </div>
                        )}

                        {(ex.exerciseType === 'FILL_BLANK' ||
                          ex.exerciseType === 'SHORT_ANSWER' ||
                          ex.exerciseType === 'PRACTICAL_TASK') && (
                          <input
                            type="text"
                            value={typeof curVal === 'string' ? curVal : ''}
                            onChange={(e) =>
                              setExerciseAnswers((prev) => ({ ...prev, [ex.id]: e.target.value }))
                            }
                            placeholder="Type your response..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                          />
                        )}

                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => void submitExercise(ex.id)}
                            className="px-4 py-1.5 rounded-lg bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
                          >
                            Check Answer
                          </button>
                          {fb && (
                            <span
                              className={`font-semibold ${
                                fb.isCorrect
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {fb.feedback}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-slate-600 dark:text-slate-300">
                    Status: <strong>{activeLessonDetail.progress?.status || 'IN_PROGRESS'}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={completingLesson}
                    onClick={() => void completeLesson(activeLessonDetail.lesson.id)}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 size={14} />{' '}
                    {completingLesson ? 'Completing...' : 'Complete Lesson & Claim XP'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // VIEW 2: MULTI-BODY QUALIFICATIONS & EVIDENCE SUBMISSION
  // ==========================================================================
  if (view === 'qualifications') {
    const selectedSq = myQualifications.find((s) => s.id === selectedSqId) || myQualifications[0] || null;

    return (
      <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_1.35fr] gap-6 text-xs">
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const created = await mbCandApi<any>('/api/student-qualifications', {
                  method: 'POST',
                  body: JSON.stringify({ qualificationId: enrollQualId }),
                });
                onNotify?.('ok', 'Enrolled in qualification track.');
                setSelectedSqId(created.id);
                await loadViewData();
              } catch (err) {
                onNotify?.('err', err instanceof Error ? err.message : 'Unable to enrol.');
              }
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <Layers size={16} /> Enrol in Another Awarding Body Qualification
            </h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={enrollQualId}
                onChange={(e) => setEnrollQualId(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {catalogueQuals.map((q) => (
                  <option key={q.id} value={q.id}>
                    [{q.awardingBody?.shortName}] {q.code} — {q.title}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold whitespace-nowrap shrink-0"
              >
                Enrol Track
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              My Enrolled Qualifications ({myQualifications.length})
            </h3>
            <div className="space-y-2.5">
              {myQualifications.map((sq) => (
                <div
                  key={sq.id}
                  onClick={async () => {
                    setSelectedSqId(sq.id);
                    if (sq.requirements?.[0]) {
                      setEvidenceForm((prev) => ({
                        ...prev,
                        requirementId: sq.requirements[0].id,
                      }));
                    }
                    const ev = await mbCandApi<any>(
                      `/api/student-qualifications/${encodeURIComponent(sq.id)}/eligibility`
                    ).catch(() => null);
                    setSqEligibility(ev);
                  }}
                  className={`rounded-xl border p-3.5 cursor-pointer space-y-1 ${
                    selectedSq?.id === sq.id
                      ? 'border-[#1769AA] bg-blue-50/50 dark:bg-slate-800/80'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                      {sq.awardingBody?.shortName || 'BODY'} · {sq.qualification?.code}
                    </span>
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {sq.status}
                    </span>
                  </div>
                  <strong className="text-sm text-slate-900 dark:text-white block">
                    {sq.qualification?.title}
                  </strong>
                  <p className="text-slate-500">
                    {sq.requirements?.length || 0} requirement(s) · {sq.evidence?.length || 0} evidence
                    item(s)
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Qualification Requirements & Evidence Submission */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          {!selectedSq ? (
            <p className="py-12 text-center text-slate-500">
              Enrol in a qualification to inspect requirements and submit verification evidence.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#102D50] dark:text-white">
                    {selectedSq.qualification?.title}
                  </h3>
                  <p className="text-slate-500">
                    Awarding Body: {selectedSq.awardingBody?.name} · Pass Mark{' '}
                    {selectedSq.qualification?.minimumPassMark}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const ev = await mbCandApi<any>(
                        `/api/student-qualifications/${encodeURIComponent(selectedSq.id)}/eligibility`
                      );
                      setSqEligibility(ev);
                    } catch (err) {
                      onNotify?.('err', err instanceof Error ? err.message : 'Check failed.');
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Check Eligibility
                </button>
              </div>

              {sqEligibility && sqEligibility.studentQualificationId === selectedSq.id && (
                <div
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    sqEligibility.eligible
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center gap-1.5">
                      {sqEligibility.eligible ? (
                        <CheckCircle2 size={15} className="text-emerald-700" />
                      ) : (
                        <AlertTriangle size={15} className="text-amber-700" />
                      )}
                      Status: {sqEligibility.status}
                    </span>
                    <span className="font-mono tabular-nums">
                      {sqEligibility.requirementsPassed + sqEligibility.requirementsWaived}/
                      {sqEligibility.mandatoryTotal} mandatory satisfied
                    </span>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    {(sqEligibility.results || []).map((r: any) => (
                      <div
                        key={r.requirementId}
                        className="rounded-lg bg-white/80 dark:bg-slate-900/70 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div>
                          <strong className="text-slate-900 dark:text-white">
                            {r.code} — {r.title}
                          </strong>
                          <span className="block text-slate-600 dark:text-slate-300">{r.message}</span>
                        </div>
                        <span className="font-mono font-bold shrink-0">{r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Submit Evidence Form */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await mbCandApi(
                      `/api/student-qualifications/${encodeURIComponent(selectedSq.id)}/evidence`,
                      {
                        method: 'POST',
                        body: JSON.stringify({
                          requirementId: evidenceForm.requirementId,
                          textValue: evidenceForm.textValue,
                          fileUrl:
                            evidenceForm.fileUrl && evidenceForm.fileUrl !== '/platform/evidence/'
                              ? evidenceForm.fileUrl
                              : undefined,
                          externalExamRef: evidenceForm.externalExamRef || undefined,
                        }),
                      }
                    );
                    onNotify?.(
                      'ok',
                      'Evidence submitted for authorised assessor verification.'
                    );
                    setEvidenceForm((prev) => ({
                      ...prev,
                      textValue: '',
                      externalExamRef: '',
                    }));
                    await loadViewData();
                  } catch (err) {
                    onNotify?.('err', err instanceof Error ? err.message : 'Submission failed.');
                  }
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-2.5"
              >
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Upload size={14} /> Submit Requirement Evidence for Review
                </h4>
                <select
                  required
                  value={evidenceForm.requirementId}
                  onChange={(e) =>
                    setEvidenceForm({ ...evidenceForm, requirementId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {(selectedSq.requirements || []).map((req: any) => (
                    <option key={req.id} value={req.id}>
                      {req.code} — {req.title} ({req.requirementType})
                    </option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  required
                  placeholder="Describe portfolio project, industrial attachment details, or official sitting..."
                  value={evidenceForm.textValue}
                  onChange={(e) => setEvidenceForm({ ...evidenceForm, textValue: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Internal doc path (/api/documents/...)"
                    value={evidenceForm.fileUrl}
                    onChange={(e) => setEvidenceForm({ ...evidenceForm, fileUrl: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                  <input
                    placeholder="External Exam Ref (optional)"
                    value={evidenceForm.externalExamRef}
                    onChange={(e) =>
                      setEvidenceForm({ ...evidenceForm, externalExamRef: e.target.value })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Submit Evidence for Review
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  // ==========================================================================
  // VIEW 3: DIGITAL SKILLS PASSPORT
  // ==========================================================================
  return (
    <div className="space-y-6 text-xs">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
              HIGHTECH COLLEGE · MULTI-BODY DIGITAL SKILLS PASSPORT
            </p>
            <h2 className="text-xl font-bold text-[#102D50] dark:text-white">
              {passport?.student?.studentName || 'Candidate'} ({passport?.student?.studentRegNo})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-[#102D50] text-white font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Printer size={14} /> Print Skills Passport
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <span className="text-slate-500 block">Practice XP &amp; Level</span>
            <strong className="text-lg font-mono tabular-nums text-[#102D50] dark:text-white">
              {passport?.learningSummary?.totalXp ?? 0} XP · Lvl{' '}
              {passport?.learningSummary?.currentLevel ?? 1}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <span className="text-slate-500 block">Daily Streak</span>
            <strong className="text-lg font-mono tabular-nums text-[#102D50] dark:text-white">
              {passport?.learningSummary?.currentStreakDays ?? 0} day(s)
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <span className="text-slate-500 block">Qualification Tracks</span>
            <strong className="text-lg font-mono tabular-nums text-[#102D50] dark:text-white">
              {passport?.qualifications?.length ?? 0}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <span className="text-slate-500 block">QR Digital Certificates</span>
            <strong className="text-lg font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {passport?.certificates?.length ?? 0}
            </strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <ShieldCheck size={16} /> Multi-Body Qualification Progress &amp; Badges
          </h3>
          {(passport?.qualifications || []).map((q: any) => (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1"
            >
              <div className="flex justify-between font-bold">
                <span className="text-slate-900 dark:text-white">
                  {q.awardingBody?.shortName} · {q.qualification?.title}
                </span>
                <span className="font-mono text-[#1769AA] dark:text-blue-400">
                  {q.eligibility?.status || q.status}
                </span>
              </div>
              <p className="font-mono text-slate-500">
                Mandatory passed:{' '}
                {(q.eligibility?.requirementsPassed ?? 0) + (q.eligibility?.requirementsWaived ?? 0)}
                /{q.eligibility?.mandatoryTotal ?? 0}
              </p>
            </div>
          ))}
          {(passport?.badges || []).length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <h4 className="font-bold text-slate-800 dark:text-slate-200">Achievement Badges</h4>
              {passport.badges.map((b: any) => (
                <div key={b.code} className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                  <span className="font-semibold">{b.title}</span>
                  <span className="font-mono text-[11px] text-slate-500">{b.description}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <QrCode size={16} /> Verified Institutional &amp; External Certificates
          </h3>
          {(passport?.certificates || []).length === 0 ? (
            <p className="text-slate-500">
              No issued certificates yet. Complete qualification requirements to unlock verified credentials.
            </p>
          ) : (
            passport.certificates.map((cert: any) => (
              <div
                key={cert.id}
                className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 p-4 space-y-1.5"
              >
                <div className="flex justify-between font-bold text-emerald-950 dark:text-emerald-200">
                  <span>{cert.qualificationTitle}</span>
                  <span className="font-mono">{cert.serialNumber}</span>
                </div>
                <p className="text-emerald-900 dark:text-emerald-200">
                  {cert.examBody} · Issued by {cert.issuedByName} · Code:{' '}
                  <span className="font-mono font-bold">{cert.verificationCode}</span>
                </p>
                <a
                  href={`/api/public/verify-certificate/${encodeURIComponent(cert.serialNumber)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-emerald-900 dark:text-emerald-300 underline"
                >
                  <ExternalLink size={12} /> Verify Public QR Credential
                </a>
              </div>
            ))
          )}
        </div>
      </div>

      {/* COMPETENCY & SKILLS MASTERY PASSPORT */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-bold text-[#102D50] dark:text-white">
              Verified Competency &amp; Skills Mastery Profile
            </h3>
            <p className="text-slate-600 dark:text-slate-300">
              Only staff-accepted evidence updates your mastery score and competency level (NOT_ASSESSED through EXPERT).
            </p>
          </div>
          {skillsPassport?.summary && (
            <div className="flex flex-wrap gap-4 font-mono tabular-nums">
              <div>
                <span className="text-slate-500 block">Assessed Skills</span>
                <strong className="text-sm text-[#102D50] dark:text-white">
                  {skillsPassport.summary.assessedSkillsCount}/{skillsPassport.summary.totalSkills}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Competent+</span>
                <strong className="text-sm text-emerald-700 dark:text-emerald-400">
                  {skillsPassport.summary.competentOrAboveCount}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Avg Mastery</span>
                <strong className="text-sm text-[#1769AA] dark:text-blue-400">
                  {skillsPassport.summary.overallMasteryScore}%
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Accepted / Pending</span>
                <strong className="text-sm text-slate-900 dark:text-white">
                  {skillsPassport.summary.acceptedEvidenceCount} /{' '}
                  {skillsPassport.summary.pendingEvidenceCount}
                </strong>
              </div>
            </div>
          )}
        </div>

        {/* Skill Mastery Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {(skillsPassport?.skills || []).map((sk: any) => (
            <div
              key={sk.skillId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                  {sk.skillCode} · {sk.categoryName}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {sk.level}
                </span>
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{sk.skillName}</h4>
              <div className="w-full h-1.5 rounded bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div className={`h-full bg-[#1769AA] ${xpBarWidthClass(Math.round(sk.masteryScore || 0))}`} />
              </div>
              <div className="flex items-center justify-between font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                <span>Mastery: {sk.masteryScore}%</span>
                <span>
                  {sk.acceptedEvidenceCount} accepted · {sk.pendingEvidenceCount} pending
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Submit Skill Evidence Form & Evidence Trail */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-200 dark:border-slate-800">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingSkillEv(true);
              try {
                await mbCandApi('/api/skills/evidence', {
                  method: 'POST',
                  body: JSON.stringify({
                    skillId: skillEvForm.skillId,
                    evidenceType: skillEvForm.evidenceType,
                    sourceType: 'PORTFOLIO_UPLOAD',
                    sourceId: `stu-ev-${Date.now()}`,
                    title: skillEvForm.title.trim(),
                    description: skillEvForm.description.trim(),
                    score: Number(skillEvForm.score),
                    maxScore: Number(skillEvForm.maxScore),
                    documentId: skillEvForm.documentId.trim() || undefined,
                  }),
                });
                onNotify?.(
                  'ok',
                  'Skill evidence submitted for assessor verification (mastery updates after approval).'
                );
                setSkillEvForm((prev) => ({
                  ...prev,
                  title: '',
                  description: '',
                  documentId: '',
                }));
                await loadViewData();
              } catch (err) {
                onNotify?.(
                  'err',
                  err instanceof Error ? err.message : 'Unable to submit skill evidence.'
                );
              } finally {
                setSubmittingSkillEv(false);
              }
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-3"
          >
            <h4 className="font-bold text-sm text-[#102D50] dark:text-white flex items-center gap-2">
              <Upload size={14} /> Submit Competency Evidence
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={skillEvForm.skillId}
                onChange={(e) => setSkillEvForm({ ...skillEvForm, skillId: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {(skillsCatalogue?.skills || []).map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
              <select
                value={skillEvForm.evidenceType}
                onChange={(e) => setSkillEvForm({ ...skillEvForm, evidenceType: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="PORTFOLIO">PORTFOLIO</option>
                <option value="PRACTICAL_ASSESSMENT">PRACTICAL_ASSESSMENT</option>
                <option value="PROJECT">PROJECT</option>
                <option value="LESSON_EXERCISE">LESSON_EXERCISE</option>
                <option value="OTHER">OTHER</option>
              </select>
            </div>
            <input
              required
              placeholder="Evidence title (e.g. Pivot Table Revenue Workbook)"
              value={skillEvForm.title}
              onChange={(e) => setSkillEvForm({ ...skillEvForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <textarea
              rows={2}
              placeholder="Describe practical steps, deliverables, or rubric outcomes..."
              value={skillEvForm.description}
              onChange={(e) => setSkillEvForm({ ...skillEvForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={0}
                value={skillEvForm.score}
                onChange={(e) => setSkillEvForm({ ...skillEvForm, score: Number(e.target.value) })}
                placeholder="Self Score"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <input
                type="number"
                min={1}
                value={skillEvForm.maxScore}
                onChange={(e) => setSkillEvForm({ ...skillEvForm, maxScore: Number(e.target.value) })}
                placeholder="Max Score"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <input
                placeholder="DMS Document ID (optional)"
                value={skillEvForm.documentId}
                onChange={(e) => setSkillEvForm({ ...skillEvForm, documentId: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={submittingSkillEv}
              className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {submittingSkillEv ? 'Submitting...' : 'Submit Evidence for Assessor Review'}
            </button>
          </form>

          <div className="space-y-2.5">
            <h4 className="font-bold text-sm text-[#102D50] dark:text-white">
              Evidence Verification History &amp; Audit Trail
            </h4>
            {(skillsPassport?.evidence || []).length === 0 ? (
              <p className="text-slate-500">No skill evidence records submitted yet.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {(skillsPassport?.evidence || []).map((ev: any) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {ev.skillCode} · {ev.title}
                      </span>
                      <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                        {ev.status}
                      </span>
                    </div>
                    <p className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      Score: {ev.score}/{ev.maxScore} · Weight {ev.weight} · {ev.evidenceType}
                    </p>
                    {ev.reviewNote && (
                      <p className="text-slate-600 dark:text-slate-300">
                        Assessor ({ev.assessorName || 'Staff'}): {ev.reviewNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
