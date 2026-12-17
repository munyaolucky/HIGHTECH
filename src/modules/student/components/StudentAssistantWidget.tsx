import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { StudentPortalSection } from '../../../types/studentPortal';
import { getMyRegisteredUnits } from '../services/studentAcademicApi';

interface AssistantMessage {
  id: string;
  sender: 'assistant' | 'student';
  text: string;
  actionLabel?: string;
  actionPage?: StudentPortalSection;
}

interface StudentAssistantWidgetProps {
  onNavigate: (page: StudentPortalSection) => void;
}

interface LiveAssistantContext {
  loaded: boolean;
  regNo: string;
  totalFees: number;
  outstandingBalance: number;
  progressPercent: number;
  examCleared: boolean;
  attendanceRatePct: number;
  registeredUnitsCount: number;
  pendingAssessmentsCount: number;
  nextAssessmentTitle: string | null;
  nextAssessmentEndsAt: string | null;
}

export default function StudentAssistantWidget({ onNavigate }: StudentAssistantWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [liveCtx, setLiveCtx] = useState<LiveAssistantContext>({
    loaded: false,
    regNo: '',
    totalFees: 0,
    outstandingBalance: 0,
    progressPercent: 0,
    examCleared: false,
    attendanceRatePct: 0,
    registeredUnitsCount: 0,
    pendingAssessmentsCount: 0,
    nextAssessmentTitle: null,
    nextAssessmentEndsAt: null,
  });
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'init-1',
      sender: 'assistant',
      text: 'Hello! I can check your live fee balance, exam clearance, class attendance, or guide you to any HIGHTECH Student Portal workflow.',
    },
  ]);

  useEffect(() => {
    if (!open || typeof fetch !== 'function') return;
    let cancelled = false;

    async function loadLiveContext() {
      const [feeRes, progressRes, assessmentsRes, unitsData] = await Promise.all([
        fetch('/api/student/fees/overview', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/student/academic/progress', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/student/academic/assessments', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        getMyRegisteredUnits().catch(() => null),
      ]);

      if (cancelled) return;

      const feeData = feeRes?.data ?? {};
      const progData = progressRes?.data ?? {};
      const assessmentsList = Array.isArray(assessmentsRes?.data?.assessments)
        ? (assessmentsRes.data.assessments as {
            title?: string;
            endsAt?: string | null;
            status?: string;
          }[])
        : [];
      const pendingList = assessmentsList.filter(
        (a) => a.status && a.status !== 'COMPLETED' && a.status !== 'SUBMITTED' && a.status !== 'GRADED'
      );

      const approvedUnitsCount = (unitsData?.registrations ?? [])
        .filter((r) => r.approvalStatus === 'APPROVED')
        .reduce((sum, r) => sum + r.units.length, 0);

      setLiveCtx({
        loaded: true,
        regNo: String(feeData.account?.studentRegNo ?? unitsData?.student?.registrationNumber ?? ''),
        totalFees: Number(feeData.totalFees ?? 0),
        outstandingBalance: Number(feeData.outstandingBalance ?? 0),
        progressPercent: Number(feeData.progressPercent ?? 0),
        examCleared:
          String(feeData.clearanceStatus?.exam ?? '').toUpperCase() === 'CLEARED' ||
          Number(feeData.outstandingBalance ?? 0) === 0,
        attendanceRatePct: Number(progData.attendanceRatePct ?? 0),
        registeredUnitsCount: Number(progData.registeredUnitsCount ?? approvedUnitsCount),
        pendingAssessmentsCount: pendingList.length,
        nextAssessmentTitle: pendingList[0]?.title ?? null,
        nextAssessmentEndsAt: pendingList[0]?.endsAt ?? null,
      });
    }

    void loadLiveContext();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const resolveIntentAction = (
    query: string
  ): {
    summary: string;
    actionLabel: string;
    actionPage: StudentPortalSection;
  } => {
    const q = query.toLowerCase();

    if (q.includes('fee') || q.includes('mpesa') || q.includes('balance') || q.includes('pay')) {
      const summary = liveCtx.loaded
        ? `Your live fee balance is KES ${liveCtx.outstandingBalance.toLocaleString()} (${liveCtx.progressPercent}% paid of KES ${liveCtx.totalFees.toLocaleString()}).${
            liveCtx.regNo ? ` Account reference: ${liveCtx.regNo}.` : ''
          }`
        : 'Open Fees & Payments to check your real-time balance and initiate an M-Pesa STK payment.';
      return {
        summary,
        actionLabel: 'Open Fees & M-Pesa',
        actionPage: 'fees-pay',
      };
    }

    if (q.includes('exam') || q.includes('card') || q.includes('permit') || q.includes('eligib')) {
      const summary = liveCtx.loaded
        ? `Attendance standing is ${liveCtx.attendanceRatePct}% (minimum 75% required). ${
            liveCtx.examCleared && liveCtx.attendanceRatePct >= 75
              ? 'Your fees and attendance meet Exam Clearance requirements.'
              : `Outstanding fee balance: KES ${liveCtx.outstandingBalance.toLocaleString()}.`
          }`
        : 'Open Examinations & Clearance to inspect your live attendance and fee clearance standing.';
      return {
        summary,
        actionLabel: 'Check Examinations & Card',
        actionPage: 'exams-clearance',
      };
    }

    if (q.includes('assignment') || q.includes('deadline') || q.includes('task')) {
      const summary = liveCtx.loaded
        ? liveCtx.pendingAssessmentsCount > 0
          ? `You have ${liveCtx.pendingAssessmentsCount} active assessment/coursework item(s)${
              liveCtx.nextAssessmentTitle ? `, starting with "${liveCtx.nextAssessmentTitle}"` : ''
            }${
              liveCtx.nextAssessmentEndsAt
                ? ` (due ${new Date(liveCtx.nextAssessmentEndsAt).toLocaleDateString()})`
                : ''
            }.`
          : 'All current semester coursework and assessments are completed or submitted.'
        : 'Check Assignments & Assessments for live submission deadlines.';
      return {
        summary,
        actionLabel: 'Open Assignments',
        actionPage: 'exams-assignments',
      };
    }

    if (q.includes('appeal') || q.includes('remark') || q.includes('correction')) {
      return {
        summary:
          'You can file a formal Grade Remarking, Attendance Correction, or Exam Waiver Appeal directly from Appeals & Remarking.',
        actionLabel: 'Open Academic Appeals',
        actionPage: 'exams-appeals',
      };
    }

    if (q.includes('unit') || q.includes('register') || q.includes('defer') || q.includes('leave')) {
      const summary = liveCtx.loaded
        ? `You currently have ${liveCtx.registeredUnitsCount} registered academic unit(s). You can review registrations or submit lifecycle change requests in Course Registration.`
        : 'Manage your semester units and Registrar requests in Course Registration.';
      return {
        summary,
        actionLabel: 'Open Academic Registration',
        actionPage: 'course-registration',
      };
    }

    return {
      summary: `For "${query}", your Student Support Centre lets you open an official helpdesk ticket or browse institutional policies.`,
      actionLabel: 'Go to Support Centre',
      actionPage: 'support',
    };
  };

  const handleSend = async (rawText: string) => {
    const query = rawText.trim();
    if (!query || sending) return;

    const userMsg: AssistantMessage = {
      id: `stu-${Date.now()}`,
      sender: 'student',
      text: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    const intent = resolveIntentAction(query);
    let replyText = intent.summary;

    try {
      const res = await fetch('/api/support/assistant/message', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data?.messages)) {
        const lastAssistant = [...json.data.messages]
          .reverse()
          .find((m: { role?: string; content?: string }) => m.role === 'ASSISTANT');
        if (lastAssistant?.content && intent.actionPage === 'support') {
          replyText = String(lastAssistant.content);
        } else if (lastAssistant?.content && liveCtx.loaded) {
          replyText = `${intent.summary}\n\nPolicy Note: ${String(lastAssistant.content).slice(0, 220)}`;
        }
      }
    } catch {
      // Keep live grounded summary when support assistant endpoint is unavailable
    } finally {
      setSending(false);
    }

    const reply: AssistantMessage = {
      id: `ast-${Date.now()}`,
      sender: 'assistant',
      text: replyText,
      actionLabel: intent.actionLabel,
      actionPage: intent.actionPage,
    };
    setMessages((prev) => [...prev, reply]);
  };

  const quickPrompts = [
    'Check my fee balance',
    'Am I eligible for exams?',
    'Next assignment deadline',
    'Submit an academic appeal',
  ];

  return (
    <div className="fixed bottom-16 lg:bottom-6 right-5 z-40 no-print">
      {open ? (
        <div className="w-[330px] sm:w-[370px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[490px]">
          {/* Header */}
          <div className="bg-[#102D50] text-white px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#E8B44A] text-[#102D50] flex items-center justify-center shrink-0">
                <Bot size={18} />
              </div>
              <div>
                <strong className="text-xs font-bold block">Student Portal Assistant</strong>
                <span className="text-[10px] text-blue-200 block">Grounded Live Academic Guide</span>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close Student Assistant"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg text-blue-100 hover:bg-white/10"
            >
              <X size={16} />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 p-3.5 space-y-3 overflow-y-auto scrollview-y bg-[#F4F7FB] dark:bg-slate-950/60">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'student' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    msg.sender === 'student'
                      ? 'bg-[#1769AA] text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.actionPage && msg.actionLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(msg.actionPage!);
                        setOpen(false);
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                    >
                      <span>{msg.actionLabel}</span>
                      <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex gap-1.5 overflow-x-auto scrollview-clean">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={sending}
                onClick={() => void handleSend(p)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[#eef4fd] dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend(input);
            }}
            className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about fees, exams, units..."
              className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Send query"
              className="p-2 rounded-xl bg-[#1769AA] hover:bg-[#12568E] text-white shrink-0 disabled:opacity-60"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-12 px-4 rounded-2xl bg-[#102D50] hover:bg-[#1769AA] text-white shadow-xl border border-white/15 flex items-center gap-2 text-xs font-bold transition-all hover:-translate-y-0.5"
        >
          <Sparkles size={16} className="text-[#E8B44A]" />
          <span className="hidden sm:inline">Student Assistant</span>
          <CheckCircle2 size={14} className="text-emerald-400 sm:hidden" />
        </button>
      )}
    </div>
  );
}
