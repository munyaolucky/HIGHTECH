import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldAlert, Users } from 'lucide-react';

interface SponsorAuth {
  id: string;
  studentRegNo: string;
  sponsorName: string;
  sponsorType: string;
  relationship: string;
  coveragePercent: number;
  canViewInvoices: boolean;
  canMakePayments: boolean;
  canReceiveReceipts: boolean;
  canViewAcademicInformation: boolean;
  active: boolean;
}

export function SponsorAndClearancePanel() {
  const [authorizations, setAuthorizations] = useState<SponsorAuth[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [studentRegNo, setStudentRegNo] = useState('');
  const [sponsorName, setSponsorName] = useState('');
  const [relationship, setRelationship] = useState('Parent');
  const [sponsorType, setSponsorType] = useState<'PARENT' | 'GUARDIAN' | 'HELB' | 'GOVERNMENT' | 'CORPORATE' | 'NGO'>('PARENT');
  const [coveragePercent, setCoveragePercent] = useState('50');
  const [verified, setVerified] = useState(true);
  const [canViewInvoices, setCanViewInvoices] = useState(true);
  const [canViewAcademicInformation, setCanViewAcademicInformation] = useState(false);

  const [clearanceRegNo, setClearanceRegNo] = useState('');
  const [clearanceCategory, setClearanceCategory] = useState<'EXAMINATION' | 'REGISTRATION' | 'GRADUATION' | 'LIBRARY'>('EXAMINATION');
  const [evaluation, setEvaluation] = useState<{
    eligible: boolean;
    recommendedStatus: string;
    blockers: string[];
    note: string;
  } | null>(null);
  const [clearanceNote, setClearanceNote] = useState('');

  const loadSponsors = async () => {
    const res = await fetch('/api/finance-management/sponsors', { credentials: 'include' });
    const json = await res.json();
    if (res.ok && json.success) {
      setAuthorizations(json.data?.authorizations ?? []);
    }
  };

  useEffect(() => {
    void loadSponsors();
  }, []);

  const addSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch('/api/finance-management/sponsors/authorizations', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentRegNo,
        sponsorName,
        sponsorType,
        relationship,
        coveragePercent: Number(coveragePercent),
        verified,
        canViewInvoices,
        canMakePayments: true,
        canReceiveReceipts: true,
        canViewAcademicInformation,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || 'Could not authorize sponsor.' });
      return;
    }
    setFeedback({ type: 'ok', text: `Authorized ${json.data.authorization.sponsorName} (${json.data.authorization.coveragePercent}%).` });
    setSponsorName('');
    await loadSponsors();
  };

  const evaluateClearance = async () => {
    if (!clearanceRegNo.trim()) return;
    setFeedback(null);
    const res = await fetch(
      `/api/finance-management/clearance/evaluate/${encodeURIComponent(clearanceRegNo.trim())}?category=${clearanceCategory}`,
      { credentials: 'include' }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || 'Could not evaluate financial clearance.' });
      setEvaluation(null);
      return;
    }
    setEvaluation(json.data.evaluation);
  };

  const submitClearanceDecision = async (decision: 'CLEARED' | 'PROVISIONAL' | 'HOLD') => {
    if (!clearanceRegNo.trim()) return;
    setFeedback(null);
    const res = await fetch(
      `/api/finance-management/clearance/${encodeURIComponent(clearanceRegNo.trim())}/review`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: clearanceCategory, decision, note: clearanceNote }),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback({ type: 'err', text: json.error || 'Failed to update clearance decision.' });
      return;
    }
    setFeedback({ type: 'ok', text: `Financial clearance updated to ${json.data.status}.` });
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
          <Users size={18} className="text-blue-700" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-900">
            Student Sponsorship &amp; Parent Authorizations
          </h3>
        </div>
        <p className="text-xs text-slate-600">
          Combined active sponsorship cannot exceed 100%. Paying fees never automatically grants academic record access.
        </p>

        <form onSubmit={addSponsor} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <input value={studentRegNo} onChange={(e) => setStudentRegNo(e.target.value)} placeholder="Student Reg No" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input value={sponsorName} onChange={(e) => setSponsorName(e.target.value)} placeholder="Sponsor / Parent Name" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <select value={sponsorType} onChange={(e) => setSponsorType(e.target.value as typeof sponsorType)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
            <option value="PARENT">Parent</option>
            <option value="GUARDIAN">Guardian</option>
            <option value="HELB">HELB</option>
            <option value="GOVERNMENT">Government</option>
            <option value="CORPORATE">Corporate</option>
            <option value="NGO">NGO</option>
          </select>
          <input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="Relationship" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <input type="number" min="0.01" max="100" step="0.01" value={coveragePercent} onChange={(e) => setCoveragePercent(e.target.value)} placeholder="Coverage %" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" required />
          <label className="flex items-center gap-2 text-xs text-slate-700 px-2">
            <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />
            Verified Identity
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 px-2">
            <input type="checkbox" checked={canViewInvoices} onChange={(e) => setCanViewInvoices(e.target.checked)} />
            View Invoices
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 px-2">
            <input type="checkbox" checked={canViewAcademicInformation} onChange={(e) => setCanViewAcademicInformation(e.target.checked)} />
            Explicit Academic Access
          </label>
          <button type="submit" className="sm:col-span-2 lg:col-span-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">
            Save Sponsor Authorization
          </button>
        </form>

        <div className="space-y-2">
          {authorizations.length === 0 ? (
            <p className="text-xs text-slate-500">No active sponsor authorizations recorded.</p>
          ) : (
            authorizations.map((a) => (
              <div key={a.id} className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-900">
                    {a.sponsorName} ({a.relationship}) — {a.studentRegNo}
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    Coverage: {a.coveragePercent}% • Invoices: {a.canViewInvoices ? 'Yes' : 'No'} • Academic Records: <span className={a.canViewAcademicInformation ? 'font-bold text-amber-700' : 'text-slate-700'}>{a.canViewAcademicInformation ? 'Explicitly Granted' : 'Restricted'}</span>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-slate-700">{a.active ? 'ACTIVE' : 'REVOKED'}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert size={18} className="text-amber-700" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-900">Independent Financial Clearance Review</h3>
        </div>
        <p className="text-xs text-slate-600">
          Evaluates financial eligibility separately from academic/graduation clearance. Learning materials are never blocked.
        </p>
        <div className="flex flex-wrap gap-2">
          <input value={clearanceRegNo} onChange={(e) => setClearanceRegNo(e.target.value)} placeholder="Student Reg No" className="px-3 py-2 rounded-lg border border-slate-300 text-xs flex-1 min-w-[200px]" />
          <select value={clearanceCategory} onChange={(e) => setClearanceCategory(e.target.value as typeof clearanceCategory)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
            <option value="EXAMINATION">Examination</option>
            <option value="REGISTRATION">Registration</option>
            <option value="GRADUATION">Graduation</option>
            <option value="LIBRARY">Library</option>
          </select>
          <button type="button" onClick={() => void evaluateClearance()} className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-bold">
            Evaluate Eligibility
          </button>
        </div>

        {evaluation && (
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3 text-xs">
            <div className="font-bold text-slate-900">
              Recommended Status: {evaluation.recommendedStatus} ({evaluation.eligible ? 'Eligible' : 'Hold/Review'})
            </div>
            <p className="text-slate-600">{evaluation.note}</p>
            <input value={clearanceNote} onChange={(e) => setClearanceNote(e.target.value)} placeholder="Decision remarks (required for HOLD)" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white" />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void submitClearanceDecision('CLEARED')} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold">Mark Cleared</button>
              <button type="button" onClick={() => void submitClearanceDecision('PROVISIONAL')} className="px-3 py-1.5 rounded-lg bg-blue-700 text-white font-bold">Mark Provisional</button>
              <button type="button" onClick={() => void submitClearanceDecision('HOLD')} className="px-3 py-1.5 rounded-lg bg-amber-700 text-white font-bold">Place Hold</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
