import React, { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Headphones,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { COLLEGE_INFO } from '../../data/college';

type PortalAudience = 'student' | 'applicant' | 'staff' | 'stakeholder';
type UtilityDrawer = 'none' | 'track' | 'id-check' | 'support';
type TrackMode = 'application' | 'offer';

interface JourneyStep {
  number: string;
  title: string;
  detail: string;
  actionLabel: string;
  action: 'apply' | 'track' | 'track-offer' | 'activate' | 'login' | 'staff-login' | 'forgot' | 'verify-cert' | 'contact';
  accent?: 'emerald';
}

interface AudienceConfig {
  id: PortalAudience;
  label: string;
  kicker: string;
  heading: string;
  description: string;
  identifierHint: string;
  primaryLabel: string;
  primaryAction: 'login' | 'apply' | 'staff-login';
  secondaryLabel: string;
  secondaryAction: 'apply' | 'track' | 'forgot' | 'contact';
  capabilities: string[];
  steps: JourneyStep[];
}

const AUDIENCE_CONFIGS: AudienceConfig[] = [
  {
    id: 'student',
    label: 'Students',
    kicker: 'Student Portal Access',
    heading: 'How Can a Student Access the HIGHTECH Portal?',
    description:
      'Every admitted student receives an official Student Registration Number such as HCA/STU/2026/001. Sign in to register semester units, download official transcripts, pay fees via M-Pesa STK push, and sit scheduled CBT assessments.',
    identifierHint: 'Sign-in ID: Registration number (HCA/STU/2026/001) or student email',
    primaryLabel: 'Sign In to Student Portal',
    primaryAction: 'login',
    secondaryLabel: 'Apply Online Now',
    secondaryAction: 'apply',
    capabilities: [
      'Semester unit registration and live class timetable',
      'Fee statements, receipts, and M-Pesa STK push payments',
      'Exam timetables, online CBT assessments, and results',
      'Official academic transcripts and QR-verified certificates',
      'Graduation clearance tracker and library reservations',
      'Direct lecturer notices and College Connect messages',
    ],
    steps: [
      {
        number: '01.',
        title: 'Apply online & submit KCSE index',
        detail: 'Complete the admissions form with your preferred programme, campus, and intake window.',
        actionLabel: 'Open application form',
        action: 'apply',
      },
      {
        number: '02.',
        title: 'Receive HCA/STU/2026/001 on admission',
        detail: 'Once Admissions reviews and approves your submission, your official registration number is issued.',
        actionLabel: 'Track application status',
        action: 'track',
      },
      {
        number: '03.',
        title: 'Activate account & set your password',
        detail: 'Use the single-use activation link or token sent to your registered email to verify and protect your account.',
        actionLabel: 'Activate your account',
        action: 'activate',
      },
      {
        number: '04.',
        title: 'Manage units, timetable & results',
        detail: 'Sign in with your registration number and password from desktop or mobile anytime.',
        actionLabel: 'Open portal sign-in',
        action: 'login',
        accent: 'emerald',
      },
    ],
  },
  {
    id: 'applicant',
    label: 'New Applicants',
    kicker: 'Admissions & Onboarding',
    heading: 'From Online Application to Your First Sign-In',
    description:
      'Submit an application in minutes, save progress using your reference number, and monitor real-time review updates from the Admissions Office before activating your student account.',
    identifierHint: 'Tracking ID: Application reference (HCA/APP/2026/001) + email, phone, or ID',
    primaryLabel: 'Start Online Application',
    primaryAction: 'apply',
    secondaryLabel: 'Track Application Status',
    secondaryAction: 'track',
    capabilities: [
      'Apply for Diploma, Certificate, and Artisan intakes online',
      'Track review stage using your application reference number',
      'Verify official provisional admission offer letter codes',
      'Activate your student portal immediately upon admission',
    ],
    steps: [
      {
        number: '01.',
        title: 'Choose programme & intake session',
        detail: 'Select your target TVET CDACC, KNEC, or KASNEB qualification and preferred learning mode.',
        actionLabel: 'Start application',
        action: 'apply',
      },
      {
        number: '02.',
        title: 'Keep your application reference safe',
        detail: 'Check your review status anytime using your reference number and email, phone, or national ID.',
        actionLabel: 'Open status tracker',
        action: 'track',
      },
      {
        number: '03.',
        title: 'Confirm & verify your admission offer',
        detail: 'Verify the authenticity and expiry date of an issued offer letter directly on this page.',
        actionLabel: 'Verify offer letter',
        action: 'track-offer',
      },
      {
        number: '04.',
        title: 'Activate student portal access',
        detail: 'Redeem the activation token issued after enrolment to set a 12+ character password.',
        actionLabel: 'Go to account activation',
        action: 'activate',
        accent: 'emerald',
      },
    ],
  },
  {
    id: 'staff',
    label: 'Lecturers & Staff',
    kicker: 'Staff & Faculty Workspace',
    heading: 'One Secure Workspace for Teaching & Operations',
    description:
      'Lecturers, registrars, finance officers, librarians, and department heads sign in through the unified gateway. Your account automatically routes you to your authorised campus tools.',
    identifierHint: 'Sign-in ID: Assigned staff number or institutional email address',
    primaryLabel: 'Sign In to Staff Portal',
    primaryAction: 'staff-login',
    secondaryLabel: 'Reset Password',
    secondaryAction: 'forgot',
    capabilities: [
      'Course delivery, attendance registers, and grade submission',
      'Admissions review, student records, and timetable management',
      'Secure examination studio, moderation, and PDF exports',
      'Finance ledger reconciliation, bursaries, and payroll workflows',
    ],
    steps: [
      {
        number: '01.',
        title: 'Account provisioned by HR or Registrar',
        detail: 'Role permissions and campus scope are assigned strictly to your institutional appointment.',
        actionLabel: 'Contact college support',
        action: 'contact',
      },
      {
        number: '02.',
        title: 'Complete first-time activation',
        detail: 'Redeem your onboarding activation token and confirm your verified institutional email.',
        actionLabel: 'Activate staff account',
        action: 'activate',
      },
      {
        number: '03.',
        title: 'Sign in with optional two-step verification',
        detail: 'Protect student and financial records with an authenticator app or email verification code.',
        actionLabel: 'Open staff sign-in',
        action: 'staff-login',
      },
      {
        number: '04.',
        title: 'Access your role-scoped dashboard',
        detail: 'You land directly on your department tools with audit-logged actions and exports.',
        actionLabel: 'Open unified sign-in',
        action: 'login',
        accent: 'emerald',
      },
    ],
  },
  {
    id: 'stakeholder',
    label: 'Parents & Alumni',
    kicker: 'Guardians, Alumni & Partners',
    heading: 'Stay Connected With Consent-Verified Records',
    description:
      'Linked parents and guardians track attendance and fee balances once student consent is granted. Alumni and employers can also verify issued certificates and transcripts using QR tokens.',
    identifierHint: 'Sign-in ID: Registered email address approved by the Registrar',
    primaryLabel: 'Sign In to Portal',
    primaryAction: 'login',
    secondaryLabel: 'Contact Admissions',
    secondaryAction: 'contact',
    capabilities: [
      'Consent-verified guardian progress and attendance summaries',
      'Alumni credential access and graduation archive updates',
      'Instant public QR verification for certificates and transcripts',
      'Industry partner attachment and placement coordination',
    ],
    steps: [
      {
        number: '01.',
        title: 'Request guardian or partner linkage',
        detail: 'Provide your contact details through the Registrar or Admissions Office.',
        actionLabel: 'Contact office',
        action: 'contact',
      },
      {
        number: '02.',
        title: 'Student consent or registry approval',
        detail: 'Student-linked accounts remain private until verified consent is recorded.',
        actionLabel: 'Verify a credential',
        action: 'verify-cert',
      },
      {
        number: '03.',
        title: 'Activate your external portal profile',
        detail: 'Open your activation email and set a secure personal password.',
        actionLabel: 'Activate account',
        action: 'activate',
      },
      {
        number: '04.',
        title: 'Review updates or verify records',
        detail: 'Sign in with your approved email to open your dedicated stakeholder workspace.',
        actionLabel: 'Open portal sign-in',
        action: 'login',
        accent: 'emerald',
      },
    ],
  },
];

interface TrackedApplication {
  applicationNumber: string;
  applicantName: string;
  programmeName: string;
  campusName: string;
  intakeName: string;
  status: string;
  offerLetterRef: string | null;
  offerExpiresAt: string | null;
  submittedAt: string;
  updatedAt: string;
}

interface VerifiedOffer {
  valid: boolean;
  offerLetterRef: string;
  applicationNumber: string | null;
  applicantName: string | null;
  programmeName: string | null;
  campusName: string | null;
  intakeName: string | null;
  status: string | null;
  offerExpiresAt: string | null;
}

interface DetectedIdentifier {
  kind: string;
  guidance: string;
  actionLabel: string;
  action: 'login' | 'staff-login' | 'track-app' | 'track-offer' | 'activate' | 'verify-cert';
}

function detectIdentifierFormat(raw: string): DetectedIdentifier | null {
  const value = raw.trim();
  if (!value) return null;
  const upper = value.toUpperCase();

  if (/^HCA\/APP\/\d{4}\/[A-Z0-9-]+$/i.test(upper)) {
    return {
      kind: 'Application Reference Number',
      guidance: 'Matches the HIGHTECH online admissions application format.',
      actionLabel: 'Track this application',
      action: 'track-app',
    };
  }
  if (/^HCA\/OFFER\/\d{4}\/[A-Z0-9-]+$/i.test(upper)) {
    return {
      kind: 'Admission Offer Reference',
      guidance: 'Matches an official provisional admission offer letter reference.',
      actionLabel: 'Verify this offer letter',
      action: 'track-offer',
    };
  }
  if (/^(HCA|HTC)\/(STU|ICT|BUS|ENG|DIP|CRT)\/\d{4}\/[A-Z0-9-]+$/i.test(upper)) {
    return {
      kind: 'Student Registration Number',
      guidance: 'Matches an official HIGHTECH student registration number.',
      actionLabel: 'Open Student Portal Sign-In',
      action: 'login',
    };
  }
  if (/^(HCA|HTC)\/(STF|LEC|ADM)\/[A-Z0-9/-]+$/i.test(upper)) {
    return {
      kind: 'Staff Identifier',
      guidance: 'Matches a HIGHTECH faculty or staff ID format.',
      actionLabel: 'Open Staff Portal Sign-In',
      action: 'staff-login',
    };
  }
  if (/^(CERT|TRN|HTE-CERT|HTE-QR|VRF)[-/][A-Z0-9-]+$/i.test(upper)) {
    return {
      kind: 'Credential or Event Serial',
      guidance: 'Looks like an issued certificate, transcript, or event pass verification code.',
      actionLabel: 'Open Credential Verification',
      action: 'verify-cert',
    };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return {
      kind: 'Email Address',
      guidance: 'Use your registered email to sign in, track an application, or reset your password.',
      actionLabel: 'Continue to Portal Sign-In',
      action: 'login',
    };
  }
  if (/^[A-Za-z0-9_-]{20,}$/.test(value)) {
    return {
      kind: 'Account Activation or Verification Token',
      guidance: 'Long token strings are typically issued for single-use account activation or QR verification.',
      actionLabel: 'Open Account Activation',
      action: 'activate',
    };
  }
  return {
    kind: 'Unrecognised Format',
    guidance:
      'Expected examples: HCA/STU/2026/001 (student), HCA/APP/2026/001 (application), HCA/OFFER/2026/001 (offer), or your registered email.',
    actionLabel: 'Try Portal Sign-In',
    action: 'login',
  };
}

function formatStatusLabel(status: string): string {
  return status
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatDateLabel(value?: string | null): string {
  if (!value) return 'Not specified';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export interface PortalAccessBannerProps {
  onNavigate: (page: string) => void;
  onOpenPortalModal: () => void;
  onSwitchToERP?: (target: string) => void;
}

export default function PortalAccessBanner({
  onNavigate,
  onOpenPortalModal,
  onSwitchToERP,
}: PortalAccessBannerProps) {
  const [audience, setAudience] = useState<PortalAudience>('student');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [drawer, setDrawer] = useState<UtilityDrawer>('none');
  const [trackMode, setTrackMode] = useState<TrackMode>('application');

  const [appRef, setAppRef] = useState('');
  const [appIdentifier, setAppIdentifier] = useState('');
  const [offerRef, setOfferRef] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedApp, setTrackedApp] = useState<TrackedApplication | null>(null);
  const [verifiedOffer, setVerifiedOffer] = useState<VerifiedOffer | null>(null);

  const [idSample, setIdSample] = useState('');

  const config = AUDIENCE_CONFIGS.find((c) => c.id === audience) ?? AUDIENCE_CONFIGS[0];
  const detected = detectIdentifierFormat(idSample);

  const goPortalTarget = (target: string, fallbackPage?: string) => {
    if (onSwitchToERP) {
      onSwitchToERP(target);
      return;
    }
    if (fallbackPage) {
      onNavigate(fallbackPage);
      return;
    }
    onOpenPortalModal();
  };

  const runAction = (action: JourneyStep['action']) => {
    switch (action) {
      case 'login':
        onOpenPortalModal();
        break;
      case 'staff-login':
        goPortalTarget('/portal/login');
        break;
      case 'apply':
        onNavigate('apply');
        break;
      case 'activate':
        goPortalTarget('activate-account');
        break;
      case 'forgot':
        goPortalTarget('/portal/forgot-password');
        break;
      case 'verify-cert':
        goPortalTarget('/verify-certificate', 'verify');
        break;
      case 'contact':
        onNavigate('contact');
        break;
      case 'track':
        setDrawer('track');
        setTrackMode('application');
        break;
      case 'track-offer':
        setDrawer('track');
        setTrackMode('offer');
        break;
    }
  };

  const toggleDrawer = (target: UtilityDrawer) => {
    setDrawer((prev) => (prev === target ? 'none' : target));
    setTrackError('');
  };

  const handleAudienceChange = (next: PortalAudience) => {
    setAudience(next);
    setActiveStepIdx(0);
  };

  const handleTrackSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setTrackError('');
    setTrackedApp(null);
    setVerifiedOffer(null);

    if (trackMode === 'application') {
      const cleanRef = appRef.trim();
      const cleanId = appIdentifier.trim();
      if (!cleanRef || !cleanId) {
        setTrackError('Enter both your application reference number and your email, phone, or national ID.');
        return;
      }
      setTrackLoading(true);
      try {
        const res = await fetch(
          `/api/admissions/public/track?ref=${encodeURIComponent(cleanRef)}&identifier=${encodeURIComponent(cleanId)}`
        );
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success || !json?.data) {
          setTrackError(json?.error || 'No matching application was found for those details.');
          return;
        }
        setTrackedApp(json.data as TrackedApplication);
      } catch {
        setTrackError('Unable to reach the Admissions tracking service right now. Please retry shortly.');
      } finally {
        setTrackLoading(false);
      }
      return;
    }

    const cleanOffer = offerRef.trim();
    if (!cleanOffer) {
      setTrackError('Enter the admission offer reference printed on your letter.');
      return;
    }
    setTrackLoading(true);
    try {
      const res = await fetch(
        `/api/admissions/public/verify-offer/${encodeURIComponent(cleanOffer)}`
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data) {
        setTrackError(json?.error || 'Could not verify that offer letter reference.');
        return;
      }
      setVerifiedOffer(json.data as VerifiedOffer);
    } catch {
      setTrackError('Unable to reach the offer verification service right now. Please retry shortly.');
    } finally {
      setTrackLoading(false);
    }
  };

  const handleDetectedAction = (item: DetectedIdentifier) => {
    const clean = idSample.trim();
    if (item.action === 'track-app') {
      setAppRef(clean);
      setTrackMode('application');
      setDrawer('track');
      return;
    }
    if (item.action === 'track-offer') {
      setOfferRef(clean);
      setTrackMode('offer');
      setDrawer('track');
      return;
    }
    if (item.action === 'staff-login') {
      goPortalTarget('/portal/login');
      return;
    }
    if (item.action === 'activate') {
      goPortalTarget('activate-account');
      return;
    }
    if (item.action === 'verify-cert') {
      goPortalTarget('/verify-certificate', 'verify');
      return;
    }
    onOpenPortalModal();
  };

  return (
    <div className="bg-gradient-to-r from-[#153b70] via-[#102b55] to-[#07162c] text-white rounded-2xl p-6 sm:p-8 shadow-xl border border-blue-900/40 relative overflow-hidden space-y-6">
      {/* Audience Role Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
        <p className="text-xs font-semibold text-amber-300">{config.kicker}</p>

        <div
          role="tablist"
          aria-label="Choose your HIGHTECH portal role"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-white/10 p-1"
        >
          {AUDIENCE_CONFIGS.map((tab) => {
            const selected = tab.id === audience;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleAudienceChange(tab.id)}
                className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  selected
                    ? 'bg-white text-[#0d2345]'
                    : 'text-blue-100 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-3.5 min-w-0">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
            {config.heading}
          </h2>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
            {config.description}
          </p>
          <p className="text-xs font-medium text-blue-200/90">{config.identifierHint}</p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => runAction(config.primaryAction)}
              className="bg-[#d92332] hover:bg-[#b81d2a] text-white min-h-[42px] px-5 py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{config.primaryLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => runAction(config.secondaryAction)}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 min-h-[42px] px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span>{config.secondaryLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-blue-100">
            <button
              type="button"
              onClick={() => runAction('activate')}
              className="hover:text-white underline underline-offset-4 py-1 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
            >
              Activate Account
            </button>
            <span aria-hidden="true" className="text-white/30">·</span>
            <button
              type="button"
              onClick={() => runAction('forgot')}
              className="hover:text-white underline underline-offset-4 py-1 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
            >
              Reset Password
            </button>
            <span aria-hidden="true" className="text-white/30">·</span>
            <button
              type="button"
              onClick={() => runAction('verify-cert')}
              className="hover:text-white underline underline-offset-4 py-1 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
            >
              Verify Certificate
            </button>
            <span aria-hidden="true" className="text-white/30">·</span>
            <button
              type="button"
              onClick={() => goPortalTarget('/verify-transcript', 'verify')}
              className="hover:text-white underline underline-offset-4 py-1 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
            >
              Verify Transcript
            </button>
          </div>
        </div>

        {/* Interactive 4-Step Portal Journey */}
        <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-white/15 pt-5 lg:pt-0 lg:pl-6 space-y-2.5 text-xs">
          <div className="font-semibold text-amber-300 text-sm">
            4-Step Portal Journey
          </div>
          <ol className="space-y-1.5">
            {config.steps.map((step, idx) => {
              const expanded = idx === activeStepIdx;
              return (
                <li
                  key={step.number}
                  className={`rounded-lg transition-colors ${
                    expanded ? 'bg-white/10' : 'hover:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setActiveStepIdx(idx)}
                    className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-lg"
                  >
                    <span className="flex items-baseline gap-2.5 min-w-0">
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          step.accent === 'emerald' ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {step.number}
                      </span>
                      <span className={expanded ? 'font-semibold text-white' : 'text-slate-200'}>
                        {step.title}
                      </span>
                    </span>
                    {expanded ? (
                      <ChevronUp size={14} className="text-blue-200 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown size={14} className="text-blue-200/70 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                  {expanded && (
                    <div className="px-3 pb-2.5 pl-9 space-y-1.5">
                      <p className="text-blue-100/90 leading-relaxed">{step.detail}</p>
                      <button
                        type="button"
                        onClick={() => runAction(step.action)}
                        className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
                      >
                        <span>{step.actionLabel}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Expandable Self-Service Tools Strip */}
      <div className="pt-4 border-t border-white/15 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={drawer === 'track'}
            onClick={() => toggleDrawer('track')}
            className={`inline-flex items-center gap-1.5 min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
              drawer === 'track'
                ? 'bg-white text-[#0d2345]'
                : 'bg-white/10 hover:bg-white/15 text-blue-100'
            }`}
          >
            <Search size={14} aria-hidden="true" />
            <span>Track Application or Offer</span>
          </button>

          <button
            type="button"
            aria-expanded={drawer === 'id-check'}
            onClick={() => toggleDrawer('id-check')}
            className={`inline-flex items-center gap-1.5 min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
              drawer === 'id-check'
                ? 'bg-white text-[#0d2345]'
                : 'bg-white/10 hover:bg-white/15 text-blue-100'
            }`}
          >
            <KeyRound size={14} aria-hidden="true" />
            <span>Check ID Format &amp; Route</span>
          </button>

          <button
            type="button"
            aria-expanded={drawer === 'support'}
            onClick={() => toggleDrawer('support')}
            className={`inline-flex items-center gap-1.5 min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
              drawer === 'support'
                ? 'bg-white text-[#0d2345]'
                : 'bg-white/10 hover:bg-white/15 text-blue-100'
            }`}
          >
            <Headphones size={14} aria-hidden="true" />
            <span>Features &amp; Support Desk</span>
          </button>
        </div>

        {/* Tool 1: Live Application & Offer Verification */}
        {drawer === 'track' && (
          <div className="pt-2 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={trackMode === 'application'}
                onClick={() => {
                  setTrackMode('application');
                  setTrackError('');
                  setVerifiedOffer(null);
                }}
                className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  trackMode === 'application'
                    ? 'bg-amber-300 text-[#0d2345]'
                    : 'bg-white/10 text-blue-100 hover:bg-white/15'
                }`}
              >
                Application Status
              </button>
              <button
                type="button"
                aria-pressed={trackMode === 'offer'}
                onClick={() => {
                  setTrackMode('offer');
                  setTrackError('');
                  setTrackedApp(null);
                }}
                className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  trackMode === 'offer'
                    ? 'bg-amber-300 text-[#0d2345]'
                    : 'bg-white/10 text-blue-100 hover:bg-white/15'
                }`}
              >
                Verify Offer Letter
              </button>
            </div>

            <form
              onSubmit={handleTrackSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              {trackMode === 'application' ? (
                <>
                  <div className="md:col-span-4 space-y-1">
                    <label htmlFor="portal-track-ref" className="block text-xs font-medium text-blue-100">
                      Application Reference
                    </label>
                    <input
                      id="portal-track-ref"
                      type="text"
                      value={appRef}
                      onChange={(e) => setAppRef(e.target.value)}
                      placeholder="HCA/APP/2026/001"
                      className="w-full min-h-[40px] rounded-lg border border-white/25 bg-[#091c38] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                    />
                  </div>
                  <div className="md:col-span-5 space-y-1">
                    <label htmlFor="portal-track-id" className="block text-xs font-medium text-blue-100">
                      Email, Phone, or National ID / Index
                    </label>
                    <input
                      id="portal-track-id"
                      type="text"
                      value={appIdentifier}
                      onChange={(e) => setAppIdentifier(e.target.value)}
                      placeholder="Enter email, phone number, or ID"
                      className="w-full min-h-[40px] rounded-lg border border-white/25 bg-[#091c38] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                    />
                  </div>
                </>
              ) : (
                <div className="md:col-span-9 space-y-1">
                  <label htmlFor="portal-offer-ref" className="block text-xs font-medium text-blue-100">
                    Offer Letter Reference
                  </label>
                  <input
                    id="portal-offer-ref"
                    type="text"
                    value={offerRef}
                    onChange={(e) => setOfferRef(e.target.value)}
                    placeholder="HCA/OFFER/2026/001"
                    className="w-full min-h-[40px] rounded-lg border border-white/25 bg-[#091c38] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  />
                </div>
              )}

              <div className="md:col-span-3">
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#E8B44A] hover:bg-[#f2c361] disabled:opacity-60 px-4 py-2 text-xs font-bold text-[#0d2345] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {trackLoading ? (
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Search size={14} aria-hidden="true" />
                  )}
                  <span>
                    {trackLoading
                      ? 'Checking...'
                      : trackMode === 'application'
                      ? 'Check Status'
                      : 'Verify Offer'}
                  </span>
                </button>
              </div>
            </form>

            {trackError && (
              <p role="alert" className="text-xs font-medium text-red-200 bg-red-950/50 border border-red-400/30 rounded-lg px-3.5 py-2.5">
                {trackError}
              </p>
            )}

            {trackedApp && (
              <div role="status" className="rounded-lg bg-white/10 px-4 py-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <UserCheck size={15} className="text-emerald-300 shrink-0" aria-hidden="true" />
                    <span>{trackedApp.applicantName}</span>
                    <span className="font-mono text-blue-200 font-medium">
                      ({trackedApp.applicationNumber})
                    </span>
                  </div>
                  <span className="font-semibold text-amber-300">
                    Status: {formatStatusLabel(trackedApp.status)}
                  </span>
                </div>
                <p className="text-blue-100">
                  {trackedApp.programmeName} · {trackedApp.campusName} · {trackedApp.intakeName}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-blue-200/85 pt-0.5">
                  <span>
                    Submitted {formatDateLabel(trackedApp.submittedAt)} · Updated{' '}
                    {formatDateLabel(trackedApp.updatedAt)}
                  </span>
                  {trackedApp.offerLetterRef && (
                    <span className="font-mono text-emerald-200">
                      Offer Ref: {trackedApp.offerLetterRef}
                    </span>
                  )}
                </div>
              </div>
            )}

            {verifiedOffer && (
              <div role="status" className="rounded-lg bg-white/10 px-4 py-3.5 space-y-1.5 text-xs">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck
                    size={15}
                    className={verifiedOffer.valid ? 'text-emerald-300' : 'text-amber-300'}
                    aria-hidden="true"
                  />
                  <span className={verifiedOffer.valid ? 'text-emerald-200' : 'text-amber-200'}>
                    {verifiedOffer.valid
                      ? 'Valid active admission offer letter'
                      : 'Offer letter is not currently active or was not found'}
                  </span>
                </div>
                {verifiedOffer.applicantName && (
                  <p className="text-blue-100">
                    {verifiedOffer.applicantName} · {verifiedOffer.programmeName} ·{' '}
                    {verifiedOffer.campusName}
                  </p>
                )}
                {verifiedOffer.offerExpiresAt && (
                  <p className="text-blue-200/85">
                    Offer valid until {formatDateLabel(verifiedOffer.offerExpiresAt)}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tool 2: Client-Side ID Format & Destination Helper */}
        {drawer === 'id-check' && (
          <div className="pt-2 space-y-3">
            <div className="max-w-xl space-y-1">
              <label htmlFor="portal-id-helper" className="block text-xs font-medium text-blue-100">
                Paste a registration number, application reference, email, or token to jump to the right page
              </label>
              <input
                id="portal-id-helper"
                type="text"
                value={idSample}
                onChange={(e) => setIdSample(e.target.value)}
                placeholder="e.g. HCA/STU/2026/001, HCA/APP/2026/001, or email address"
                className="w-full min-h-[40px] rounded-lg border border-white/25 bg-[#091c38] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              />
              <p className="text-[11px] text-blue-200/75">
                Format helper only — checks structure locally in your browser without exposing account records.
              </p>
            </div>

            {detected && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white/10 px-4 py-3 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold text-amber-300">{detected.kind}</div>
                  <p className="text-blue-100">{detected.guidance}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDetectedAction(detected)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg bg-white text-[#0d2345] hover:bg-blue-50 px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{detected.actionLabel}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tool 3: Role Capabilities & Real Support Desk Contacts */}
        {drawer === 'support' && (
          <div className="pt-2 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <div className="lg:col-span-7 space-y-2">
              <div className="font-semibold text-amber-300">
                What {config.label} can access once signed in
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-blue-100">
                {config.capabilities.map((cap) => (
                  <li key={cap} className="flex items-start gap-2">
                    <CheckCircle2
                      size={14}
                      className="text-emerald-300 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 space-y-2.5 border-t lg:border-t-0 lg:border-l border-white/15 pt-4 lg:pt-0 lg:pl-5">
              <div className="font-semibold text-amber-300">Need help signing in?</div>
              <div className="space-y-1.5 text-blue-100">
                <a
                  href={`tel:${COLLEGE_INFO.contacts.studentSupportPhone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2 hover:text-white"
                >
                  <Phone size={13} className="text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Support: {COLLEGE_INFO.contacts.studentSupportPhone}</span>
                </a>
                <a
                  href={`tel:${COLLEGE_INFO.contacts.admissionsPhone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2 hover:text-white"
                >
                  <Phone size={13} className="text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Admissions: {COLLEGE_INFO.contacts.admissionsPhone}</span>
                </a>
                <a
                  href={`mailto:${COLLEGE_INFO.contacts.supportEmail}`}
                  className="flex items-center gap-2 hover:text-white"
                >
                  <Mail size={13} className="text-amber-300 shrink-0" aria-hidden="true" />
                  <span>{COLLEGE_INFO.contacts.supportEmail}</span>
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-blue-100">
                <button
                  type="button"
                  onClick={() => onNavigate('fees')}
                  className="hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Fee Structure
                </button>
                <span aria-hidden="true" className="text-white/30">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('events-verify-ticket')}
                  className="hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Verify Event Pass
                </button>
                <span aria-hidden="true" className="text-white/30">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Contact Office
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
