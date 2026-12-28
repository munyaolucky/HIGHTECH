import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, ShieldCheck } from 'lucide-react';

interface FeeStructureWorkflow {
  id: string;
  code: string;
  programmeCode: string;
  programmeName: string;
  academicYear: string;
  termLabel: string;
  totalAmount: number;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'ACTIVE' | 'ARCHIVED';
  createdByName: string;
  approvedByName?: string;
  items: { code: string; label: string; amount: number }[];
}

interface BursaryAward {
  id: string;
  referenceNumber: string;
  studentRegNo: string;
  studentName: string;
  type: string;
  sponsorName: string;
  awardedAmount: number;
  appliedAmount: number;
  remainingAwardAmount: number;
  status: string;
  createdByName: string;
}

export function FeeStructureApprovalPanel() {
  const [workflows, setWorkflows] = useState<FeeStructureWorkflow[]>([]);
  const [bursaries, setBursaries] = useState<BursaryAward[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [code, setCode] = useState('');
  const [programmeCode, setProgrammeCode] = useState('');
  const [programmeName, setProgrammeName] = useState('');
  const [academicYear, setAcademicYear] = useState('2027');
  const [termLabel, setTermLabel] = useState('Term 1');
  const [itemCode, setItemCode] = useState('TUITION');
  const [itemLabel, setItemLabel] = useState('Tuition Fee');
  const [itemAmount, setItemAmount] = useState('');

  const [bursaryRef, setBursaryRef] = useState('');
  const [bursaryRegNo, setBursaryRegNo] = useState('');
  const [bursarySponsor, setBursarySponsor] = useState('');
  const [bursaryAmount, setBursaryAmount] = useState('');
  const [bursaryReason, setBursaryReason] = useState('');

  const loadAll = async () => {
    try {
      const [fsRes, bRes] = await Promise.all([
        fetch('/api/finance-management/fee-structures', { credentials: 'include' }),
        fetch('/api/finance-management/bursaries', { credentials: 'include' }),
      ]);
      const fsJson = await fsRes.json();
      const bJson = await bRes.json();
      if (fsRes.ok && fsJson.success) setWorkflows(fsJson.data?.workflows ?? []);
      if (bRes.ok && bJson.success) setBursaries(bJson.data?.awards ?? []);
    } catch {
      setFeedback({ type: 'err', text: 'Unable to load fee structures and bursary records.' });
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const createDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch('/api/finance-management/fee-structures', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        programmeCode,
        programmeName,
        academicYear,
        termLabel,
        items: [{ code: itemCode, label: itemLabel, amount: Number(itemAmount) }],
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || 'Could not create fee structure draft.' });
      return;
    }
    setFeedback({ type: 'ok', text: `Draft ${json.data.feeStructure.code} created.` });
    setCode('');
    setItemAmount('');
    await loadAll();
  };

  const transitionFeeStructure = async (id: string, action: 'SUBMIT' | 'APPROVE' | 'ACTIVATE') => {
    setFeedback(null);
    const res = await fetch(`/api/finance-management/fee-structures/${id}/transition`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || `Action ${action} failed.` });
      return;
    }
    setFeedback({ type: 'ok', text: `Fee structure moved to ${json.data.feeStructure.status}.` });
    await loadAll();
  };

  const createBursary = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch('/api/finance-management/bursaries', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referenceNumber: bursaryRef,
        studentRegNo: bursaryRegNo,
        type: 'BURSARY',
        sponsorName: bursarySponsor,
        awardedAmount: Number(bursaryAmount),
        reason: bursaryReason,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || 'Could not create bursary award.' });
      return;
    }
    setFeedback({ type: 'ok', text: `Bursary ${json.data.award.referenceNumber} queued for approval.` });
    setBursaryRef('');
    setBursaryAmount('');
    setBursaryReason('');
    await loadAll();
  };

  const decideBursary = async (id: string, action: 'APPROVE' | 'APPLY') => {
    setFeedback(null);
    const endpoint =
      action === 'APPROVE'
        ? `/api/finance-management/bursaries/${id}/decide`
        : `/api/finance-management/bursaries/${id}/apply`;
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(action === 'APPROVE' ? { decision: 'APPROVE' } : {}),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || 'Bursary action failed.' });
      return;
    }
    setFeedback({
      type: 'ok',
      text:
        action === 'APPROVE'
          ? 'Bursary award approved.'
          : `Applied KES ${Number(json.data.appliedCredit).toLocaleString()} (remaining award: KES ${Number(json.data.remainingAwardAmount).toLocaleString()}).`,
    });
    await loadAll();
  };

  return (
    <section className="space-y-6">
      {feedback && (
        <div
          className={`rounded-xl p-3.5 text-xs flex items-start gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-blue-700" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-900">
            Fee Structure Approval Workflow
          </h3>
        </div>
        <p className="text-xs text-slate-600">
          Drafts require independent approval before activation (creator cannot approve their own fee structure).
        </p>

        <form onSubmit={createDraft} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (e.g. DIT-2027-T1)" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={programmeCode} onChange={(e) => setProgrammeCode(e.target.value)} placeholder="Programme Code (e.g. DIT)" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={programmeName} onChange={(e) => setProgrammeName(e.target.value)} placeholder="Programme Name" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} placeholder="Academic Year" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={termLabel} onChange={(e) => setTermLabel(e.target.value)} placeholder="Term Label" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={itemCode} onChange={(e) => setItemCode(e.target.value)} placeholder="Line Code" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={itemLabel} onChange={(e) => setItemLabel(e.target.value)} placeholder="Line Label" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input type="number" min="1" value={itemAmount} onChange={(e) => setItemAmount(e.target.value)} placeholder="Amount (KES)" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <button type="submit" className="sm:col-span-2 lg:col-span-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">
            <Plus size={14} aria-hidden="true" /> Create Draft Fee Structure
          </button>
        </form>

        <div className="space-y-2">
          {workflows.length === 0 ? (
            <p className="text-xs text-slate-500">No fee structure workflow drafts yet.</p>
          ) : (
            workflows.map((wf) => (
              <div key={wf.id} className="border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="text-xs">
                  <div className="font-bold text-slate-900">
                    {wf.code} — {wf.programmeName} ({wf.termLabel} {wf.academicYear})
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    KES {wf.totalAmount.toLocaleString()} • Status: <span className="font-semibold text-blue-800">{wf.status}</span> • Drafted by {wf.createdByName}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {wf.status === 'DRAFT' && (
                    <button type="button" onClick={() => void transitionFeeStructure(wf.id, 'SUBMIT')} className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-bold">
                      Submit for Approval
                    </button>
                  )}
                  {wf.status === 'PENDING_APPROVAL' && (
                    <button type="button" onClick={() => void transitionFeeStructure(wf.id, 'APPROVE')} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold">
                      Approve
                    </button>
                  )}
                  {wf.status === 'APPROVED' && (
                    <button type="button" onClick={() => void transitionFeeStructure(wf.id, 'ACTIVATE')} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold">
                      Activate
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Bursaries &amp; Scholarship Credits</h3>
        <form onSubmit={createBursary} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <input value={bursaryRef} onChange={(e) => setBursaryRef(e.target.value)} placeholder="Award Ref" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={bursaryRegNo} onChange={(e) => setBursaryRegNo(e.target.value)} placeholder="Student Reg No" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={bursarySponsor} onChange={(e) => setBursarySponsor(e.target.value)} placeholder="Sponsor / Fund" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input type="number" min="1" value={bursaryAmount} onChange={(e) => setBursaryAmount(e.target.value)} placeholder="Amount (KES)" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={bursaryReason} onChange={(e) => setBursaryReason(e.target.value)} placeholder="Reason" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <button type="submit" className="sm:col-span-2 lg:col-span-5 px-4 py-2 rounded-lg bg-blue-800 text-white text-xs font-bold">
            Record Bursary Award (Pending Approval)
          </button>
        </form>
        <div className="space-y-2">
          {bursaries.length === 0 ? (
            <p className="text-xs text-slate-500">No bursary or scholarship awards recorded yet.</p>
          ) : (
            bursaries.map((b) => (
              <div key={b.id} className="border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900">
                    {b.referenceNumber} — {b.studentRegNo} ({b.sponsorName})
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    Awarded: KES {b.awardedAmount.toLocaleString()} • Applied: KES {b.appliedAmount.toLocaleString()} • Remaining: KES {b.remainingAwardAmount.toLocaleString()} • Status: <span className="font-semibold text-blue-800">{b.status}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {b.status === 'PENDING_APPROVAL' && (
                    <button type="button" onClick={() => void decideBursary(b.id, 'APPROVE')} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold">
                      Approve
                    </button>
                  )}
                  {(b.status === 'APPROVED' || b.status === 'PARTIALLY_APPLIED') && b.remainingAwardAmount > 0 && (
                    <button type="button" onClick={() => void decideBursary(b.id, 'APPLY')} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold">
                      Apply to Balance
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
