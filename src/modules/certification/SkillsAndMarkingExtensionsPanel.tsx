import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Layers,
  Plus,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface SkillsAndMarkingExtensionsPanelProps {
  userRole: string;
  userName: string;
  markings: any[];
  onRefreshParent?: () => Promise<void> | void;
  onNotify?: (type: 'ok' | 'err', text: string) => void;
}

type StudioSection = 'skills' | 'rubrics-moderation' | 'ai-studio';

async function extApi<T>(url: string, init?: RequestInit): Promise<T> {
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

export default function SkillsAndMarkingExtensionsPanel({
  markings,
  onRefreshParent,
  onNotify,
}: SkillsAndMarkingExtensionsPanelProps) {
  const [section, setSection] = useState<StudioSection>('skills');
  const [loading, setLoading] = useState(false);

  // Skills state
  const [catalogue, setCatalogue] = useState<{ categories: any[]; skills: any[] }>({
    categories: [],
    skills: [],
  });
  const [evidenceQueue, setEvidenceQueue] = useState<any[]>([]);
  const [evidenceFilter, setEvidenceFilter] = useState('ALL');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [newSkill, setNewSkill] = useState({
    categoryId: 'skcat-prod',
    code: '',
    name: '',
    moduleCode: 'ICDL-M03',
    targetLevel: 'COMPETENT',
  });

  // Rubrics, multi-round marking, practicals
  const [rubrics, setRubrics] = useState<any[]>([]);
  const [markingRecords, setMarkingRecords] = useState<any[]>([]);
  const [moderations, setModerations] = useState<any[]>([]);
  const [decisions, setDecisions] = useState<any[]>([]);
  const [practicalSubs, setPracticalSubs] = useState<any[]>([]);
  const [selectedSubId, setSelectedSubId] = useState<string>(markings[0]?.id || 'mrk-001');
  const [markForm, setMarkForm] = useState({
    round: 'FIRST' as 'FIRST' | 'SECOND' | 'FINAL',
    manualScore: 34,
    feedback: 'Verified structured rubric criteria.',
  });
  const [moderateReason, setModerateReason] = useState(
    'Second moderator verified rubric alignment and calculation accuracy.'
  );
  const [newRubric, setNewRubric] = useState({
    examId: 'ICDL-M03',
    title: '',
    criterionLabel: '',
    criterionMarks: 20,
  });
  const [practicalReviewScore, setPracticalReviewScore] = useState<Record<string, number>>({});
  const [practicalReviewNotes, setPracticalReviewNotes] = useState<Record<string, string>>({});

  // AI Studio state
  const [aiData, setAiData] = useState<{ jobs: any[]; reviews: any[] }>({ jobs: [], reviews: [] });
  const [aiGenForm, setAiGenForm] = useState({
    examBody: 'ICDL',
    moduleCode: 'ICDL-M03',
    topic: 'Pivot Tables and Lookup Formulas',
    difficulty: 'MEDIUM',
    questionType: 'SINGLE_CHOICE_MCQ',
    count: 2,
  });
  const [aiSuggestSubId, setAiSuggestSubId] = useState<string>(markings[0]?.id || 'mrk-001');
  const [overrideScores, setOverrideScores] = useState<Record<string, string>>({});
  const [overrideFeedbacks, setOverrideFeedbacks] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, evRes, rubRes, recRes, pracRes, aiRes] = await Promise.all([
        extApi<any>('/api/skills/catalogue?includeInactive=true').catch(() => ({
          categories: [],
          skills: [],
        })),
        extApi<any[]>('/api/skills/evidence').catch(() => []),
        extApi<any[]>('/api/exam-engine/marking/rubrics').catch(() => []),
        extApi<any>('/api/exam-engine/marking/records').catch(() => ({
          records: [],
          moderations: [],
          decisions: [],
        })),
        extApi<any[]>('/api/exam-engine/practical/submissions').catch(() => []),
        extApi<any>('/api/ai-assessment/jobs').catch(() => ({ jobs: [], reviews: [] })),
      ]);
      setCatalogue(catRes);
      setEvidenceQueue(evRes);
      setRubrics(rubRes);
      setMarkingRecords(recRes.records || []);
      setModerations(recRes.moderations || []);
      setDecisions(recRes.decisions || []);
      setPracticalSubs(pracRes);
      setAiData(aiRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredEvidence = evidenceQueue.filter(
    (e) => evidenceFilter === 'ALL' || e.status === evidenceFilter
  );

  return (
    <div className="space-y-5 text-xs">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
              SKILLS MASTERY, MODERATION &amp; AI ASSESSMENT STUDIO
            </p>
            <h2 className="text-lg font-bold text-[#102D50] dark:text-white">
              Competency Verification, Multi-Round Marking &amp; AI Review Queue
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw size={13} /> {loading ? 'Refreshing...' : 'Refresh Studio'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-slate-200 dark:border-slate-800 pt-3">
          {[
            { id: 'skills' as const, label: 'Skills Catalogue & Evidence Review', icon: ShieldCheck },
            { id: 'rubrics-moderation' as const, label: 'Practical Tasks, Rubrics & Separation of Duties', icon: Scale },
            { id: 'ai-studio' as const, label: 'AI Question & Marking Studio', icon: Bot },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`px-3.5 py-2 rounded-xl font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-[#102D50] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: SKILLS CATALOGUE & EVIDENCE REVIEW */}
      {section === 'skills' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <ClipboardCheck size={16} /> Student Skill Evidence Verification Queue
              </h3>
              <select
                value={evidenceFilter}
                onChange={(e) => setEvidenceFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="ALL">All Statuses</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            {filteredEvidence.length === 0 ? (
              <p className="py-8 text-center text-slate-500">
                No skill evidence records match the selected status filter.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                          {ev.skillCode} · {ev.studentRegNo} · {ev.evidenceType}
                        </span>
                        <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                          {ev.title}
                        </h4>
                      </div>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {ev.status} · <span className="tabular-nums">{ev.score}/{ev.maxScore}</span> (w{ev.weight})
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{ev.description}</p>
                    {ev.reviewNote && (
                      <p className="text-slate-500">Assessor note: {ev.reviewNote}</p>
                    )}

                    {(ev.status === 'SUBMITTED' || ev.status === 'UNDER_REVIEW') && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          value={reviewNotes[ev.id] || ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [ev.id]: e.target.value }))
                          }
                          placeholder="Assessor verification or rejection note..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await extApi(`/api/skills/evidence/${ev.id}/review`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  decision: 'ACCEPTED',
                                  reviewNote:
                                    reviewNotes[ev.id] || 'Verified competency achievement.',
                                }),
                              });
                              onNotify?.('ok', `Accepted skill evidence for ${ev.studentRegNo}.`);
                              await loadData();
                            } catch (err) {
                              onNotify?.('err', err instanceof Error ? err.message : 'Review failed.');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0"
                        >
                          Accept Evidence
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await extApi(`/api/skills/evidence/${ev.id}/review`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  decision: 'REJECTED',
                                  reviewNote:
                                    reviewNotes[ev.id] ||
                                    'Insufficient practical verification evidence attached.',
                                }),
                              });
                              onNotify?.('ok', `Rejected skill evidence for ${ev.studentRegNo}.`);
                              await loadData();
                            } catch (err) {
                              onNotify?.('err', err instanceof Error ? err.message : 'Review failed.');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 font-semibold whitespace-nowrap shrink-0"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await extApi('/api/skills/skills', {
                    method: 'POST',
                    body: JSON.stringify(newSkill),
                  });
                  onNotify?.('ok', `Added skill ${newSkill.code} to catalogue.`);
                  setNewSkill({ ...newSkill, code: '', name: '' });
                  await loadData();
                } catch (err) {
                  onNotify?.('err', err instanceof Error ? err.message : 'Could not add skill.');
                }
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <Plus size={15} /> Register Institutional Competency Skill
              </h3>
              <select
                value={newSkill.categoryId}
                onChange={(e) => setNewSkill({ ...newSkill, categoryId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {catalogue.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Code (e.g. PROD-003)"
                  value={newSkill.code}
                  onChange={(e) => setNewSkill({ ...newSkill, code: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
                <input
                  placeholder="Module (e.g. ICDL-M03)"
                  value={newSkill.moduleCode}
                  onChange={(e) => setNewSkill({ ...newSkill, moduleCode: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <input
                required
                placeholder="Skill Title"
                value={newSkill.name}
                onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
              >
                Add Skill to Catalogue
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <Layers size={15} /> Active Skills Catalogue ({catalogue.skills.length})
              </h3>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {catalogue.skills.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                        {s.code}
                      </span>{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">{s.name}</span>
                      <span className="block text-[11px] text-slate-500">
                        Target: {s.targetLevel} · {s.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await extApi(`/api/skills/skills/${s.id}/active`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !s.isActive }),
                          });
                          await loadData();
                        } catch (err) {
                          onNotify?.('err', err instanceof Error ? err.message : 'Toggle failed.');
                        }
                      }}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold whitespace-nowrap shrink-0"
                    >
                      {s.isActive ? 'Disable' : 'Activate'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: PRACTICAL TASKS, RUBRICS, MULTI-ROUND MARKING & SEPARATION OF DUTIES */}
      {section === 'rubrics-moderation' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Multi-round Marking & Separation-of-Duties Approval */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <FileCheck2 size={16} /> Multi-Round Marking &amp; Separation-of-Duties Release
              </h3>
              <p className="text-slate-600 dark:text-slate-300">
                Markers record Round 1 or Round 2 scores. An independent officer must approve the
                marking record and authorize result release (self-approval is blocked).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={selectedSubId}
                  onChange={(e) => setSelectedSubId(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {markings.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.attemptRef} · {m.studentRegNo} ({m.moduleCode})
                    </option>
                  ))}
                </select>
                <select
                  value={markForm.round}
                  onChange={(e) =>
                    setMarkForm({ ...markForm, round: e.target.value as 'FIRST' | 'SECOND' | 'FINAL' })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="FIRST">Round 1 (First)</option>
                  <option value="SECOND">Round 2 (Second)</option>
                  <option value="FINAL">Final Adjudication</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={markForm.manualScore}
                  onChange={(e) =>
                    setMarkForm({ ...markForm, manualScore: Number(e.target.value) })
                  }
                  placeholder="Manual score"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
                <input
                  value={markForm.feedback}
                  onChange={(e) => setMarkForm({ ...markForm, feedback: e.target.value })}
                  placeholder="Marker rubric feedback"
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await extApi('/api/exam-engine/marking/records', {
                      method: 'POST',
                      body: JSON.stringify({
                        markingSubmissionId: selectedSubId,
                        ...markForm,
                      }),
                    });
                    onNotify?.('ok', `Saved ${markForm.round} marking round record.`);
                    await loadData();
                    await onRefreshParent?.();
                  } catch (err) {
                    onNotify?.('err', err instanceof Error ? err.message : 'Save mark failed.');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
              >
                Save Marking Round
              </button>

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <input
                  value={moderateReason}
                  onChange={(e) => setModerateReason(e.target.value)}
                  placeholder="Moderation reason (min 10 chars)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                {markingRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between font-mono">
                      <strong className="text-slate-900 dark:text-white">
                        {rec.round} · {rec.studentRegNo} · {rec.totalScore}/{rec.maxScore}
                      </strong>
                      <span className="font-bold text-[#1769AA]">{rec.status}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      Marker: {rec.markerName} · {rec.feedback}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await extApi('/api/exam-engine/marking/moderate', {
                              method: 'POST',
                              body: JSON.stringify({
                                markingRecordId: rec.id,
                                outcome: 'CONFIRMED',
                                reason: moderateReason,
                              }),
                            });
                            onNotify?.('ok', 'Moderation record logged.');
                            await loadData();
                          } catch (err) {
                            onNotify?.('err', err instanceof Error ? err.message : 'Moderation failed.');
                          }
                        }}
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold"
                      >
                        Moderate (Confirm)
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await extApi(`/api/exam-engine/marking/records/${rec.id}/approve`, {
                              method: 'POST',
                            });
                            onNotify?.('ok', 'Marking record approved by independent officer.');
                            await loadData();
                          } catch (err) {
                            onNotify?.('err', err instanceof Error ? err.message : 'Approval blocked.');
                          }
                        }}
                        className="px-2.5 py-1 rounded bg-[#1769AA] text-white font-semibold"
                      >
                        Approve Mark (≠ Marker)
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await extApi(
                              `/api/exam-engine/results/${rec.markingSubmissionId}/approve`,
                              { method: 'POST' }
                            );
                            onNotify?.('ok', 'Result decision approved.');
                            await loadData();
                          } catch (err) {
                            onNotify?.('err', err instanceof Error ? err.message : 'Result approval failed.');
                          }
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold"
                      >
                        Approve Result
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await extApi(
                              `/api/exam-engine/results/${rec.markingSubmissionId}/release`,
                              { method: 'POST' }
                            );
                            onNotify?.('ok', 'Result released to candidate portal.');
                            await loadData();
                            await onRefreshParent?.();
                          } catch (err) {
                            onNotify?.('err', err instanceof Error ? err.message : 'Release blocked.');
                          }
                        }}
                        className="px-2.5 py-1 rounded bg-[#102D50] text-white font-semibold"
                      >
                        Release Result
                      </button>
                    </div>
                  </div>
                ))}
                {moderations.length > 0 && (
                  <p className="text-[11px] font-mono text-slate-500">
                    Recorded moderations: {moderations.length} · Result decisions: {decisions.length}
                  </p>
                )}
              </div>
            </div>

            {/* Rubrics & Practical Submissions */}
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await extApi('/api/exam-engine/marking/rubrics', {
                      method: 'POST',
                      body: JSON.stringify({
                        examId: newRubric.examId,
                        title: newRubric.title,
                        criteria: [
                          {
                            label: newRubric.criterionLabel,
                            maxMarks: newRubric.criterionMarks,
                          },
                        ],
                      }),
                    });
                    onNotify?.('ok', 'Created examination marking rubric.');
                    setNewRubric({ ...newRubric, title: '', criterionLabel: '' });
                    await loadData();
                  } catch (err) {
                    onNotify?.('err', err instanceof Error ? err.message : 'Failed to create rubric.');
                  }
                }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
              >
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                  <Award size={15} /> Exam Marking Rubrics ({rubrics.length})
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Exam / Module Code"
                    value={newRubric.examId}
                    onChange={(e) => setNewRubric({ ...newRubric, examId: e.target.value })}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                  <input
                    required
                    placeholder="Rubric Title"
                    value={newRubric.title}
                    onChange={(e) => setNewRubric({ ...newRubric, title: e.target.value })}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Primary Criterion Label"
                    value={newRubric.criterionLabel}
                    onChange={(e) =>
                      setNewRubric({ ...newRubric, criterionLabel: e.target.value })
                    }
                    className="col-span-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={newRubric.criterionMarks}
                    onChange={(e) =>
                      setNewRubric({ ...newRubric, criterionMarks: Number(e.target.value) })
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-[#102D50] text-white font-semibold"
                >
                  Save Rubric
                </button>
              </form>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                  Practical Task Submissions ({practicalSubs.length})
                </h3>
                {practicalSubs.length === 0 ? (
                  <p className="text-slate-500">
                    No DMS-backed practical task uploads pending review yet.
                  </p>
                ) : (
                  practicalSubs.map((ps) => (
                    <div
                      key={ps.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                    >
                      <div className="flex justify-between font-mono">
                        <strong>
                          {ps.studentRegNo} · {ps.fileName}
                        </strong>
                        <span>{ps.status}</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={0}
                          max={ps.maxScore}
                          value={practicalReviewScore[ps.id] ?? ps.score ?? 30}
                          onChange={(e) =>
                            setPracticalReviewScore((p) => ({
                              ...p,
                              [ps.id]: Number(e.target.value),
                            }))
                          }
                          className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                        />
                        <input
                          value={practicalReviewNotes[ps.id] || ''}
                          onChange={(e) =>
                            setPracticalReviewNotes((p) => ({ ...p, [ps.id]: e.target.value }))
                          }
                          placeholder="Practical assessment note..."
                          className="flex-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await extApi(`/api/exam-engine/practical/submissions/${ps.id}/review`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  score: practicalReviewScore[ps.id] ?? 30,
                                  reviewNotes:
                                    practicalReviewNotes[ps.id] ||
                                    'Practical artifact verified cleanly.',
                                  status: 'GRADED',
                                }),
                              });
                              onNotify?.('ok', `Graded practical submission for ${ps.studentRegNo}.`);
                              await loadData();
                            } catch (err) {
                              onNotify?.('err', err instanceof Error ? err.message : 'Grading failed.');
                            }
                          }}
                          className="px-3 py-1 rounded bg-emerald-700 text-white font-semibold"
                        >
                          Grade
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: AI-ASSISTED QUESTION & MARKING STUDIO */}
      {section === 'ai-studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await extApi<any>('/api/ai-assessment/questions/generate', {
                    method: 'POST',
                    body: JSON.stringify(aiGenForm),
                  });
                  onNotify?.(
                    'ok',
                    `Generated ${res.questions?.length || 0} DRAFT question(s) queued for human review.`
                  );
                  await loadData();
                } catch (err) {
                  onNotify?.('err', err instanceof Error ? err.message : 'AI generation failed.');
                }
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <Sparkles size={16} className="text-[#1769AA]" /> Generate Question Drafts (Gemini)
              </h3>
              <p className="text-slate-600 dark:text-slate-300">
                All AI-generated items enter strictly in <strong>DRAFT</strong> status and must be
                reviewed by authorised academic staff before publishing.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={aiGenForm.examBody}
                  onChange={(e) => setAiGenForm({ ...aiGenForm, examBody: e.target.value })}
                  placeholder="Exam Body"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  value={aiGenForm.moduleCode}
                  onChange={(e) => setAiGenForm({ ...aiGenForm, moduleCode: e.target.value })}
                  placeholder="Module Code"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <input
                required
                value={aiGenForm.topic}
                onChange={(e) => setAiGenForm({ ...aiGenForm, topic: e.target.value })}
                placeholder="Topic / Competency Area"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={aiGenForm.questionType}
                  onChange={(e) => setAiGenForm({ ...aiGenForm, questionType: e.target.value })}
                  className="col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="SINGLE_CHOICE_MCQ">Single Choice MCQ</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="SHORT_ANSWER">Short Answer</option>
                  <option value="ESSAY">Structured Essay</option>
                </select>
                <select
                  value={aiGenForm.difficulty}
                  onChange={(e) => setAiGenForm({ ...aiGenForm, difficulty: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
              >
                Generate DRAFT Questions
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                Request AI Provisional Marking Suggestion
              </h3>
              <div className="flex gap-2">
                <select
                  value={aiSuggestSubId}
                  onChange={(e) => setAiSuggestSubId(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {markings.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.attemptRef} · {m.studentRegNo} ({m.moduleCode})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await extApi('/api/ai-assessment/marking/suggest', {
                        method: 'POST',
                        body: JSON.stringify({ markingSubmissionId: aiSuggestSubId }),
                      });
                      onNotify?.(
                        'ok',
                        'AI marking suggestion recorded in human review queue (official scores unchanged).'
                      );
                      await loadData();
                    } catch (err) {
                      onNotify?.('err', err instanceof Error ? err.message : 'Suggestion failed.');
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Suggest Mark
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <CheckCircle2 size={16} /> Human AI Review Queue ({aiData.reviews.length})
            </h3>
            {aiData.reviews.length === 0 ? (
              <p className="py-8 text-center text-slate-500">
                No AI drafts or marking suggestions waiting for human review.
              </p>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto">
                {aiData.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                  >
                    <div className="flex justify-between font-mono">
                      <strong className="text-[#1769AA] dark:text-blue-400">
                        {rev.targetType} · {rev.targetId}
                      </strong>
                      <span className="font-bold">{rev.humanDecision}</span>
                    </div>
                    {rev.suggestedScore !== null && rev.suggestedScore !== undefined && (
                      <p className="font-mono text-slate-700 dark:text-slate-300">
                        AI Suggested Score: <strong>{rev.suggestedScore}</strong> · Confidence{' '}
                        {rev.confidenceScore ?? 0}%
                      </p>
                    )}
                    {rev.suggestedFeedback && (
                      <p className="text-slate-600 dark:text-slate-300">{rev.suggestedFeedback}</p>
                    )}
                    {rev.humanDecision === 'PENDING' && (
                      <div className="space-y-2 pt-1">
                        {rev.targetType === 'MARKING_SUGGESTION' && (
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              type="number"
                              placeholder="Override score"
                              value={overrideScores[rev.id] ?? ''}
                              onChange={(e) =>
                                setOverrideScores((p) => ({ ...p, [rev.id]: e.target.value }))
                              }
                              className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                            />
                            <input
                              placeholder="Lecturer override feedback"
                              value={overrideFeedbacks[rev.id] ?? ''}
                              onChange={(e) =>
                                setOverrideFeedbacks((p) => ({ ...p, [rev.id]: e.target.value }))
                              }
                              className="col-span-2 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                            />
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await extApi(`/api/ai-assessment/reviews/${rev.id}/decision`, {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    decision: overrideScores[rev.id] ? 'EDITED' : 'ACCEPTED',
                                    overrideScore: overrideScores[rev.id]
                                      ? Number(overrideScores[rev.id])
                                      : undefined,
                                    overrideFeedback: overrideFeedbacks[rev.id] || undefined,
                                  }),
                                });
                                onNotify?.('ok', 'Recorded human verification decision.');
                                await loadData();
                              } catch (err) {
                                onNotify?.('err', err instanceof Error ? err.message : 'Decision failed.');
                              }
                            }}
                            className="px-3 py-1 rounded bg-emerald-700 text-white font-semibold"
                          >
                            {overrideScores[rev.id] ? 'Save Lecturer Override' : 'Accept & Queue'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await extApi(`/api/ai-assessment/reviews/${rev.id}/decision`, {
                                  method: 'POST',
                                  body: JSON.stringify({ decision: 'REJECTED' }),
                                });
                                onNotify?.('ok', 'Rejected AI item.');
                                await loadData();
                              } catch (err) {
                                onNotify?.('err', err instanceof Error ? err.message : 'Reject failed.');
                              }
                            }}
                            className="px-3 py-1 rounded border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 font-semibold"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
