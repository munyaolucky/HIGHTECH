import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Scale, Send } from 'lucide-react';
import {
  PortalButton,
  PortalCard,
  PortalEmptyState,
  PortalPageHeader,
  PortalStatus,
  PortalToolbar,
} from '../../../../components/ui/PortalUI';
import { ExamWorkspaceProps, examWorkspaceFetch } from './examWorkspaceUtils';

interface LiveUnitOption {
  code: string;
  title: string;
}

interface SupportTicketAppeal {
  id: string;
  ticketRef: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  createdAt: string;
  messages?: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    body: string;
    createdAt: string;
  }>;
}

export default function AppealsPage({
  onNotify,
  onRefresh,
}: ExamWorkspaceProps) {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [units, setUnits] = useState<LiveUnitOption[]>([]);
  const [appeals, setAppeals] = useState<SupportTicketAppeal[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [appealSearch, setAppealSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | 'EXAMS_RESULTS' | 'FEES_INVOICING'>('ALL');
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const [appealForm, setAppealForm] = useState({
    category: 'EXAMS_RESULTS' as 'EXAMS_RESULTS' | 'FEES_INVOICING',
    unitCode: 'GENERAL',
    subject: '',
    evidenceRef: '',
    reason: '',
  });

  const loadAppeals = useCallback(async () => {
    setLoading(true);
    try {
      const [unitRes, supportRes] = await Promise.all([
        examWorkspaceFetch<{ units?: LiveUnitOption[] }>('/api/student/academic/units'),
        examWorkspaceFetch<{ tickets?: SupportTicketAppeal[] }>('/api/support/state'),
      ]);
      const loadedUnits = unitRes?.units ?? [];
      setUnits(loadedUnits);
      setAppealForm((prev) => ({
        ...prev,
        unitCode:
          prev.unitCode === 'GENERAL' && loadedUnits[0]?.code
            ? loadedUnits[0].code
            : prev.unitCode,
      }));
      const examTickets = (supportRes?.tickets ?? []).filter(
        (t) =>
          t.category === 'EXAMS_RESULTS' ||
          t.category === 'FEES_INVOICING' ||
          t.subject.toLowerCase().includes('appeal') ||
          t.subject.toLowerCase().includes('remark')
      );
      setAppeals(examTickets);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAppeals();
  }, [loadAppeals]);

  const filteredAppeals = appeals.filter((ap) => {
    const matchesCat = catFilter === 'ALL' || ap.category === catFilter;
    const matchesSearch =
      !appealSearch.trim() ||
      ap.ticketRef.toLowerCase().includes(appealSearch.toLowerCase()) ||
      ap.subject.toLowerCase().includes(appealSearch.toLowerCase()) ||
      ap.description.toLowerCase().includes(appealSearch.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleCreateAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (appealForm.reason.trim().length < 10) {
      onNotify('err', 'Provide detailed justification (at least 10 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const fullSubject = `[${appealForm.unitCode}] ${appealForm.subject.trim()}`;
      const fullDescription = [
        `Unit/Reference: ${appealForm.unitCode}`,
        appealForm.evidenceRef.trim() ? `Supporting Evidence: ${appealForm.evidenceRef.trim()}` : null,
        `Justification: ${appealForm.reason.trim()}`,
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: appealForm.category,
          subject: fullSubject,
          description: fullDescription,
        }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) {
        onNotify('err', json?.error ?? 'Could not file academic appeal.');
        return;
      }
      onNotify('ok', `Academic appeal "${appealForm.subject}" filed for Registrar review.`);
      setAppealForm({ ...appealForm, subject: '', evidenceRef: '', reason: '' });
      setShowForm(false);
      onRefresh();
      await loadAppeals();
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostReply = async (ticketId: string) => {
    if (!replyText.trim()) return;
    const res = await fetch(`/api/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: replyText.trim() }),
    });
    const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
    if (!res.ok || !json?.success) {
      onNotify('err', json?.error ?? 'Could not post follow-up note.');
      return;
    }
    onNotify('ok', 'Follow-up response added to appeal thread.');
    setReplyTargetId(null);
    setReplyText('');
    await loadAppeals();
  };

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Appeals & Remarking"
        title="Appeals & Remarking"
        description="Submit formal CAT/examination remarking requests, special exam petitions, or attendance corrections to the Registrar."
      >
        <PortalButton
          variant="secondary"
          onClick={() =>
            void loadAppeals().then(() => onNotify('ok', 'Academic appeals register synchronized.'))
          }
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Sync Appeals
        </PortalButton>
        <PortalButton onClick={() => setShowForm((v) => !v)}>
          <Scale size={14} /> {showForm ? 'Close Appeal Form' : 'Submit New Appeal'}
        </PortalButton>
      </PortalPageHeader>

      {showForm && (
        <PortalCard
          title="File Formal Academic Appeal / Remarking Request"
          description="Requests are routed directly to your Course Lecturer, HOD, and Academic Registrar."
        >
          <form onSubmit={(e) => void handleCreateAppeal(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Appeal Category
              </label>
              <select
                value={appealForm.category}
                onChange={(e) =>
                  setAppealForm({
                    ...appealForm,
                    category: e.target.value as 'EXAMS_RESULTS' | 'FEES_INVOICING',
                  })
                }
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="EXAMS_RESULTS">Examination / Remarking / Special Exam Petition</option>
                <option value="FEES_INVOICING">Late Fee / Exam Clearance Fee Waiver Review</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Course Unit / Reference
              </label>
              <select
                value={appealForm.unitCode}
                onChange={(e) => setAppealForm({ ...appealForm, unitCode: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {units.map((u) => (
                  <option key={u.code} value={u.code}>
                    {u.code} — {u.title}
                  </option>
                ))}
                <option value="GENERAL">General Institutional Matter</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Appeal Subject
              </label>
              <input
                type="text"
                required
                placeholder="Concise summary of the remarking or review request..."
                value={appealForm.subject}
                onChange={(e) => setAppealForm({ ...appealForm, subject: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Supporting Evidence Filename / Ref
              </label>
              <input
                type="text"
                placeholder="e.g. Medical_Note_2026.pdf"
                value={appealForm.evidenceRef}
                onChange={(e) => setAppealForm({ ...appealForm, evidenceRef: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Detailed Justification (Min 10 characters)
              </label>
              <textarea
                rows={3}
                required
                placeholder="Provide assessment reference, script details, or factual evidence..."
                value={appealForm.reason}
                onChange={(e) => setAppealForm({ ...appealForm, reason: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
              <PortalButton variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </PortalButton>
              <PortalButton type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Appeal to Registrar'}
              </PortalButton>
            </div>
          </form>
        </PortalCard>
      )}

      <PortalCard
        title={`My Submitted Appeals (${appeals.length})`}
        description="Track review status or post additional supporting information to the Registrar desk."
      >
        <PortalToolbar
          search={appealSearch}
          onSearch={setAppealSearch}
          placeholder="Search appeals by reference, unit, or detail..."
          onRefresh={() =>
            void loadAppeals().then(() => onNotify('ok', 'Appeals register synchronized.'))
          }
          onAdd={() => setShowForm(true)}
          addLabel="New Appeal"
        />

        <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-lg mb-5">
          {[
            { value: 'ALL' as const, label: `All (${appeals.length})` },
            { value: 'EXAMS_RESULTS' as const, label: 'Exams & Remarking' },
            { value: 'FEES_INVOICING' as const, label: 'Fee Review' },
          ].map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCatFilter(cat.value)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                catFilter === cat.value
                  ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white font-semibold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {filteredAppeals.length === 0 ? (
          <PortalEmptyState
            title="No appeals filed yet"
            description="You can submit a formal grade remarking, special exam, or fee clearance review request anytime."
            actionLabel="File an Appeal"
            onAction={() => setShowForm(true)}
          />
        ) : (
          <div className="divide-y divide-slate-200/75 dark:divide-slate-800 text-xs">
            {filteredAppeals.map((ap) => (
              <div key={ap.id} className="py-4 last:pb-0 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                      {ap.ticketRef} · {ap.category.replace(/_/g, ' ')} ·{' '}
                      {new Date(ap.createdAt).toLocaleDateString()}
                    </span>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {ap.subject}
                    </h4>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <PortalStatus status={ap.status} />
                    {ap.status !== 'CLOSED' && (
                      <button
                        type="button"
                        onClick={() =>
                          setReplyTargetId(replyTargetId === ap.id ? null : ap.id)
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap transition-colors"
                      >
                        Add Update
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {ap.description}
                </p>

                {ap.messages && ap.messages.length > 0 && (
                  <div className="pt-2 space-y-1.5 border-t border-slate-200/60 dark:border-slate-800">
                    {ap.messages.map((m) => (
                      <div key={m.id} className="text-[11px] text-slate-600 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-white">{m.authorName}:</strong>{' '}
                        {m.body}
                      </div>
                    ))}
                  </div>
                )}

                {replyTargetId === ap.id && (
                  <div className="flex gap-2 pt-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Add follow-up note or reference number..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => void handlePostReply(ap.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#1769AA] text-white font-semibold inline-flex items-center gap-1"
                    >
                      <Send size={12} /> Send
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </PortalCard>
    </div>
  );
}
