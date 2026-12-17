import React, { useContext, useState, type FormEvent } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  CircleHelp,
  Eye,
  EyeOff,
  Headphones,
  Loader2,
  LockKeyhole,
  Smartphone,
  UserCheck,
  UserRound,
} from 'lucide-react';
import { normalizeServerUser } from '../../auth/auth-api';
import { getUserDashboardPath } from '../../auth/auth-utils';
import { AuthContext } from '../../auth/AuthProvider';
import { auth, googleAuthProvider } from '../../lib/firebase';
import PortalAuthShell, { type AuthHighlightItem } from './PortalAuthShell';

const STUDENT_HERO_URL = new URL(
  '../../assets/images/student_library_promo_1794587291004.jpg',
  import.meta.url
).href;

const STUDENT_HIGHLIGHTS: readonly AuthHighlightItem[] = [
  {
    icon: BookOpen,
    title: 'View Results',
    description: 'Transcripts, exam timetables, and continuous assessments.',
  },
  {
    icon: CalendarCheck2,
    title: 'Register Units',
    description: 'Course registration, exam permits, and digital student ID.',
  },
  {
    icon: Headphones,
    title: 'Fees & Support',
    description: 'M-Pesa fee ledger, statements, and student help desk.',
  },
];

interface LoginResponseData {
  mfaRequired?: boolean;
  challengeToken?: string;
  methods?: ('TOTP' | 'EMAIL_OTP' | 'BACKUP_CODE')[];
  maskedEmail?: string;
  destination?: string;
  user?: {
    uid: string;
    email: string;
    registrationNumber: string | null;
    fullName: string;
    primaryRole: string;
    mustChangePassword: boolean;
    passwordChangedAt?: string | null;
    emailVerified?: boolean;
    emailVerifiedAt?: string | null;
    emailVerificationRequired?: boolean;
    requiresProfileCompletion: boolean;
    mfaEnabled: boolean;
  };
}

export interface StudentLoginPageProps {
  onSuccessRedirect?: (destination: string, userRole: string) => void;
  onNavigateForgotPassword?: () => void;
  onNavigateActivate?: () => void;
  onNavigateApply?: () => void;
  onNavigateHome?: () => void;
  onNavigatePrivacy?: () => void;
  onNavigateTerms?: () => void;
  onNavigateContact?: () => void;
  onNavigateUnifiedLogin?: () => void;
}

export default function StudentLoginPage({
  onSuccessRedirect,
  onNavigateForgotPassword,
  onNavigateActivate,
  onNavigateApply,
  onNavigateHome,
  onNavigatePrivacy,
  onNavigateTerms,
  onNavigateContact,
  onNavigateUnifiedLogin,
}: StudentLoginPageProps) {
  const authCtx = useContext(AuthContext);

  const [registrationNumber, setRegistrationNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // MFA challenge step
  const [mfaChallenge, setMfaChallenge] = useState<{
    challengeToken: string;
    maskedEmail?: string;
  } | null>(null);
  const [mfaMethod, setMfaMethod] = useState<'TOTP' | 'BACKUP_CODE' | 'EMAIL_OTP'>('TOTP');
  const [mfaCode, setMfaCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);
  const [otpNotice, setOtpNotice] = useState('');

  // Post-login forced password / profile onboarding step
  const [onboardingStep, setOnboardingStep] = useState<{
    destination: string;
    primaryRole: string;
    mustChangePassword: boolean;
    requiresProfileCompletion: boolean;
    fullName: string;
  } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');

  const completeNavigation = async (data: LoginResponseData) => {
    const normalized = data.user
      ? normalizeServerUser({
          ...data.user,
          destination: data.destination,
        })
      : null;

    if (normalized && authCtx?.setAuthenticatedUser) {
      authCtx.setAuthenticatedUser(normalized);
    }

    const refreshed = authCtx?.refreshSession ? await authCtx.refreshSession() : null;
    const resolvedUser = refreshed ?? normalized;
    const role = resolvedUser?.primaryRole || data.user?.primaryRole || 'STUDENT';
    const dest = resolvedUser
      ? getUserDashboardPath(resolvedUser)
      : data.destination || '/portal/student';

    if (resolvedUser?.mustChangePassword || resolvedUser?.requiresProfileCompletion) {
      setOnboardingStep({
        destination: dest,
        primaryRole: role,
        mustChangePassword: Boolean(resolvedUser.mustChangePassword),
        requiresProfileCompletion: Boolean(resolvedUser.requiresProfileCompletion),
        fullName: resolvedUser.fullName,
      });
      return;
    }

    onSuccessRedirect?.(dest, role);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    const cleanReg = registrationNumber.trim().toUpperCase();
    if (!cleanReg || !password) {
      setError('Please enter your registration number and password.');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: cleanReg,
          password,
          rememberMe: false,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Invalid registration number or password.');
        return;
      }

      const data = json.data as LoginResponseData;
      if (data.mfaRequired && data.challengeToken) {
        setMfaChallenge({
          challengeToken: data.challengeToken,
          maskedEmail: data.maskedEmail,
        });
        setMfaCode('');
        return;
      }

      await completeNavigation(data);
    } catch {
      setError('Network error while connecting to the HIGHTECH COLLEGE authentication service.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    try {
      setLoading(true);
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/firebase', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ idToken }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Google Sign-In verification failed.');
        return;
      }
      await completeNavigation(json.data as LoginResponseData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google Sign-In was cancelled or could not be completed.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!mfaChallenge) return;
    setError('');
    try {
      setLoading(true);
      const res = await fetch('/api/mfa/verify', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: mfaChallenge.challengeToken,
          code: mfaCode,
          method: mfaMethod,
          trustDevice,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Verification failed.');
        return;
      }
      await completeNavigation(json.data as LoginResponseData);
    } catch {
      setError('Failed to verify MFA challenge.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestEmailOtp = async () => {
    if (!mfaChallenge) return;
    setOtpNotice('');
    setError('');
    try {
      const res = await fetch('/api/mfa/email-otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken: mfaChallenge.challengeToken }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setOtpNotice(json.data.message);
      } else {
        setError(json?.error || 'Could not dispatch email OTP.');
      }
    } catch {
      setError('Unable to send email verification code right now.');
    }
  };

  const handleCompleteOnboarding = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!onboardingStep) return;
    setError('');
    try {
      setLoading(true);
      if (onboardingStep.mustChangePassword) {
        if (newPassword !== confirmNewPassword) {
          setError('New passwords do not match.');
          return;
        }
        const passRes = await fetch('/api/auth/password/change', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentPassword: password, newPassword }),
        });
        const passJson = await passRes.json().catch(() => null);
        if (!passRes.ok || !passJson?.success) {
          setError(passJson?.error || 'Password update failed.');
          return;
        }
      }

      if (onboardingStep.requiresProfileCompletion) {
        const profRes = await fetch('/api/auth/complete-profile', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber, address }),
        });
        const profJson = await profRes.json().catch(() => null);
        if (!profRes.ok || !profJson?.success) {
          setError(profJson?.error || 'Profile update failed.');
          return;
        }
      }

      onSuccessRedirect?.(onboardingStep.destination, onboardingStep.primaryRole);
    } finally {
      setLoading(false);
    }
  };

  const formTitle = mfaChallenge
    ? 'Two-Step Verification'
    : onboardingStep
    ? 'Finish Student Setup'
    : 'Student Login';

  const formSubtitle = mfaChallenge
    ? `Confirm your identity${mfaChallenge.maskedEmail ? ` (${mfaChallenge.maskedEmail})` : ''}.`
    : onboardingStep
    ? `Welcome, ${onboardingStep.fullName}. Complete setup to continue.`
    : 'Enter your registration number and password to continue.';

  const fieldShell =
    'flex min-h-[44px] items-center gap-2.5 rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] px-3 transition focus-within:border-[var(--ht-accent)] focus-within:ring-2 focus-within:ring-[var(--ht-accent)]/20';
  const fieldInput =
    'w-full bg-transparent text-sm text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] focus:outline-none';
  const plainInput =
    'min-h-[42px] w-full rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] px-3.5 text-sm text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] focus:border-[var(--ht-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--ht-accent)]/20';
  const primaryBtn =
    'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0c2340] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14335a] dark:bg-[var(--ht-accent)] dark:hover:bg-[var(--ht-accent-hover)] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <PortalAuthShell
      portalHeading="Student Portal"
      portalSubtitle="24/7 academic self-service for unit registration, verified results, exam permits, and your M-Pesa fee ledger."
      highlights={STUDENT_HIGHLIGHTS}
      accreditation="TVETA · KNEC · CDACC · ICDL"
      heroImageUrl={STUDENT_HERO_URL}
      ariaLabel="Student Portal Login"
      activeMode="student"
      onSwitchMode={onNavigateUnifiedLogin}
      formTitle={formTitle}
      formSubtitle={formSubtitle}
      error={error}
      notice={otpNotice}
      topActionLabel={onNavigateUnifiedLogin ? 'Staff & Unified Portal' : undefined}
      onTopAction={onNavigateUnifiedLogin}
      onNavigateHome={onNavigateHome}
      onNavigatePrivacy={onNavigatePrivacy}
      onNavigateTerms={onNavigateTerms}
      onNavigateContact={onNavigateContact}
    >
      {!mfaChallenge && !onboardingStep && (
        <>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="student-reg-number"
                className="mb-1.5 block text-xs font-semibold text-[var(--ht-text)]"
              >
                Registration Number
              </label>
              <div className={fieldShell}>
                <UserRound className="h-4 w-4 shrink-0 text-[var(--ht-text-subtle)]" aria-hidden="true" />
                <input
                  id="student-reg-number"
                  type="text"
                  placeholder="HCA/STU/YYYY/NNNN"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  autoComplete="username"
                  required
                  disabled={loading}
                  className={fieldInput}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="student-password"
                  className="text-xs font-semibold text-[var(--ht-text)]"
                >
                  Password or PIN
                </label>
                <button
                  type="button"
                  onClick={onNavigateForgotPassword}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ht-accent-text)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Forgot Password?</span>
                </button>
              </div>
              <div className={fieldShell}>
                <LockKeyhole className="h-4 w-4 shrink-0 text-[var(--ht-text-subtle)]" aria-hidden="true" />
                <input
                  id="student-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password or PIN"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  className={fieldInput}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ht-text-subtle)] transition hover:bg-[var(--ht-surface-subtle)] hover:text-[var(--ht-text)] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className={primaryBtn}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-[var(--ht-text-subtle)]">
            <span className="h-px flex-1 bg-[var(--ht-border)]" />
            <span>or continue with</span>
            <span className="h-px flex-1 bg-[var(--ht-border)]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--ht-text)] transition hover:bg-[var(--ht-surface-muted)] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z"
              />
              <path
                fill="#34A853"
                d="M3.2 7.3l3.2 2.3C7.2 7.4 9.4 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 8.1 2 4.8 4.2 3.2 7.3z"
              />
              <path
                fill="#FBBC05"
                d="M12 22c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.6-1.8 1-3.3 1-2.5 0-4.7-1.7-5.5-4.1l-3.2 2.5C4.9 19.8 8.2 22 12 22z"
              />
              <path
                fill="#4285F4"
                d="M21.6 12.2c0-.7-.1-1.2-.2-2H12v3.9h5.4c-.3 1.3-1.1 2.4-2.1 3.1l2.9 2.4c1.7-1.6 2.7-4 2.7-7.4z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[var(--ht-border)] text-xs text-[var(--ht-text-muted)]">
            <button
              type="button"
              onClick={onNavigateActivate}
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--ht-text)] hover:text-[var(--ht-accent-text)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Activate Account</span>
            </button>

            {onNavigateApply && (
              <span className="text-[var(--ht-text-subtle)]">
                New applicant?{' '}
                <button
                  type="button"
                  onClick={onNavigateApply}
                  className="font-semibold text-[var(--ht-accent-text)] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Apply Online
                </button>
              </span>
            )}
          </div>
        </>
      )}

      {mfaChallenge && (
        <form onSubmit={handleMfaSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[var(--ht-surface-subtle)] p-1 border border-[var(--ht-border)]">
            {(
              [
                ['TOTP', 'Authenticator'],
                ['EMAIL_OTP', 'Email OTP'],
                ['BACKUP_CODE', 'Backup Code'],
              ] as const
            ).map(([codeKey, label]) => (
              <button
                key={codeKey}
                type="button"
                onClick={() => setMfaMethod(codeKey)}
                className={`min-h-[34px] rounded-md px-2 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  mfaMethod === codeKey
                    ? 'bg-[var(--ht-surface)] text-[var(--ht-text)] border border-[var(--ht-border)] shadow-xs'
                    : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {mfaMethod === 'EMAIL_OTP' && (
            <button
              type="button"
              onClick={handleRequestEmailOtp}
              className="min-h-[38px] w-full rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-accent-soft)] text-xs font-semibold text-[var(--ht-accent-text)] hover:opacity-90 whitespace-nowrap cursor-pointer"
            >
              Send One-Time Code to My Email
            </button>
          )}

          <div>
            <label htmlFor="student-mfa-code" className="mb-1.5 block text-xs font-semibold text-[var(--ht-text)]">
              Verification Code
            </label>
            <div className={fieldShell}>
              <Smartphone className="h-4 w-4 text-[var(--ht-text-subtle)] shrink-0" aria-hidden="true" />
              <input
                id="student-mfa-code"
                type="text"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="Enter 6-digit code"
                className="w-full bg-transparent text-sm font-mono tracking-widest text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ht-text-muted)]">
            <input
              type="checkbox"
              checked={trustDevice}
              onChange={(e) => setTrustDevice(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--ht-border-strong)] accent-[#1463a6]"
            />
            <span>Trust this browser for 30 days</span>
          </label>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setMfaChallenge(null)}
              className="min-h-[44px] rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] px-4 text-xs font-semibold text-[var(--ht-text)] hover:bg-[var(--ht-surface-muted)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Back
            </button>
            <button type="submit" disabled={loading} className={`${primaryBtn} flex-1`}>
              {loading ? 'Verifying...' : 'Verify & Open Student Portal'}
            </button>
          </div>
        </form>
      )}

      {onboardingStep && (
        <form onSubmit={handleCompleteOnboarding} className="space-y-4">
          {onboardingStep.mustChangePassword && (
            <>
              <div>
                <label htmlFor="student-new-pass" className="mb-1.5 block text-xs font-semibold text-[var(--ht-text)]">
                  New Portal Password
                </label>
                <input
                  id="student-new-pass"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={plainInput}
                />
              </div>
              <div>
                <label htmlFor="student-confirm-pass" className="mb-1.5 block text-xs font-semibold text-[var(--ht-text)]">
                  Confirm Password
                </label>
                <input
                  id="student-confirm-pass"
                  type="password"
                  required
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className={plainInput}
                />
              </div>
            </>
          )}

          {onboardingStep.requiresProfileCompletion && (
            <>
              <div>
                <label htmlFor="student-phone" className="mb-1.5 block text-xs font-semibold text-[var(--ht-text)]">
                  Mobile Phone
                </label>
                <input
                  id="student-phone"
                  type="tel"
                  required
                  placeholder="+254 7XX XXX XXX"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className={plainInput}
                />
              </div>
              <div>
                <label htmlFor="student-address" className="mb-1.5 block text-xs font-semibold text-[var(--ht-text)]">
                  Residential / Campus Address
                </label>
                <input
                  id="student-address"
                  type="text"
                  required
                  placeholder="Kitengela / Nairobi"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={plainInput}
                />
              </div>
            </>
          )}

          <button type="submit" disabled={loading} className={primaryBtn}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? 'Saving...' : 'Complete Setup & Enter Portal'}</span>
          </button>
        </form>
      )}
    </PortalAuthShell>
  );
}
