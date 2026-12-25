import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  GraduationCap,
  Link2,
  MessageCircle,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import type { StudentPortalSection } from '../../../types/studentPortal';
import { usePublicProgrammes } from '../../../website/lib/publicData';
import {
  referralsApi,
  type ReferralAchievementsData,
  type ReferralCampaignsData,
  type ReferralDashboard,
  type ReferralLead,
  type ReferralLeaderboardData,
} from '../../../services/referrals/referrals.api';

export type ApplyAdmissionsSection =
  | 'apply-admission'
  | 'apply-applications'
  | 'apply-status'
  | 'apply-requirements'
  | 'apply-catalogue'
  | 'apply-refer'
  | 'apply-my-referrals'
  | 'apply-ambassador';

const APPLY_SECTIONS = new Set<string>([
  'apply-admission',
  'apply-applications',
  'apply-status',
  'apply-requirements',
  'apply-catalogue',
  'apply-refer',
  'apply-my-referrals',
  'apply-ambassador',
]);

export function isApplyAdmissionsSection(
  section: StudentPortalSection
): section is ApplyAdmissionsSection {
  return APPLY_SECTIONS.has(section);
}

interface ApplyAdmissionsHubProps {
  section: ApplyAdmissionsSection;
  onNavigate: (section: StudentPortalSection) => void;
  onNotify: (type: 'ok' | 'err', message: string) => void;
}

const SUB_TABS: Array<{ id: ApplyAdmissionsSection; label: string }> = [
  { id: 'apply-admission', label: 'Apply' },
  { id: 'apply-applications', label: 'My Applications' },
  { id: 'apply-status', label: 'Status' },
  { id: 'apply-requirements', label: 'Requirements' },
  { id: 'apply-catalogue', label: 'Courses' },
  { id: 'apply-refer', label: 'Refer a Friend' },
  { id: 'apply-my-referrals', label: 'My Referrals' },
  { id: 'apply-ambassador', label: 'Ambassador' },
];

const ADMISSION_REQUIREMENTS = [
  {
    level: 'Diploma Programmes',
    minimum: 'KCSE mean grade C- (Minus) or equivalent TVET qualification',
    duration: '2 – 3 Years',
    documents: 'National ID / Birth Certificate, KCSE Certificate or Result Slip, Passport Photo',
  },
  {
    level: 'Certificate Programmes',
    minimum: 'KCSE mean grade D (Plain) or Artisan Certificate',
    duration: '1 – 1.5 Years',
    documents: 'National ID / Birth Certificate, KCSE Result Slip, Passport Photo',
  },
  {
    level: 'Artisan Programmes',
    minimum: 'KCSE mean grade D- (Minus) or KCPE Certificate',
    duration: '6 – 12 Months',
    documents: 'National ID / Birth Certificate, School Leaving Certificate, Passport Photo',
  },
  {
    level: 'Short & Professional Courses (ICDL / ICT)',
    minimum: 'Open entry with basic literacy and digital readiness',
    duration: '4 – 16 Weeks',
    documents: 'National ID or School ID, Registration Form',
  },
];

const AMBASSADOR_TIERS = [
  { name: 'Bronze Ambassador', min: 3, benefit: 'Official digital Bronze certificate and campus recognition' },
  { name: 'Silver Ambassador', min: 5, benefit: 'Silver recognition badge and featured student leader profile' },
  { name: 'Gold Ambassador', min: 10, benefit: 'Gold certificate, leadership commendation and event pass' },
  { name: 'Platinum Ambassador', min: 20, benefit: 'Platinum honours recognition at college ceremonies' },
];

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function ApplyAdmissionsHub({
  section,
  onNavigate,
  onNotify,
}: ApplyAdmissionsHubProps) {
  const { courses, loading: coursesLoading } = usePublicProgrammes();
  const [dashboard, setDashboard] = useState<ReferralDashboard | null>(null);
  const [leads, setLeads] = useState<ReferralLead[]>([]);
  const [leadsTotal, setLeadsTotal] = useState(0);
  const [leadsPage, setLeadsPage] = useState(1);
  const [leadsTotalPages, setLeadsTotalPages] = useState(1);
  const [achievements, setAchievements] = useState<ReferralAchievementsData | null>(null);
  const [leaderboard, setLeaderboard] = useState<ReferralLeaderboardData | null>(null);
  const [leaderboardScope, setLeaderboardScope] = useState<'weekly' | 'monthly' | 'all'>('all');
  const [campaigns, setCampaigns] = useState<ReferralCampaignsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<'link' | 'code' | 'message' | null>(null);

  const loadReferralData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, leadsRes] = await Promise.all([
        referralsApi.getDashboard(),
        referralsApi.getLeads(leadsPage, 15),
      ]);
      if (dashRes.data) setDashboard(dashRes.data);
      if (leadsRes.data) {
        setLeads(leadsRes.data.rows ?? []);
        setLeadsTotal(leadsRes.data.pagination?.total ?? 0);
        setLeadsTotalPages(leadsRes.data.pagination?.totalPages ?? 1);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your referral dashboard right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [leadsPage]);

  const loadAmbassadorData = useCallback(async () => {
    const [achRes, lbRes, campRes] = await Promise.all([
      referralsApi.getAchievements().catch(() => null),
      referralsApi.getLeaderboard(leaderboardScope).catch(() => null),
      referralsApi.getCampaigns().catch(() => null),
    ]);
    if (achRes?.data) setAchievements(achRes.data);
    if (lbRes?.data) setLeaderboard(lbRes.data);
    if (campRes?.data) setCampaigns(campRes.data);
  }, [leaderboardScope]);

  useEffect(() => {
    if (
      section === 'apply-refer' ||
      section === 'apply-my-referrals' ||
      section === 'apply-ambassador'
    ) {
      void loadReferralData();
    }
  }, [section, loadReferralData]);

  useEffect(() => {
    if (section === 'apply-ambassador') {
      void loadAmbassadorData();
    }
  }, [section, loadAmbassadorData]);

  const copyText = async (value: string, target: 'link' | 'code' | 'message') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      onNotify('ok', `Copied ${target} to clipboard.`);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      onNotify('err', 'Clipboard access was blocked. Please copy manually.');
    }
  };

  const inviteUrl = dashboard?.referralUrl || '';
  const inviteMessage = dashboard
    ? `Join me at HIGHTECH INTERNATIONAL COLLEGE! Explore accredited courses and apply through my personal referral link: ${inviteUrl}`
    : '';
  const qrEndpoint = dashboard
    ? `/api/referrals/qr?code=${encodeURIComponent(dashboard.referralCode)}&target=refer`
    : '';

  return (
    <div className="space-y-5">
      {/* Horizontal sub-navigation mirroring Apply / Admissions sidebar */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        {SUB_TABS.map((tab) => {
          const active = tab.id === section;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#102d50] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. Apply for Admission */}
      {section === 'apply-admission' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1769aa] dark:text-sky-400">
              <UserPlus size={15} /> Admissions &amp; New Applications
            </div>
            <h3 className="text-xl font-black text-[#102d50] dark:text-white">
              Apply for a New Programme or Help a Friend Apply
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Submit an additional course application directly through the public HIGHTECH INTERNATIONAL COLLEGE admissions portal, or share your personal Refer &amp; Grow link so prospective students can browse courses and apply with your attribution.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="/apply"
                className="inline-flex items-center gap-2 rounded-xl bg-[#102d50] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1769aa]"
              >
                <UserPlus size={15} /> Start New Application
              </a>
              <button
                type="button"
                onClick={() => onNavigate('apply-refer')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Share2 size={15} /> Refer a Friend
              </button>
              <button
                type="button"
                onClick={() => onNavigate('apply-catalogue')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <BookOpen size={15} /> Browse Courses
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">How Referrals Fit In</h4>
            <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex gap-2">
                <span className="font-mono font-bold text-[#1769aa]">01</span>
                Open Refer a Friend to get your unique link and QR code.
              </li>
              <li className="flex gap-2">
                <span className="font-mono font-bold text-[#1769aa]">02</span>
                Share through WhatsApp, SMS, email or social channels.
              </li>
              <li className="flex gap-2">
                <span className="font-mono font-bold text-[#1769aa]">03</span>
                Track visits, enquiries, admissions and verified enrolments in My Referrals.
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* 2. My Applications & 3. Application Status */}
      {(section === 'apply-applications' || section === 'apply-status') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#102d50] dark:text-white flex items-center gap-2">
                {section === 'apply-applications' ? <FileText size={17} /> : <ClipboardCheck size={17} />}
                {section === 'apply-applications' ? 'My Applications' : 'Application Status Tracker'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Active student enrolments are managed by the Academic Registry. You can also start another programme application or track applicants you referred.
              </p>
            </div>
            <a
              href="/apply"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#102d50] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1769aa]"
            >
              <UserPlus size={14} /> New Application
            </a>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="font-semibold text-slate-500">Current Student Record</div>
              <div className="mt-1 font-bold text-emerald-700 dark:text-emerald-400">Admitted &amp; Enrolled</div>
              <button
                type="button"
                onClick={() => onNavigate('programme')}
                className="mt-2 font-semibold text-[#1769aa] hover:underline cursor-pointer"
              >
                View My Programme
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="font-semibold text-slate-500">Onboarding Documents</div>
              <div className="mt-1 font-bold text-slate-900 dark:text-white">Registry Verification</div>
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="mt-2 font-semibold text-[#1769aa] hover:underline cursor-pointer"
              >
                Open My Documents
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="font-semibold text-slate-500">Friends You Referred</div>
              <div className="mt-1 font-bold text-slate-900 dark:text-white">Track Admissions Progress</div>
              <button
                type="button"
                onClick={() => onNavigate('apply-my-referrals')}
                className="mt-2 font-semibold text-[#1769aa] hover:underline cursor-pointer"
              >
                Open My Referrals
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Admission Requirements */}
      {section === 'apply-requirements' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-bold text-[#102d50] dark:text-white">
            <ShieldCheck size={17} /> General Admission Requirements
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {ADMISSION_REQUIREMENTS.map((item) => (
              <div
                key={item.level}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-slate-700 dark:bg-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.level}</h4>
                  <span className="text-[11px] font-semibold text-[#1769aa] dark:text-sky-400">
                    {item.duration}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200">{item.minimum}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <strong>Documents:</strong> {item.documents}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Course Catalogue */}
      {section === 'apply-catalogue' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-[#102d50] dark:text-white flex items-center gap-2">
              <GraduationCap size={17} /> Accredited Course Catalogue
            </h3>
            <a
              href="/academics"
              className="text-xs font-semibold text-[#1769aa] hover:underline"
            >
              Open Full Public Catalogue
            </a>
          </div>
          {coursesLoading ? (
            <p className="text-xs text-slate-500">Loading available programmes...</p>
          ) : courses.length === 0 ? (
            <p className="text-xs text-slate-500">
              No public programmes are listed at the moment. Visit the public Academics page for full details.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 12).map((course) => (
                <div
                  key={course.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="text-[11px] font-mono font-semibold text-[#1769aa] dark:text-sky-400">
                    {course.code}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{course.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {course.level} · {course.duration}
                  </p>
                  <a
                    href={
                      dashboard
                        ? `/apply?course=${encodeURIComponent(course.code)}&ref=${encodeURIComponent(dashboard.referralCode)}`
                        : `/apply?course=${encodeURIComponent(course.code)}`
                    }
                    className="inline-block pt-1 text-xs font-bold text-[#102d50] hover:underline dark:text-sky-300"
                  >
                    Apply for this course
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. Refer a Friend */}
      {section === 'apply-refer' && (
        <div className="space-y-5">
          {error && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1769aa] dark:text-sky-400">
                    <Share2 size={13} /> Refer &amp; Grow
                  </span>
                  <h3 className="mt-1 text-lg font-black text-[#102d50] dark:text-white">
                    Share Your Personal Referral Link
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => void loadReferralData()}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200"
                >
                  <RefreshCw size={13} /> Refresh
                </button>
              </div>

              {loading && !dashboard ? (
                <p className="text-xs text-slate-500">Loading your referral link...</p>
              ) : dashboard ? (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 dark:border-slate-700 dark:bg-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Your Referral Code
                        </div>
                        <div className="font-mono text-lg font-black text-[#102d50] dark:text-white">
                          {dashboard.referralCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(dashboard.referralCode, 'code')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <Copy size={13} /> {copiedTarget === 'code' ? 'Copied' : 'Copy Code'}
                      </button>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                        Public Referral Link
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex-1 min-w-[200px] truncate rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                          {inviteUrl}
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyText(inviteUrl, 'link')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#102d50] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1769aa] cursor-pointer"
                        >
                          <Link2 size={13} /> {copiedTarget === 'link' ? 'Copied' : 'Copy Link'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(inviteMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle size={14} /> Share on WhatsApp
                    </a>
                    <a
                      href={`sms:?body=${encodeURIComponent(inviteMessage)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      SMS Invite
                    </a>
                    <a
                      href={`mailto:?subject=${encodeURIComponent('Join HIGHTECH INTERNATIONAL COLLEGE')}&body=${encodeURIComponent(inviteMessage)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      Email Invite
                    </a>
                    <button
                      type="button"
                      onClick={() => void copyText(inviteMessage, 'message')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <Copy size={13} /> {copiedTarget === 'message' ? 'Copied' : 'Copy Message'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center">
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                      <div className="text-[11px] text-slate-500">Visits</div>
                      <div className="text-xl font-black tabular-nums text-slate-900 dark:text-white">
                        {dashboard.statistics.visits}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                      <div className="text-[11px] text-slate-500">Enquiries</div>
                      <div className="text-xl font-black tabular-nums text-slate-900 dark:text-white">
                        {dashboard.statistics.leads}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                      <div className="text-[11px] text-slate-500">Admitted</div>
                      <div className="text-xl font-black tabular-nums text-slate-900 dark:text-white">
                        {dashboard.statistics.admitted}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                      <div className="text-[11px] text-slate-500">Enrolled</div>
                      <div className="text-xl font-black tabular-nums text-emerald-700 dark:text-emerald-400">
                        {dashboard.statistics.enrolled}
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col items-center text-center gap-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#102d50] dark:text-white">
                <QrCode size={15} /> Personal QR Code
              </div>
              {qrEndpoint ? (
                <>
                  <img
                    src={qrEndpoint}
                    alt={`Referral QR code for ${dashboard?.referralCode ?? ''}`}
                    className="h-44 w-44 rounded-xl border border-slate-200 bg-white p-2"
                  />
                  <a
                    href={qrEndpoint}
                    download={`hitech-referral-${dashboard?.referralCode ?? 'code'}.png`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
                  >
                    <Download size={13} /> Download QR
                  </a>
                </>
              ) : (
                <p className="text-xs text-slate-500">Your QR code will appear once loaded.</p>
              )}
              <p className="text-[11px] text-slate-500">
                Visitors land on the public admissions page — never inside your private student portal.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 7. My Referrals */}
      {section === 'apply-my-referrals' && (
        <div className="space-y-5">
          {error && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              {error}
            </div>
          )}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#102d50] dark:text-white flex items-center gap-2">
                  <Users size={17} /> My Referrals &amp; Enquiries ({leadsTotal})
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Personal contact details are privacy-protected and visible only to Admissions staff.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadReferralData()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200"
              >
                <RefreshCw size={13} /> Refresh
              </button>
            </div>

            {leads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-slate-700">
                No referral enquiries recorded yet. Share your link from{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('apply-refer')}
                  className="font-bold text-[#1769aa] hover:underline cursor-pointer"
                >
                  Refer a Friend
                </button>{' '}
                to begin.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700">
                      <th className="py-2.5 pr-4 font-semibold">Applicant</th>
                      <th className="py-2.5 pr-4 font-semibold">Course Interest</th>
                      <th className="py-2.5 pr-4 font-semibold">County</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {leads.map((lead) => (
                      <tr key={lead.id}>
                        <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                          {lead.fullName}
                        </td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                          {lead.preferredCourse || 'General Enquiry'}
                        </td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                          {lead.county || '—'}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                            {lead.leadStatus}
                          </span>
                        </td>
                        <td className="py-3 font-mono text-slate-500">
                          {formatDate(lead.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {leadsTotalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  disabled={leadsPage <= 1}
                  onClick={() => setLeadsPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-slate-500">
                  Page {leadsPage} of {leadsTotalPages}
                </span>
                <button
                  type="button"
                  disabled={leadsPage >= leadsTotalPages}
                  onClick={() => setLeadsPage((p) => Math.min(leadsTotalPages, p + 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 8. Student Ambassador Programme */}
      {section === 'apply-ambassador' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  <Award size={13} /> Student Ambassador Programme
                </span>
                <h3 className="mt-1 text-lg font-black text-[#102d50] dark:text-white">
                  {dashboard?.tier?.label || 'Starter Ambassador'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Recognition tiers and certificates are awarded strictly on verified enrolments (non-cash recognition programme).
                </p>
              </div>
              {achievements?.certificateAvailable && (
                <a
                  href={`${achievements.certificateUrl}&download=1`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
                >
                  <Download size={14} /> Download Certificate
                </a>
              )}
            </div>

            {dashboard?.tier && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{dashboard.statistics.enrolled} verified enrolments</span>
                  <span className="font-mono text-[#1769aa]">{dashboard.tier.progressPercent}%</span>
                </div>
                <progress
                  value={dashboard.tier.progressPercent}
                  max={100}
                  aria-label="Ambassador tier progress"
                  className="h-2.5 w-full overflow-hidden rounded-full accent-[#1769aa]"
                />
                {dashboard.tier.nextTierLabel && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {dashboard.tier.remainingForNext} more verified enrolment(s) to reach {dashboard.tier.nextTierLabel}.
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {AMBASSADOR_TIERS.map((tier) => {
                const reached = (dashboard?.statistics.enrolled ?? 0) >= tier.min;
                return (
                  <div
                    key={tier.name}
                    className={`rounded-xl border p-4 space-y-1.5 ${
                      reached
                        ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30'
                        : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {reached && <CheckCircle2 size={15} className="text-emerald-600" />}
                        {tier.name}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {tier.min}+ enrolled
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{tier.benefit}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {achievements && achievements.badges.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="text-sm font-bold text-[#102d50] dark:text-white">Achievement Badges</h4>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                {achievements.badges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`rounded-xl border p-3 ${
                      badge.unlocked
                        ? 'border-amber-300 bg-amber-50/70 text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100'
                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    <div className="font-bold">{badge.label}</div>
                    <div className="mt-0.5 text-[11px]">{badge.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#102d50] dark:text-white flex items-center gap-1.5">
                  <Trophy size={15} /> Ambassador Leaderboard
                </h4>
                <div className="flex gap-1">
                  {(['all', 'monthly', 'weekly'] as const).map((scope) => (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => setLeaderboardScope(scope)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                        leaderboardScope === scope
                          ? 'bg-[#102d50] text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {scope}
                    </button>
                  ))}
                </div>
              </div>
              {leaderboard && leaderboard.leaderboard.length > 0 ? (
                <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {leaderboard.leaderboard.slice(0, 8).map((entry) => (
                    <div key={entry.code} className="flex items-center justify-between py-2 gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-slate-500 w-5">#{entry.rank}</span>
                        <span className="font-semibold text-slate-900 truncate dark:text-white">
                          {entry.referrerName}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-emerald-700 shrink-0 dark:text-emerald-400">
                        {entry.enrolled} enrolled
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No leaderboard entries recorded for this period yet.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="text-sm font-bold text-[#102d50] dark:text-white">Active Recruitment Campaigns</h4>
              {campaigns && campaigns.templates.length > 0 ? (
                <div className="space-y-2 text-xs">
                  {campaigns.templates.map((camp) => (
                    <div
                      key={camp.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{camp.label}</div>
                        <div className="text-[11px] text-slate-500">{camp.intake}</div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {camp.endsAt}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Campaign schedules will appear here.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
