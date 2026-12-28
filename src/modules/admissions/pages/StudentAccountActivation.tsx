import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

export interface StudentAccountActivationProps {
  initialToken?: string;
  onNavigateToLogin?: () => void;
  onNavigateHome?: () => void;
}

type ActivationViewState = 'CHECKING' | 'VALID' | 'INVALID' | 'ACTIVATED';

export default function StudentAccountActivation({
  initialToken,
  onNavigateToLogin,
  onNavigateHome,
}: StudentAccountActivationProps) {
  const [token, setToken] = useState<string>(initialToken ?? '');
  const [viewState, setViewState] = useState<ActivationViewState>(
    initialToken ? 'CHECKING' : 'INVALID'
  );
  const [error, setError] = useState<string | null>(
    initialToken ? null : 'This activation link is missing its security token.'
  );
  const [registrationNumber, setRegistrationNumber] = useState<string | null>(null);
  const [studentName, setStudentName] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlToken = initialToken || params.get('token') || '';
    if (params.has('token')) {
      // Remove single-use activation token from browser URL bar & history immediately
      params.delete('token');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    if (!urlToken) {
      setViewState('INVALID');
      setError('This activation link is missing its security token. Please open the full link from your email.');
      return;
    }

    setToken(urlToken);
    setViewState('CHECKING');
    setError(null);

    let active = true;
    fetch('/api/student-activation/activation/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: urlToken }),
    })
      .then((res) => res.json().catch(() => null).then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok && json?.data?.valid) {
          setRegistrationNumber(json.data.registrationNumber ?? null);
          setStudentName(json.data.studentName ?? null);
          setExpiresAt(json.data.expiresAt ?? null);
          setViewState('VALID');
        } else {
          setViewState('INVALID');
          setError(
            json?.data?.reason ||
              json?.error ||
              'This activation link is invalid or has expired.'
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setViewState('INVALID');
        setError('Unable to verify your activation link right now. Please try again.');
      });

    return () => {
      active = false;
    };
  }, [initialToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 12) {
      setError('Password must be at least 12 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/student-activation/activation/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Could not activate your account. Please review your password.');
        return;
      }
      setRegistrationNumber(json.data?.registrationNumber ?? registrationNumber);
      setPassword('');
      setConfirmPassword('');
      setViewState('ACTIVATED');
    } catch {
      setError('Network error while activating your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="bg-[#102D50] px-6 py-5 text-white">
          <div className="flex items-center gap-2 text-[#ffc400] text-[11px] font-bold uppercase tracking-wider">
            <GraduationCap size={16} />
            <span>HIGHTECH INTERNATIONAL COLLEGE</span>
          </div>
          <h1 className="mt-1 text-xl font-bold">Student Portal Account Activation</h1>
          <p className="mt-1 text-xs text-blue-100">
            Secure one-time password setup for newly admitted students.
          </p>
        </div>

        <div className="p-6 space-y-5">
          {viewState === 'CHECKING' && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#123b68]" />
              <p className="text-sm font-semibold text-slate-800">
                Verifying your activation invitation...
              </p>
              <p className="text-xs text-slate-500">This only takes a moment.</p>
            </div>
          )}

          {viewState === 'INVALID' && (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-[#B83232]"
              >
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">Activation Link Unavailable</div>
                  <p>{error || 'This activation link is invalid, already used, or expired.'}</p>
                </div>
              </div>
              <p className="text-xs text-slate-600">
                Please contact the HIGHTECH INTERNATIONAL COLLEGE Admissions Office to request a fresh activation link.
              </p>
              <div className="flex flex-wrap gap-2">
                {onNavigateToLogin && (
                  <button
                    type="button"
                    onClick={onNavigateToLogin}
                    className="rounded-xl bg-[#123b68] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#102D50]"
                  >
                    Go to Student Login
                  </button>
                )}
                {onNavigateHome && (
                  <button
                    type="button"
                    onClick={onNavigateHome}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    College Website
                  </button>
                )}
              </div>
            </div>
          )}

          {viewState === 'VALID' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1">
                {studentName && (
                  <div className="font-bold text-[#102D50] text-sm">{studentName}</div>
                )}
                {registrationNumber && (
                  <div className="text-slate-700">
                    Registration Number:{' '}
                    <span className="font-mono font-bold text-[#123b68]">{registrationNumber}</span>
                  </div>
                )}
                {expiresAt && (
                  <div className="text-[11px] text-slate-500">
                    Invitation expires: {new Date(expiresAt).toLocaleString()}
                  </div>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-[#B83232]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="activation-password"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Create Password
                </label>
                <div className="relative">
                  <input
                    id="activation-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={12}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 12 characters"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-[#123b68] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="activation-confirm-password"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Confirm Password
                </label>
                <input
                  id="activation-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={12}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#123b68] focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-[11px] text-[#102D50] space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <ShieldCheck size={14} /> Password Requirements
                </div>
                <p>
                  Use at least 12 characters including an uppercase letter, a lowercase letter, a number, and a special character.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#123b68] px-4 py-3 text-sm font-bold text-white hover:bg-[#102D50] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Activating Account...
                  </>
                ) : (
                  <>
                    <KeyRound size={16} /> Activate My Portal Account
                  </>
                )}
              </button>
            </form>
          )}

          {viewState === 'ACTIVATED' && (
            <div className="space-y-4 text-center py-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 size={28} />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#102D50]">Account Activated</h2>
                <p className="text-xs text-slate-600">
                  Your portal password has been saved securely. Please sign in to complete your personal profile and upload any remaining required documents for final enrolment.
                </p>
                {registrationNumber && (
                  <p className="pt-1 text-xs font-semibold text-slate-800">
                    Registration Number:{' '}
                    <span className="font-mono text-[#123b68]">{registrationNumber}</span>
                  </p>
                )}
              </div>
              <div className="flex justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={onNavigateToLogin}
                  className="rounded-xl bg-[#123b68] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#102D50]"
                >
                  Sign In to Student Portal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
