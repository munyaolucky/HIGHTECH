import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Lock,
  Save,
  Send,
} from 'lucide-react';
import StudentAdmissionDocuments from '../student/components/StudentAdmissionDocuments';

interface OnboardingProfileData {
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  registrationNumber: string | null;
  phoneNumber: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  nationalIdOrPassport: string;
  county: string;
  town: string;
  postalAddress: string;
  residentialAddress: string;
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactPhone: string;
  submissionStatus: string;
  correctionReason: string | null;
}

interface OnboardingSummary {
  completion: {
    percentage: number;
    completedFields: number;
    totalFields: number;
    missingFields: string[];
    isReadyToSubmit: boolean;
  };
  documents: {
    uploadedCount: number;
    requiredTotal: number;
    requiredVerified: number;
    hasCorrectionsRequested: boolean;
    hasMissingRequired: boolean;
  };
  registrationStatus: string | null;
  isEditable: boolean;
}

const EMPTY_PROFILE: OnboardingProfileData = {
  firstName: '',
  middleName: '',
  lastName: '',
  email: '',
  registrationNumber: null,
  phoneNumber: '',
  dateOfBirth: '',
  gender: '',
  nationality: 'Kenyan',
  nationalIdOrPassport: '',
  county: '',
  town: '',
  postalAddress: '',
  residentialAddress: '',
  emergencyContactName: '',
  emergencyContactRelationship: '',
  emergencyContactPhone: '',
  submissionStatus: 'DRAFT',
  correctionReason: null,
};

export default function StudentProfileCompletion() {
  const [profile, setProfile] = useState<OnboardingProfileData>(EMPTY_PROFILE);
  const [summary, setSummary] = useState<OnboardingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/student-onboarding/me', { credentials: 'include' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to load your onboarding profile.');
      }
      setProfile({ ...EMPTY_PROFILE, ...(json.data?.profile ?? {}) });
      setSummary(json.data?.summary ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load onboarding details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isEditable = summary?.isEditable ?? true;
  const pct = summary?.completion?.percentage ?? 0;

  const updateField = (key: keyof OnboardingProfileData, value: string) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setNotice(null);
    setError(null);
    setFieldErrors({});
    try {
      const res = await fetch('/api/student-onboarding/me/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        if (json?.errors) setFieldErrors(json.errors);
        setError(json?.error || 'Could not save profile draft.');
        return;
      }
      setNotice('Onboarding profile draft saved.');
      await loadData();
    } catch {
      setError('Network error while saving draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setNotice(null);
    setError(null);
    setFieldErrors({});
    try {
      // Save latest edits first
      const saveRes = await fetch('/api/student-onboarding/me/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const saveJson = await saveRes.json().catch(() => null);
      if (!saveRes.ok || !saveJson?.success) {
        if (saveJson?.errors) setFieldErrors(saveJson.errors);
        setError(saveJson?.error || 'Please fix highlighted fields before submitting.');
        return;
      }

      const res = await fetch('/api/student-onboarding/me/submit', {
        method: 'POST',
        credentials: 'include',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        if (json?.errors) setFieldErrors(json.errors);
        setError(json?.error || 'Unable to submit onboarding profile yet.');
        return;
      }
      setNotice('Onboarding profile submitted for Admissions verification.');
      await loadData();
    } catch {
      setError('Network error while submitting profile.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
        <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#123b68]" />
        Loading onboarding profile...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[#102D50]">
              <ClipboardCheck size={18} className="text-[#123b68]" />
              <h3 className="text-base font-bold">Student Onboarding Profile</h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Complete your personal, address, and emergency contact details before Admissions verification.
            </p>
          </div>
          <span
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
              profile.submissionStatus === 'ENROLLED' || profile.submissionStatus === 'VERIFIED'
                ? 'bg-emerald-100 text-emerald-800'
                : profile.submissionStatus === 'CORRECTION_REQUESTED'
                ? 'bg-red-100 text-[#B83232]'
                : profile.submissionStatus === 'SUBMITTED'
                ? 'bg-blue-100 text-blue-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {profile.submissionStatus.replaceAll('_', ' ')}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Profile Completeness</span>
            <span className="font-mono text-[#123b68] tabular-nums">{pct}%</span>
          </div>
          <progress
            value={pct}
            max={100}
            className="h-2.5 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-[#123b68] [&::-moz-progress-bar]:bg-[#123b68]"
          />
        </div>

        {!isEditable && (
          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-[#102D50]">
            <Lock size={15} className="shrink-0 mt-0.5" />
            <span>
              Your profile is locked after submission while Admissions reviews your record. You will be notified if any correction is needed.
            </span>
          </div>
        )}

        {profile.correctionReason && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-[#B83232]"
          >
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>
              <strong>Correction Requested:</strong> {profile.correctionReason}
            </span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
          >
            <CheckCircle2 size={15} /> {notice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#B83232]"
          >
            <AlertCircle size={15} /> {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Registration Number</label>
            <input
              type="text"
              readOnly
              value={profile.registrationNumber ?? 'Pending allocation'}
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 font-mono font-semibold text-slate-700"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-semibold text-slate-700">Account Email (Read-only)</label>
            <input
              type="email"
              readOnly
              value={profile.email}
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-slate-700"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">First Name *</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.firstName}
              onChange={(e) => updateField('firstName', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
            {fieldErrors.firstName && <p className="mt-1 text-[11px] text-[#B83232]">{fieldErrors.firstName}</p>}
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Middle Name</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.middleName ?? ''}
              onChange={(e) => updateField('middleName', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Last Name *</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.lastName}
              onChange={(e) => updateField('lastName', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
            {fieldErrors.lastName && <p className="mt-1 text-[11px] text-[#B83232]">{fieldErrors.lastName}</p>}
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">Phone Number (KE) *</label>
            <input
              type="tel"
              disabled={!isEditable}
              placeholder="0712345678"
              value={profile.phoneNumber}
              onChange={(e) => updateField('phoneNumber', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
            {fieldErrors.phoneNumber && <p className="mt-1 text-[11px] text-[#B83232]">{fieldErrors.phoneNumber}</p>}
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Date of Birth *</label>
            <input
              type="date"
              disabled={!isEditable}
              value={profile.dateOfBirth}
              onChange={(e) => updateField('dateOfBirth', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
            {fieldErrors.dateOfBirth && <p className="mt-1 text-[11px] text-[#B83232]">{fieldErrors.dateOfBirth}</p>}
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Gender *</label>
            <select
              disabled={!isEditable}
              value={profile.gender}
              onChange={(e) => updateField('gender', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            >
              <option value="">Select gender</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </select>
            {fieldErrors.gender && <p className="mt-1 text-[11px] text-[#B83232]">{fieldErrors.gender}</p>}
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">Nationality *</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.nationality}
              onChange={(e) => updateField('nationality', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">National ID / Passport *</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.nationalIdOrPassport}
              onChange={(e) => updateField('nationalIdOrPassport', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
            {fieldErrors.nationalIdOrPassport && (
              <p className="mt-1 text-[11px] text-[#B83232]">{fieldErrors.nationalIdOrPassport}</p>
            )}
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">County / Region *</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.county}
              onChange={(e) => updateField('county', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">Town / City *</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.town}
              onChange={(e) => updateField('town', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Postal Address</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.postalAddress}
              onChange={(e) => updateField('postalAddress', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Residential Address *</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.residentialAddress}
              onChange={(e) => updateField('residentialAddress', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">Emergency Contact Name *</label>
            <input
              type="text"
              disabled={!isEditable}
              value={profile.emergencyContactName}
              onChange={(e) => updateField('emergencyContactName', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Relationship *</label>
            <input
              type="text"
              disabled={!isEditable}
              placeholder="Parent / Guardian / Spouse"
              value={profile.emergencyContactRelationship}
              onChange={(e) => updateField('emergencyContactRelationship', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Emergency Contact Phone *</label>
            <input
              type="tel"
              disabled={!isEditable}
              placeholder="0712345678"
              value={profile.emergencyContactPhone}
              onChange={(e) => updateField('emergencyContactPhone', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
            {fieldErrors.emergencyContactPhone && (
              <p className="mt-1 text-[11px] text-[#B83232]">{fieldErrors.emergencyContactPhone}</p>
            )}
          </div>
        </div>

        {isEditable && (
          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={saving || submitting}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <Save size={14} /> {saving ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="button"
              disabled={saving || submitting}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#123b68] px-4 py-2 text-xs font-bold text-white hover:bg-[#102D50] disabled:opacity-60"
            >
              <Send size={14} /> {submitting ? 'Submitting...' : 'Submit for Verification'}
            </button>
          </div>
        )}
      </div>

      {/* Reuse existing DMS-backed admission documents component — zero duplication */}
      <StudentAdmissionDocuments />
    </div>
  );
}
