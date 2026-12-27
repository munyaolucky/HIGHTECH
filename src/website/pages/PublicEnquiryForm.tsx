import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { usePublicProgrammes } from '../lib/publicData';

interface PublicEnquiryFormProps {
  onApply: (referralCode?: string) => void;
  onExploreCourses: () => void;
}

export default function PublicEnquiryForm({
  onApply,
  onExploreCourses,
}: PublicEnquiryFormProps) {
  const { courses } = usePublicProgrammes();

  const initialMeta = useMemo(() => {
    if (typeof window === 'undefined') {
      return { referralCode: '', campaignCode: '', course: '' };
    }
    const params = new URLSearchParams(window.location.search);
    return {
      referralCode: (params.get('ref') || params.get('code') || '').trim().toUpperCase(),
      campaignCode: (params.get('campaign') || '').trim().toUpperCase(),
      course: (params.get('course') || '').trim(),
    };
  }, []);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [county, setCounty] = useState('');
  const [preferredCourse, setPreferredCourse] = useState(initialMeta.course);
  const [preferredIntake, setPreferredIntake] = useState('January 2027 Intake');
  const [educationLevel, setEducationLevel] = useState('KCSE');
  const [notes, setNotes] = useState('');
  const [consentToContact, setConsentToContact] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [leadNumber, setLeadNumber] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!consentToContact) {
      setError('Please tick the consent box so HIGHTECH INTERNATIONAL COLLEGE Admissions can contact you about your enquiry.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/recruitment/public/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName,
          lastName,
          phone,
          email: email || undefined,
          county: county || undefined,
          preferredCourse: preferredCourse || undefined,
          preferredIntake,
          educationLevel,
          notes: notes || undefined,
          source: initialMeta.referralCode ? 'REFERRAL' : 'WEBSITE',
          referralCode: initialMeta.referralCode || undefined,
          campaignCode: initialMeta.campaignCode || undefined,
          consentToContact,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data?.leadNumber) {
        throw new Error(json?.error || 'Could not submit your enquiry. Please check your details.');
      }
      setLeadNumber(String(json.data.leadNumber));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit your enquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  if (leadNumber) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm dark:border-emerald-900 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircle2 size={30} />
          </div>
          <h1 className="mt-4 text-2xl font-black text-[#102D50] dark:text-white">Enquiry Received</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Thank you for reaching out to HIGHTECH INTERNATIONAL COLLEGE Admissions. Our team will contact you soon using your preferred details.
          </p>
          <div className="mx-auto mt-6 max-w-xs rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Your Enquiry Reference</div>
            <div className="mt-1 font-mono text-lg font-black tracking-wider text-[#102D50] dark:text-white">{leadNumber}</div>
          </div>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => onApply(initialMeta.referralCode || undefined)} className="inline-flex items-center gap-2 rounded-xl bg-[#123b68] px-5 py-3 text-xs font-bold text-white hover:bg-[#0f2f54] cursor-pointer">
              Start Online Application
              <ArrowRight size={14} />
            </button>
            <button type="button" onClick={onExploreCourses} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 cursor-pointer">
              <BookOpen size={14} />
              Browse Programmes
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-16 bg-[var(--ht-bg)] text-[var(--ht-text)]">
      <section className="bg-[#0f274a] px-4 py-12 text-white sm:px-6">
        <div className="mx-auto max-w-4xl space-y-3">
          <span className="inline-flex items-center gap-2 rounded-lg border border-amber-300/40 bg-amber-300/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
            <GraduationCap size={14} />
            Admissions Enquiry Desk
          </span>
          <h1 className="text-3xl font-black sm:text-4xl">Ask About Courses, Fees &amp; Upcoming Intakes</h1>
          <p className="max-w-2xl text-sm text-blue-100 sm:text-base">
            Not ready to submit a full application yet? Leave your enquiry below and a HIGHTECH INTERNATIONAL COLLEGE Admissions officer will guide you through entry requirements and available programmes.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {(initialMeta.referralCode || initialMeta.campaignCode) && (
          <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-[#102D50] dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
            <ClipboardCheck size={16} />
            {initialMeta.referralCode && <span>Invitation code attached: <strong className="font-mono">{initialMeta.referralCode}</strong></span>}
            {initialMeta.campaignCode && <span>Campaign: <strong className="font-mono">{initialMeta.campaignCode}</strong></span>}
          </div>
        )}

        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900 space-y-5">
          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span>First Name *</span>
              <input type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="e.g. Amina" className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span>Last Name *</span>
              <input type="text" required value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="e.g. Wanjiku" className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span>Phone Number *</span>
              <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+254 7XX XXX XXX" className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span>Email Address (optional)</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200 sm:col-span-2">
              <span>Preferred Programme / Course</span>
              <select value={preferredCourse} onChange={(e) => setPreferredCourse(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                <option value="">Not sure yet — advise me</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.title}>{course.title} ({course.level})</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span>Preferred Intake</span>
              <select value={preferredIntake} onChange={(e) => setPreferredIntake(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                <option value="January 2027 Intake">January 2027 Intake</option>
                <option value="May 2027 Intake">May 2027 Intake</option>
                <option value="September 2027 Intake">September 2027 Intake</option>
                <option value="Next Available Short Course">Next Available Short Course</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span>Current Education Level</span>
              <select value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                <option value="KCSE">KCSE / High School</option>
                <option value="Artisan">Artisan Certificate</option>
                <option value="Certificate">Craft Certificate</option>
                <option value="Diploma">Diploma</option>
                <option value="Degree">Degree / Graduate</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200 sm:col-span-2">
              <span>County / Town (optional)</span>
              <input type="text" value={county} onChange={(e) => setCounty(e.target.value)} placeholder="e.g. Kajiado · Kitengela" className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </label>
            <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-200 sm:col-span-2">
              <span>Questions or Notes (optional)</span>
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Tell us about the study mode, fees guidance, or start date you are interested in..." className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </label>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={consentToContact} onChange={(e) => setConsentToContact(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" required />
            <span>I agree that HIGHTECH INTERNATIONAL COLLEGE Admissions may contact me by phone, SMS, WhatsApp, or email strictly regarding my course enquiry and admission options.</span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck size={15} className="text-emerald-600 dark:text-emerald-400" />
              Your details are kept confidential by Admissions.
            </span>
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-[#d92332] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#b91c2a] disabled:opacity-60 cursor-pointer">
              {submitting ? 'Submitting…' : 'Submit Enquiry'}
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
