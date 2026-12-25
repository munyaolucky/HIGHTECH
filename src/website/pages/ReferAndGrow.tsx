import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  GraduationCap,
  Link2,
  Mail,
  MessageCircle,
  MessageSquare,
  QrCode,
  Send,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { canUseCookieCategory } from '../../lib/consent';
import { parseJsonSafely } from '../../lib/safeJson';
import { usePublicProgrammes } from '../lib/publicData';
import type { CourseProgramme } from '../../types';

type ReferralStats = {
  visits: number;
  applications: number;
  admitted: number;
  enrolled: number;
};

type AmbassadorTier = {
  code: 'STARTER' | 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  label: string;
  minEnrolments: number;
  nextTierLabel: string | null;
  nextTierMin: number | null;
  remainingForNext: number;
  progressPercent: number;
  recognitionNote: string;
};

type ReferralMe = {
  code: string;
  url: string;
  joinUrl?: string;
  enquireUrl?: string;
  message: string;
  active: boolean;
  campusLabel?: string;
  stats: ReferralStats;
  tier?: AmbassadorTier;
};

type CampaignInfo = {
  enabled: boolean;
  title: string;
  campusLabel: string;
  welcomeMessage: string;
  allowStaffAmbassadors: boolean;
};

interface ReferAndGrowProps {
  onApply: (referralCode?: string) => void;
  onExploreCourses: () => void;
  onSelectCourse?: (course: CourseProgramme) => void;
  onOpenPortal: () => void;
}

export default function ReferAndGrow({
  onApply,
  onExploreCourses,
  onSelectCourse,
  onOpenPortal,
}: ReferAndGrowProps) {
  const { courses } = usePublicProgrammes();

  const code = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    const fromQuery = (params.get('code') || params.get('ref') || '').trim().toUpperCase();
    if (fromQuery) return fromQuery;
    const match = window.location.pathname.match(/^\/refer\/([A-Za-z0-9]{6,24})\/?$/);
    return match ? match[1].toUpperCase() : '';
  }, []);

  const [campaign, setCampaign] = useState<CampaignInfo>({
    enabled: true,
    title: 'Refer & Grow',
    campusLabel: 'Kitengela Campus',
    welcomeMessage:
      'Share the opportunity to learn, innovate and succeed at HIGHTECH INTERNATIONAL COLLEGE, Kitengela Campus.',
    allowStaffAmbassadors: true,
  });
  const [valid, setValid] = useState<boolean | null>(code ? null : false);
  const [dashboard, setDashboard] = useState<ReferralMe | null>(null);
  const [dashboardError, setDashboardError] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<'link' | 'message' | null>(null);
  const [qrTarget, setQrTarget] = useState<'refer' | 'enquire' | 'apply'>('refer');

  useEffect(() => {
    let alive = true;

    fetch('/api/referrals/campaign')
      .then((res) => parseJsonSafely<{ success?: boolean; data?: Partial<CampaignInfo> }>(res))
      .then((json) => {
        if (alive && json?.success && json?.data) {
          setCampaign((prev) => ({ ...prev, ...json.data }));
        }
      })
      .catch(() => {});

    if (code) {
      fetch(`/api/referrals/public/${encodeURIComponent(code)}`)
        .then(async (res) => ({
          ok: res.ok,
          json: await parseJsonSafely<{
            success?: boolean;
            data?: { valid?: boolean; campus?: string; campaignTitle?: string; welcomeMessage?: string };
          }>(res),
        }))
        .then(({ ok, json }) => {
          if (!alive) return;
          if (json?.data?.campus || json?.data?.campaignTitle || json?.data?.welcomeMessage) {
            setCampaign((prev) => ({
              ...prev,
              campusLabel: json.data?.campus || prev.campusLabel,
              title: json.data?.campaignTitle || prev.title,
              welcomeMessage: json.data?.welcomeMessage || prev.welcomeMessage,
            }));
          }
          setValid(Boolean(ok && json?.success && json?.data?.valid));
        })
        .catch(() => {
          if (alive) setValid(false);
        });

      if (canUseCookieCategory('analytics')) {
        const landingPath = typeof window !== 'undefined' ? window.location.pathname || '/refer' : '/refer';
        fetch('/api/referrals/visit', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, landingPath }),
        }).catch(() => {});
      }
    }

    fetch('/api/referrals/me', { credentials: 'include' })
      .then(async (res) => {
        const json = await parseJsonSafely<{ success?: boolean; error?: string; data?: ReferralMe }>(res);
        if (!res.ok || !json?.success || !json.data) {
          throw new Error(
            json?.error ||
              'Sign in with your student or eligible staff portal account to get your personal referral link.'
          );
        }
        if (alive) {
          setDashboard(json.data);
          setDashboardError('');
        }
      })
      .catch((error) => {
        if (alive) {
          setDashboardError(
            error instanceof Error
              ? error.message
              : 'Sign in with your student account to create your personal referral link.'
          );
        }
      });

    return () => {
      alive = false;
    };
  }, [code]);

  const copyText = async (text: string, target: 'link' | 'message') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      setDashboardError('Clipboard access was blocked. Please select and copy the referral link manually.');
    }
  };

  const handleApplyClick = () => {
    if (code && valid !== false) {
      window.location.assign(`/apply?ref=${encodeURIComponent(code)}`);
      return;
    }
    onApply(code && valid !== false ? code : undefined);
  };

  const handleEnquireClick = () => {
    const activeCode = code && valid !== false ? code : dashboard?.code;
    if (activeCode) {
      window.location.assign(`/enquire?ref=${encodeURIComponent(activeCode)}`);
      return;
    }
    window.location.assign('/enquire');
  };

  const featuredCourses = useMemo(() => {
    const highlighted = courses.filter((c) => c.featured);
    return (highlighted.length >= 3 ? highlighted : courses).slice(0, 6);
  }, [courses]);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="pb-16 bg-[var(--ht-bg)] text-[var(--ht-text)]">
      <section className="bg-[#0f274a] px-4 py-14 text-white sm:px-6">
        <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1.2fr_.8fr] md:items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-lg border border-amber-300/40 bg-amber-300/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
              <Users size={14} />
              HIGHTECH INTERNATIONAL COLLEGE Student Ambassador Programme
            </span>
            <h1 className="text-3xl font-black leading-tight sm:text-5xl">
              Invite a Friend. Build a Future Together.
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-blue-100 sm:text-base">
              {campaign.welcomeMessage}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleApplyClick}
                className="inline-flex items-center gap-2 rounded-xl bg-[#ffc400] px-5 py-3 text-sm font-extrabold text-[#092c60] transition hover:bg-amber-300 cursor-pointer"
              >
                Apply for Admission
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                onClick={onExploreCourses}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20 cursor-pointer"
              >
                <BookOpen size={16} />
                Browse Courses
              </button>
              <button
                type="button"
                onClick={handleEnquireClick}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20 cursor-pointer"
              >
                <MessageSquare size={16} />
                Course Enquiry
              </button>
              <button
                type="button"
                onClick={onOpenPortal}
                className="rounded-xl border border-white/25 bg-transparent px-5 py-3 text-sm font-bold text-blue-100 transition hover:bg-white/10 cursor-pointer"
              >
                Portal Sign In
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-300 text-[#092c60]">
              <GraduationCap size={24} />
            </div>
            <h2 className="text-lg font-extrabold">How {campaign.title} Works</h2>
            <ol className="mt-4 space-y-3 text-sm text-blue-50">
              <li className="flex gap-3"><b className="font-mono text-amber-300">01</b><span>Student or eligible staff shares their personal referral link or QR code.</span></li>
              <li className="flex gap-3"><b className="font-mono text-amber-300">02</b><span>Friend opens the public admissions page — no login required.</span></li>
              <li className="flex gap-3"><b className="font-mono text-amber-300">03</b><span>Friend explores accredited courses and entry requirements.</span></li>
              <li className="flex gap-3"><b className="font-mono text-amber-300">04</b><span>Friend submits an enquiry or online application with the referral code.</span></li>
              <li className="flex gap-3"><b className="font-mono text-amber-300">05</b><span>Admissions tracks verified progress through admitted and enrolled stages.</span></li>
            </ol>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
        {code && (
          <div
            role="status"
            className={`rounded-xl border p-4 text-sm ${
              valid === true
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                : valid === false
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            {valid === true ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <CheckCircle2 size={17} />
                  Your invitation link is active for HIGHTECH INTERNATIONAL COLLEGE, {campaign.campusLabel}.
                </span>
                <button
                  type="button"
                  onClick={handleApplyClick}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  Apply with this invitation
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : valid === false ? (
              <span>This invitation code is invalid or inactive. You can still browse programmes and apply directly to HIGHTECH INTERNATIONAL COLLEGE.</span>
            ) : (
              <span>Validating your invitation link…</span>
            )}
          </div>
        )}

        <section className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-[#1769AA] dark:text-sky-400">
              <Share2 size={18} />
              <span className="text-xs font-extrabold uppercase tracking-wider">Ambassador Referral Link</span>
            </div>
            <h2 className="mt-2 text-2xl font-black text-[#102D50] dark:text-white">Your personal invitation link</h2>

            {dashboard ? (
              <>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  Share your link or QR code with friends and family. Enquiries and applications submitted through it are attributed automatically.
                </p>

                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Your ambassador code</div>
                  <div className="mt-1 font-mono text-xl font-black tracking-widest text-[#102D50] dark:text-white">{dashboard.code}</div>
                  <div className="mt-3 break-all rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    {dashboard.url}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText(dashboard.url, 'link')}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#123b68] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0f2f54] cursor-pointer"
                    >
                      <Copy size={14} />
                      {copiedTarget === 'link' ? 'Link copied' : 'Copy referral link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText(dashboard.message, 'message')}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Link2 size={14} />
                      {copiedTarget === 'message' ? 'Message copied' : 'Copy invitation message'}
                    </button>
                    <a href={`https://wa.me/?text=${encodeURIComponent(dashboard.message)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700">
                      <MessageCircle size={14} />
                      WhatsApp
                    </a>
                    <a href={`https://t.me/share/url?url=${encodeURIComponent(dashboard.url)}&text=${encodeURIComponent(`Join HIGHTECH INTERNATIONAL COLLEGE, ${campaign.campusLabel}!`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                      <Send size={13} />
                      Telegram
                    </a>
                    <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(dashboard.url)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                      Facebook
                    </a>
                    <a href={`sms:?body=${encodeURIComponent(dashboard.message)}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                      <MessageSquare size={13} />
                      SMS
                    </a>
                    <a href={`mailto:?subject=${encodeURIComponent('Join HIGHTECH INTERNATIONAL COLLEGE')}&body=${encodeURIComponent(dashboard.message)}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                      <Mail size={13} />
                      Email
                    </a>
                    {canNativeShare && (
                      <button
                        type="button"
                        onClick={() => void navigator.share({ title: 'Join HIGHTECH INTERNATIONAL COLLEGE', text: `Explore courses and apply to HIGHTECH INTERNATIONAL COLLEGE, ${campaign.campusLabel}.`, url: dashboard.url }).catch(() => {})}
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        More…
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Visits', value: dashboard.stats.visits },
                    { label: 'Applications', value: dashboard.stats.applications },
                    { label: 'Admitted', value: dashboard.stats.admitted },
                    { label: 'Enrolled', value: dashboard.stats.enrolled },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{item.label}</div>
                      <div className="mt-1 text-2xl font-black tabular-nums text-[#102D50] dark:text-white">{item.value}</div>
                    </div>
                  ))}
                </div>

                {dashboard.tier && (
                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#102D50] dark:text-white">
                        <Award size={16} className="text-amber-500" />
                        {dashboard.tier.label}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {dashboard.tier.nextTierLabel
                          ? `${dashboard.tier.remainingForNext} more verified enrolment(s) to ${dashboard.tier.nextTierLabel}`
                          : 'Highest recognition tier achieved'}
                      </span>
                    </div>
                    <div className="mt-2.5">
                      <progress value={dashboard.tier.progressPercent} max={100} className="ht-progress ht-progress--primary w-full" aria-label="Ambassador recognition level progress" />
                    </div>
                    <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-300">
                      {dashboard.tier.recognitionNote}. Recognition levels are non-cash certificates based strictly on verified enrolments.
                    </p>
                  </div>
                )}

                <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/40">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#102D50] dark:text-white">
                        <QrCode size={15} className="text-[#1769AA] dark:text-sky-400" />
                        Personal Recruitment QR Code
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Share on posters, WhatsApp status, or open day flyers.</p>
                    </div>
                    <div className="flex gap-1 text-[11px]">
                      {(['refer', 'enquire', 'apply'] as const).map((target) => (
                        <button
                          key={target}
                          type="button"
                          onClick={() => setQrTarget(target)}
                          className={`rounded-md px-2.5 py-1 font-bold transition cursor-pointer ${
                            qrTarget === target
                              ? 'bg-[#123b68] text-white'
                              : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {target === 'refer' ? 'Landing' : target === 'enquire' ? 'Enquiry' : 'Apply'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
                      <img src={`/api/referrals/qr?code=${encodeURIComponent(dashboard.code)}&target=${qrTarget}&format=svg`} alt={`QR code for ${dashboard.code} (${qrTarget})`} width={132} height={132} className="h-32 w-32" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <a href={`/api/referrals/qr?code=${encodeURIComponent(dashboard.code)}&target=${qrTarget}&format=png&download=1`} className="inline-flex items-center gap-2 rounded-lg bg-[#123b68] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0f2f54]">
                        <Download size={13} />
                        Download PNG (Print)
                      </a>
                      <a href={`/api/referrals/qr?code=${encodeURIComponent(dashboard.code)}&target=${qrTarget}&format=svg&download=1`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                        <Download size={13} />
                        Download SVG (Vector)
                      </a>
                    </div>
                  </div>
                </div>

                {!dashboard.active && (
                  <p className="mt-3 text-sm font-semibold text-red-700 dark:text-red-400">Your referral code is currently suspended. Contact Admissions for assistance.</p>
                )}
              </>
            ) : (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/60">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {dashboardError || 'Sign in with your active student portal account to generate your personal referral link and track applications.'}
                </p>
                <button type="button" onClick={onOpenPortal} className="mt-4 rounded-xl bg-[#123b68] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0f2f54] cursor-pointer">
                  Open Student Portal
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="text-xl font-black text-[#102D50] dark:text-white">What your friend sees</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Your referral link opens this public admissions page — never the private student portal. Visitors can browse accredited programmes and entry criteria freely before applying.
              </p>
              <div className="mt-5 rounded-xl border border-slate-200 bg-[#f4f7fb] p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#1769AA] dark:text-sky-400">HIGHTECH INTERNATIONAL COLLEGE · {campaign.campusLabel}</div>
                <h3 className="mt-1.5 text-lg font-extrabold text-[#102D50] dark:text-white">Learn. Innovate. Succeed.</h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">Practical, career-focused diploma, certificate, and short courses with online admissions.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={handleApplyClick} className="inline-flex items-center gap-2 rounded-lg bg-[#d92332] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#b91c2a] cursor-pointer">
                    Apply for admission
                    <ArrowRight size={14} />
                  </button>
                  <button type="button" onClick={handleEnquireClick} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    Ask a question
                  </button>
                </div>
              </div>
            </div>
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p>Privacy &amp; integrity: Public links never expose your name, email, or registration number. Self-referrals and duplicate applications are blocked automatically, and visit analytics run only with visitor consent.</p>
            </div>
          </div>
        </section>

        {featuredCourses.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black text-[#102D50] dark:text-white">Explore Programmes Before Applying</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Browse accredited courses available at HIGHTECH INTERNATIONAL COLLEGE with no account required.</p>
              </div>
              <button type="button" onClick={onExploreCourses} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769AA] hover:underline dark:text-sky-400 cursor-pointer">
                View all programmes
                <ArrowRight size={14} />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredCourses.map((course) => (
                <div key={course.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#1769AA] dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <span className="inline-block rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#1769AA] dark:bg-sky-950/60 dark:text-sky-300">{course.level}</span>
                    <h3 className="mt-2.5 text-sm font-extrabold text-[#102D50] dark:text-white">{course.title}</h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{course.department}{course.duration ? ` · ${course.duration}` : ''}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button type="button" onClick={() => (onSelectCourse ? onSelectCourse(course) : onExploreCourses())} className="text-xs font-bold text-[#1769AA] hover:underline dark:text-sky-400 cursor-pointer">View details</button>
                    <button type="button" onClick={handleApplyClick} className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-[#102D50] dark:text-slate-200 cursor-pointer">Apply<ArrowRight size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
