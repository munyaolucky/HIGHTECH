import React, { useState } from 'react';
import { UserPlus, CheckCircle2, AlertCircle } from 'lucide-react';
import { portalApiJson } from '../../lib/portalApi';

interface LinkStudentFormProps {
  onSubmitted?: () => void;
}

export default function LinkStudentForm({ onSubmitted }: LinkStudentFormProps) {
  const [studentRegistrationNumber, setStudentRegistrationNumber] = useState('');
  const [relationship, setRelationship] = useState<'PARENT' | 'MOTHER' | 'FATHER' | 'GUARDIAN' | 'SPONSOR'>('PARENT');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!studentRegistrationNumber.trim()) {
      setError('Enter the student official registration number.');
      return;
    }

    setSubmitting(true);
    const res = await portalApiJson<{ message?: string }>('/api/parent-portal/link-requests', {
      method: 'POST',
      body: {
        studentRegistrationNumber: studentRegistrationNumber.trim(),
        relationship,
        notes: notes.trim() || undefined,
      },
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Could not submit link request.');
      return;
    }

    setSuccess(
      res.data?.message ||
        'Your link request has been received and queued for Academic Registry verification.'
    );
    setStudentRegistrationNumber('');
    setNotes('');
    onSubmitted?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#153B70] flex items-center justify-center shrink-0">
          <UserPlus size={20} />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900">Request Student Link</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            All parent, guardian, and sponsor links require Academic Registry approval before any
            student records become visible. Sponsors receive finance-only access by default.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-xs font-medium">
          <AlertCircle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 text-xs font-medium">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Student Registration Number
          </label>
          <input
            type="text"
            value={studentRegistrationNumber}
            onChange={(e) => setStudentRegistrationNumber(e.target.value)}
            placeholder="e.g. HIC/2026/ICT/00001"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#153B70]"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Relationship</label>
          <select
            value={relationship}
            onChange={(e) => setRelationship(e.target.value as typeof relationship)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#153B70]"
          >
            <option value="PARENT">Parent</option>
            <option value="MOTHER">Mother</option>
            <option value="FATHER">Father</option>
            <option value="GUARDIAN">Legal Guardian</option>
            <option value="SPONSOR">Sponsor (Finance Access Only)</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          Verification Notes (optional)
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Add any helpful verification details for the admissions/registry team."
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#153B70]"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-xl bg-[#153B70] hover:bg-[#0d274d] text-white text-xs font-bold transition disabled:opacity-60"
        >
          {submitting ? 'Submitting...' : 'Submit Link Request'}
        </button>
      </div>
    </form>
  );
}
