import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

async function intvApi<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({ success: false, error: 'Invalid JSON response.' }));
  if (!res.ok || !body.success) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body.data as T;
}

export default function AcademicInterventionWorkspace({ onBack }: { onBack?: () => void }) {
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [data, setData] = useState<any>({
    alerts: [],
    referrals: [],
    plans: [],
    activities: [],
    reviews: [],
  });

  const [referralForm, setReferralForm] = useState({
    studentRegNo: 'HCA/STU/2026/025',
    unitCode: 'ICDL-M03',
    reasonCategory: 'ATTENDANCE',
    summary: '',
  });
  const [planForm, setPlanForm] = useState({
    referralId: 'aref-seed-001',
    title: '',
    academicGoal: '',
    targetDate: '2026-05-15',
    activityTitle: '',
    activityInstructions: '',
  });
  const [reviewForm, setReviewForm] = useState({
    planId: 'iplan-seed-001',
    outcome: 'ON_TRACK',
    progressNote: '',
  });

  const [activeReviewRefId, setActiveReviewRefId] = useState<string | null>(null);
  const [reviewTransitionForm, setReviewTransitionForm] = useState({
    status: 'UNDER_HOD_REVIEW',
    assignedAdvisorId: 'usr-lecturer-kamau',
    assignedAdvisorName: 'Eng. Peter Kamau Njoroge',
    decisionNote: '',
  });
  const [activeTaskRefId, setActiveTaskRefId] = useState<string | null>(null);
  const [linkedTaskForm, setLinkedTaskForm] = useState({
    title: '',
    description: '',
    assigneeKind: 'STUDENT' as 'STUDENT' | 'ADVISOR',
    priority: 'NORMAL' as 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL',
    dueAt: '',
  });
  const [expandedHistoryRefId, setExpandedHistoryRefId] = useState<string | null>(null);
  const [linkedTasksByReferral, setLinkedTasksByReferral] = useState<Record<string, any[]>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await intvApi<any>('/api/interventions/dashboard');
      setData(payload);
      if (payload.referrals?.[0] && !planForm.referralId) {
        setPlanForm((p) => ({ ...p, referralId: payload.referrals[0].id }));
      }
      if (payload.plans?.[0] && !reviewForm.planId) {
        setReviewForm((r) => ({ ...r, planId: payload.plans[0].id }));
      }
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load academic interventions.',
      });
    } finally {
      setLoading(false);
    }
  }, [planForm.referralId, reviewForm.planId]);

  const loadLinkedTasksForReferral = useCallback(async (referralId: string) => {
    try {
      const items = await intvApi<any[]>(
        `/api/task-centre?sourceReferralId=${encodeURIComponent(referralId)}`,
      );
      setLinkedTasksByReferral((prev) => ({ ...prev, [referralId]: items }));
    } catch {
      // Leave empty if caller has no task-centre view permission
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6 text-xs">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
              ACADEMIC INTERVENTION &amp; STUDENT SUCCESS ENGINE
            </p>
            <h1 className="text-2xl font-bold text-[#102D50] dark:text-white tracking-tight">
              Early-Warning Rules, Academic Referrals &amp; Structured Support Plans
            </h1>
            <p className="text-slate-600 dark:text-slate-300">
              Identifies academic risk from attendance, repeated unit failures, and coursework
              backlogs. Confidential Student Welfare / Counselling notes are strictly isolated and
              never accessible here.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await intvApi<any>('/api/interventions/warnings/evaluate', {
                    method: 'POST',
                    body: JSON.stringify({ periodKey: '2026-T1' }),
                  });
                  setBanner({
                    type: 'ok',
                    text: `Evaluated early-warning rules: ${res.createdCount} new alert(s), ${res.deduplicatedSkippedCount} duplicate(s) skipped.`,
                  });
                  await loadData();
                } catch (err) {
                  setBanner({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Evaluation failed.',
                  });
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
            >
              Run Early-Warning Scan
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={14} /> {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3.5 py-2 rounded-xl bg-[#102D50] text-white font-semibold whitespace-nowrap shrink-0"
              >
                Back to Dashboard
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-3 flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <Lock size={14} className="text-[#1769AA] shrink-0" />
          <span>
            Privacy Boundary Active: Only academic indicators, referrals, and study support plans
            are stored or displayed in this workspace.
          </span>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
            banner.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
          }`}
        >
          <span className="font-medium">{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Early Warning Alerts & Referrals */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-600" /> Early-Warning Alerts ({data.alerts.length})
            </h2>
            {data.alerts.map((al: any) => (
              <div
                key={al.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1"
              >
                <div className="flex justify-between font-mono">
                  <strong className="text-[#1769AA] dark:text-blue-400">
                    {al.studentRegNo} · {al.ruleCode}
                  </strong>
                  <span className="font-bold">
                    {al.severity} · {al.status}
                  </span>
                </div>
                <p className="font-semibold text-slate-900 dark:text-white">{al.studentName}</p>
                <p className="text-slate-600 dark:text-slate-300">{al.metricSummary}</p>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await intvApi('/api/interventions/referrals', {
                  method: 'POST',
                  body: JSON.stringify(referralForm),
                });
                setBanner({
                  type: 'ok',
                  text: `Submitted academic referral for ${referralForm.studentRegNo}.`,
                });
                setReferralForm({ ...referralForm, summary: '' });
                await loadData();
              } catch (err) {
                setBanner({
                  type: 'err',
                  text: err instanceof Error ? err.message : 'Referral submission failed.',
                });
              }
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <Plus size={16} /> Submit Academic Referral (Lecturer &rarr; HOD)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                required
                placeholder="Student Reg No"
                value={referralForm.studentRegNo}
                onChange={(e) =>
                  setReferralForm({ ...referralForm, studentRegNo: e.target.value })
                }
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <input
                required
                placeholder="Unit Code"
                value={referralForm.unitCode}
                onChange={(e) => setReferralForm({ ...referralForm, unitCode: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <select
                value={referralForm.reasonCategory}
                onChange={(e) =>
                  setReferralForm({ ...referralForm, reasonCategory: e.target.value })
                }
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="ATTENDANCE">Low Attendance</option>
                <option value="ASSESSMENT_FAILURE">Assessment Failure</option>
                <option value="COURSEWORK_BACKLOG">Coursework Backlog</option>
                <option value="PROGRESSION_RISK">Progression Risk</option>
              </select>
            </div>
            <textarea
              required
              rows={2}
              placeholder="Academic observation and recommended catch-up focus (min 10 chars)..."
              value={referralForm.summary}
              onChange={(e) => setReferralForm({ ...referralForm, summary: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
            >
              Submit Academic Referral
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <UserCheck size={16} /> Academic Referrals ({data.referrals.length})
            </h2>
            {data.referrals.map((ref: any) => {
              const linkedCount = ref.linkedTaskIds?.length ?? 0;
              const linkedTasks = linkedTasksByReferral[ref.id] ?? [];
              const reviewHistory = ref.reviewHistory ?? [];

              return (
                <div
                  key={ref.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                    <strong className="text-[#1769AA] dark:text-blue-400">
                      {ref.referralRef} · {ref.studentRegNo} · {ref.unitCode}
                    </strong>
                    <div className="flex items-center gap-2">
                      {ref.priority && (
                        <span className="rounded-md border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                          {ref.priority}
                        </span>
                      )}
                      <span className="font-bold text-slate-900 dark:text-white">
                        {ref.status}
                      </span>
                    </div>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{ref.summary}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {ref.assignedAdvisorName && <span>Advisor: {ref.assignedAdvisorName}</span>}
                    <span>{linkedCount} linked follow-up task(s)</span>
                    {ref.decisionNote && <span>Note: {ref.decisionNote}</span>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {ref.status === 'SUBMITTED' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await intvApi(`/api/interventions/referrals/${ref.id}/review`, {
                              method: 'POST',
                              body: JSON.stringify({
                                status: 'ASSIGNED',
                                assignedAdvisorId: 'usr-lecturer-kamau',
                                assignedAdvisorName: 'Eng. Peter Kamau Njoroge',
                                decisionNote: 'HOD assigned academic advisor for structured follow-up.',
                              }),
                            });
                            setBanner({
                              type: 'ok',
                              text: `Assigned advisor to ${ref.referralRef}.`,
                            });
                            await loadData();
                          } catch (err) {
                            setBanner({
                              type: 'err',
                              text: err instanceof Error ? err.message : 'HOD review failed.',
                            });
                          }
                        }}
                        className="px-3 py-1 rounded-lg bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
                      >
                        HOD Review &amp; Assign Advisor
                      </button>
                    )}

                    {ref.status !== 'CLOSED' && ref.status !== 'REJECTED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveReviewRefId(activeReviewRefId === ref.id ? null : ref.id);
                            setReviewTransitionForm({
                              status:
                                ref.status === 'SUBMITTED'
                                  ? 'UNDER_HOD_REVIEW'
                                  : ref.status === 'ASSIGNED'
                                    ? 'IN_PROGRESS'
                                    : 'COMPLETED',
                              assignedAdvisorId: ref.assignedAdvisorId || 'usr-lecturer-kamau',
                              assignedAdvisorName:
                                ref.assignedAdvisorName || 'Eng. Peter Kamau Njoroge',
                              decisionNote: '',
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          Update Status
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTaskRefId(activeTaskRefId === ref.id ? null : ref.id);
                            setLinkedTaskForm({
                              title: `Follow up ${ref.unitCode} (${ref.studentRegNo})`,
                              description: `Academic intervention follow-up for referral ${ref.referralRef}.`,
                              assigneeKind: 'STUDENT',
                              priority: 'HIGH',
                              dueAt: '',
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          + Follow-Up Task
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const nextId = expandedHistoryRefId === ref.id ? null : ref.id;
                        setExpandedHistoryRefId(nextId);
                        if (nextId) {
                          void loadLinkedTasksForReferral(ref.id);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      History &amp; Tasks
                    </button>
                  </div>

                  {activeReviewRefId === ref.id && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          const body: Record<string, unknown> = {
                            status: reviewTransitionForm.status,
                            decisionNote: reviewTransitionForm.decisionNote,
                          };
                          if (reviewTransitionForm.status === 'ASSIGNED') {
                            body.assignedAdvisorId = reviewTransitionForm.assignedAdvisorId;
                            body.assignedAdvisorName = reviewTransitionForm.assignedAdvisorName;
                          }
                          await intvApi(`/api/interventions/referrals/${ref.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify(body),
                          });
                          setActiveReviewRefId(null);
                          setBanner({
                            type: 'ok',
                            text: `Referral ${ref.referralRef} transitioned to ${reviewTransitionForm.status}.`,
                          });
                          await loadData();
                        } catch (err) {
                          setBanner({
                            type: 'err',
                            text:
                              err instanceof Error ? err.message : 'Referral transition failed.',
                          });
                        }
                      }}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={reviewTransitionForm.status}
                          onChange={(e) =>
                            setReviewTransitionForm({
                              ...reviewTransitionForm,
                              status: e.target.value,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="UNDER_HOD_REVIEW">Under HOD Review</option>
                          <option value="ACCEPTED">Accepted</option>
                          <option value="ASSIGNED">Assigned Advisor</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="AWAITING_STUDENT">Awaiting Student</option>
                          <option value="ESCALATED">Escalated</option>
                          <option value="COMPLETED">Completed</option>
                          <option value="CLOSED">Closed</option>
                          <option value="REJECTED">Rejected</option>
                        </select>
                        {reviewTransitionForm.status === 'ASSIGNED' && (
                          <input
                            type="text"
                            placeholder="Advisor ID (e.g. usr-lecturer-kamau)"
                            value={reviewTransitionForm.assignedAdvisorId}
                            onChange={(e) =>
                              setReviewTransitionForm({
                                ...reviewTransitionForm,
                                assignedAdvisorId: e.target.value,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                          />
                        )}
                      </div>
                      <input
                        required
                        placeholder="Decision / review note (min 5 chars)..."
                        value={reviewTransitionForm.decisionNote}
                        onChange={(e) =>
                          setReviewTransitionForm({
                            ...reviewTransitionForm,
                            decisionNote: e.target.value,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg bg-[#102D50] text-white font-semibold whitespace-nowrap shrink-0"
                        >
                          Save Transition
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveReviewRefId(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {activeTaskRefId === ref.id && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          const payload: Record<string, unknown> = {
                            title: linkedTaskForm.title,
                            description: linkedTaskForm.description,
                            priority: linkedTaskForm.priority,
                            dueAt: linkedTaskForm.dueAt || undefined,
                          };
                          if (linkedTaskForm.assigneeKind === 'STUDENT') {
                            payload.assignedToRegistrationNumber = ref.studentRegNo;
                            payload.assignedToRole = 'STUDENT';
                          } else if (ref.assignedAdvisorId) {
                            payload.assignedToId = ref.assignedAdvisorId;
                            payload.assignedToName = ref.assignedAdvisorName;
                          }
                          await intvApi(`/api/interventions/referrals/${ref.id}/tasks`, {
                            method: 'POST',
                            body: JSON.stringify(payload),
                          });
                          setActiveTaskRefId(null);
                          setBanner({
                            type: 'ok',
                            text: `Created linked Task Centre follow-up for ${ref.referralRef}. Completing the task will not auto-close the referral.`,
                          });
                          await loadData();
                          await loadLinkedTasksForReferral(ref.id);
                        } catch (err) {
                          setBanner({
                            type: 'err',
                            text:
                              err instanceof Error
                                ? err.message
                                : 'Could not create follow-up task.',
                          });
                        }
                      }}
                      className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/25 p-3 space-y-2"
                    >
                      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Follow-up tasks are tracked separately in Task Centre; completing a task
                        does not automatically approve or close this referral.
                      </p>
                      <input
                        required
                        placeholder="Follow-up task title..."
                        value={linkedTaskForm.title}
                        onChange={(e) =>
                          setLinkedTaskForm({ ...linkedTaskForm, title: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <textarea
                        required
                        rows={2}
                        placeholder="Instructions for assignee..."
                        value={linkedTaskForm.description}
                        onChange={(e) =>
                          setLinkedTaskForm({ ...linkedTaskForm, description: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={linkedTaskForm.assigneeKind}
                          onChange={(e) =>
                            setLinkedTaskForm({
                              ...linkedTaskForm,
                              assigneeKind: e.target.value as 'STUDENT' | 'ADVISOR',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="STUDENT">Assign to Student ({ref.studentRegNo})</option>
                          <option value="ADVISOR">
                            Assign to Advisor ({ref.assignedAdvisorName || 'Current Staff'})
                          </option>
                        </select>
                        <select
                          value={linkedTaskForm.priority}
                          onChange={(e) =>
                            setLinkedTaskForm({
                              ...linkedTaskForm,
                              priority: e.target.value as 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="LOW">Low</option>
                          <option value="NORMAL">Normal</option>
                          <option value="HIGH">High</option>
                          <option value="CRITICAL">Critical</option>
                        </select>
                        <input
                          type="date"
                          value={linkedTaskForm.dueAt}
                          onChange={(e) =>
                            setLinkedTaskForm({ ...linkedTaskForm, dueAt: e.target.value })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
                        >
                          Create Linked Task
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTaskRefId(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {expandedHistoryRefId === ref.id && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 space-y-2 text-[11px]">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100 mb-1">
                          Review Timeline ({reviewHistory.length})
                        </p>
                        {reviewHistory.length === 0 ? (
                          <p className="text-slate-500 dark:text-slate-400">
                            No review actions recorded yet.
                          </p>
                        ) : (
                          <div className="space-y-1">
                            {reviewHistory.map((h: any) => (
                              <div
                                key={h.id}
                                className="flex flex-wrap justify-between gap-2 text-slate-600 dark:text-slate-300"
                              >
                                <span>
                                  <strong>{h.toStatus}</strong> by {h.actorName} ({h.actorRole})
                                  {h.note ? ` · ${h.note}` : ''}
                                </span>
                                <span className="font-mono tabular-nums text-slate-400">
                                  {new Date(h.createdAt).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                        <p className="font-bold text-slate-800 dark:text-slate-100 mb-1">
                          Linked Follow-Up Tasks ({linkedTasks.length || linkedCount})
                        </p>
                        {linkedTasks.length === 0 ? (
                          <p className="text-slate-500 dark:text-slate-400">
                            {linkedCount > 0
                              ? `${linkedCount} task(s) linked in Task Centre.`
                              : 'No follow-up tasks linked yet.'}
                          </p>
                        ) : (
                          <div className="space-y-1">
                            {linkedTasks.map((lt: any) => (
                              <div
                                key={lt.id}
                                className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200"
                              >
                                <span className="truncate font-medium">{lt.title}</span>
                                <span className="font-mono font-bold shrink-0">
                                  {lt.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Intervention Plans, Activities & Progress Reviews */}
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await intvApi('/api/interventions/plans', {
                  method: 'POST',
                  body: JSON.stringify({
                    referralId: planForm.referralId,
                    title: planForm.title,
                    academicGoal: planForm.academicGoal,
                    targetDate: planForm.targetDate,
                    activities: planForm.activityTitle
                      ? [
                          {
                            title: planForm.activityTitle,
                            instructions:
                              planForm.activityInstructions ||
                              'Complete assigned worksheet and upload proof.',
                            dueDate: planForm.targetDate,
                          },
                        ]
                      : [],
                  }),
                });
                setBanner({ type: 'ok', text: 'Created structured academic intervention plan.' });
                setPlanForm({
                  ...planForm,
                  title: '',
                  academicGoal: '',
                  activityTitle: '',
                  activityInstructions: '',
                });
                await loadData();
              } catch (err) {
                setBanner({
                  type: 'err',
                  text: err instanceof Error ? err.message : 'Could not create plan.',
                });
              }
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <ClipboardList size={16} /> Create Student Academic Support Plan
            </h2>
            <select
              value={planForm.referralId}
              onChange={(e) => setPlanForm({ ...planForm, referralId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {data.referrals.map((r: any) => (
                <option key={r.id} value={r.id}>
                  {r.referralRef} — {r.studentRegNo} ({r.unitCode})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                required
                placeholder="Plan Title"
                value={planForm.title}
                onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                type="date"
                value={planForm.targetDate}
                onChange={(e) => setPlanForm({ ...planForm, targetDate: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <input
              required
              placeholder="Measurable Academic Goal"
              value={planForm.academicGoal}
              onChange={(e) => setPlanForm({ ...planForm, academicGoal: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              placeholder="Initial Student Task Title (optional)"
              value={planForm.activityTitle}
              onChange={(e) => setPlanForm({ ...planForm, activityTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
            >
              Create Intervention Plan
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <CheckCircle2 size={16} /> Active Plans &amp; Progress Reviews ({data.plans.length})
            </h2>
            {data.plans.map((pl: any) => (
              <div
                key={pl.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
              >
                <div className="flex justify-between font-mono">
                  <strong className="text-slate-900 dark:text-white">{pl.studentRegNo}</strong>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {pl.status} · Due {pl.targetDate}
                  </span>
                </div>
                <strong className="block text-sm text-[#102D50] dark:text-white">{pl.title}</strong>
                <p className="text-slate-600 dark:text-slate-300">{pl.academicGoal}</p>
              </div>
            ))}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await intvApi(`/api/interventions/plans/${reviewForm.planId}/reviews`, {
                    method: 'POST',
                    body: JSON.stringify({
                      outcome: reviewForm.outcome,
                      progressNote: reviewForm.progressNote,
                    }),
                  });
                  setBanner({ type: 'ok', text: 'Recorded intervention progress review.' });
                  setReviewForm({ ...reviewForm, progressNote: '' });
                  await loadData();
                } catch (err) {
                  setBanner({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Review failed.',
                  });
                }
              }}
              className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2"
            >
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={reviewForm.planId}
                  onChange={(e) => setReviewForm({ ...reviewForm, planId: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {data.plans.map((pl: any) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.studentRegNo} — {pl.title}
                    </option>
                  ))}
                </select>
                <select
                  value={reviewForm.outcome}
                  onChange={(e) => setReviewForm({ ...reviewForm, outcome: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="ON_TRACK">On Track</option>
                  <option value="NEEDS_SUPPORT">Needs Further Support</option>
                  <option value="COMPLETED">Completed Successfully</option>
                  <option value="ESCALATED_TO_DEAN">Escalate to Academic Dean</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Progress review note..."
                  value={reviewForm.progressNote}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, progressNote: e.target.value })
                  }
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Log Review
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
