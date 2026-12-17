import React, { useContext, useEffect, useRef, useState } from "react";
import {
  X,
  Eye,
  EyeOff,
  Loader2,
  GraduationCap,
  ShieldCheck,
  Users,
  BriefcaseBusiness,
  Handshake,
  LockKeyhole,
  ArrowRight,
} from "lucide-react";
import { AuthContext } from "../../auth/AuthProvider";
import { getUserDashboardPath } from "../../auth/auth-utils";
import {
  COLLEGE_BRAND_NAME,
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from "../../config/branding";

interface PortalAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Kept for compatibility with existing callers; sign-in decides the destination from the account itself. */
  onLaunchStudentDashboard?: () => void;
  onSwitchToERP: (target: string) => void;
  onNavigateToApply: () => void;
}

const WHO_CAN_SIGN_IN = [
  { icon: GraduationCap, title: "Students", text: "Courses, timetable, fees, exams and results" },
  { icon: BriefcaseBusiness, title: "Lecturers & staff", text: "Teaching, administration and operations" },
  { icon: Users, title: "Parents & alumni", text: "Progress updates, requests and records" },
  { icon: Handshake, title: "Partners & employers", text: "Placements, deliverables and reports" },
];

/**
 * One sign-in for everyone. The server decides where each account goes (student, staff,
 * parent, alumni, partner...), so the website never lists internal portals.
 * There are no demo accounts or preview shortcuts here.
 */
export default function PortalAccessModal({
  isOpen,
  onClose,
  onSwitchToERP,
  onNavigateToApply,
}: PortalAccessModalProps) {
  const authCtx = useContext(AuthContext);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const idRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    const t = window.setTimeout(() => idRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const go = (target: string) => {
    onClose();
    onSwitchToERP(target);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!identifier.trim() || !password) {
      setError("Enter your registration number, staff ID or email, and your password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password, rememberMe: false }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || "We could not sign you in. Check your details and try again.");
        return;
      }
      const data = json.data as { mfaRequired?: boolean; destination?: string };
      if (data.mfaRequired) {
        // Second-step verification lives on the secure sign-in page.
        go("portal-login");
        return;
      }
      const user = authCtx ? await authCtx.refreshSession() : null;
      const destination = user ? getUserDashboardPath(user) : data.destination || "/portal/staff";
      setPassword("");
      go(destination);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071426]/70 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
        className="relative w-full max-w-3xl max-h-[94vh] overflow-y-auto rounded-xl bg-[var(--ht-surface)] text-[var(--ht-text)] shadow-2xl border border-[var(--ht-border)] grid md:grid-cols-5"
      >
        <button
          type="button"
          aria-label="Close sign-in"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Brand panel */}
        <aside className="hidden md:flex md:col-span-2 flex-col justify-between bg-[#0c2340] text-white p-7 border-r border-white/10">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-white px-2 py-1.5 shrink-0">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt={COLLEGE_LOGO_ALT}
                  width={COLLEGE_LOGO_WIDTH}
                  height={COLLEGE_LOGO_HEIGHT}
                  className="h-9 w-auto max-w-[60px] object-contain"
                  decoding="async"
                />
              </div>
              <span className="font-display text-sm font-bold tracking-tight text-white">
                {COLLEGE_BRAND_NAME}
              </span>
            </div>
            <div>
              <h2 className="font-display text-xl font-bold leading-snug tracking-tight text-balance">
                One sign-in for the whole college
              </h2>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                Use the account the college gave you. You will be taken straight to your own portal.
              </p>
            </div>
            <ul className="space-y-3.5 pt-2 border-t border-white/12">
              {WHO_CAN_SIGN_IN.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-2.5">
                  <Icon className="w-4 h-4 text-[#e5ba63] mt-0.5 shrink-0" aria-hidden="true" />
                  <span className="text-xs leading-snug">
                    <strong className="block font-semibold text-white">{title}</strong>
                    <span className="text-slate-300/85">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="flex items-center gap-2 text-[11px] text-slate-300 pt-6 border-t border-white/10 mt-6">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            Protected sign-in with optional two-step verification.
          </p>
        </aside>

        {/* Form panel */}
        <section className="md:col-span-3 p-6 sm:p-8 bg-[var(--ht-surface)]">
          <div className="mb-5 flex items-center gap-2.5 md:hidden">
            <div className="rounded-lg bg-white border border-[var(--ht-border)] px-2 py-1 shrink-0">
              <img
                src={COLLEGE_LOGO_SRC}
                alt={COLLEGE_LOGO_ALT}
                width={COLLEGE_LOGO_WIDTH}
                height={COLLEGE_LOGO_HEIGHT}
                className="h-8 w-auto max-w-[54px] object-contain"
                decoding="async"
              />
            </div>
            <span className="font-display text-sm font-bold tracking-tight text-[var(--ht-text)]">
              {COLLEGE_BRAND_NAME}
            </span>
          </div>
          <h3 id="signin-title" className="font-display text-2xl font-bold tracking-tight text-[var(--ht-text)] pr-8">
            Sign in
          </h3>
          <p className="text-sm text-[var(--ht-text-muted)] mt-1">
            Welcome back. Enter your details to continue.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="signin-id" className="block text-xs font-semibold text-[var(--ht-text)] mb-1.5">
                Registration number, staff ID or email
              </label>
              <input
                id="signin-id"
                ref={idRef}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="e.g. HCA/STU/2026/0142 or name@hitech.ac.ke"
                className="w-full min-h-[42px] rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] px-3.5 py-2 text-sm text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] outline-none focus:ring-2 focus:ring-[var(--ht-accent)]/25 focus:border-[var(--ht-accent)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="signin-pw" className="block text-xs font-semibold text-[var(--ht-text)]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => go("/portal/forgot-password")}
                  className="text-xs font-semibold text-[var(--ht-accent-text)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="signin-pw"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full min-h-[42px] rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] pl-3.5 pr-11 py-2 text-sm text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] outline-none focus:ring-2 focus:ring-[var(--ht-accent)]/25 focus:border-[var(--ht-accent)]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 px-3 text-[var(--ht-text-subtle)] hover:text-[var(--ht-text)] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div aria-live="polite">
              {error && (
                <p role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-[var(--ht-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--ht-danger)]">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#0c2340] hover:bg-[#14335a] dark:bg-[var(--ht-accent)] dark:hover:bg-[var(--ht-accent-hover)] disabled:opacity-60 text-white py-2.5 px-4 text-sm font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LockKeyhole className="w-4 h-4" />}
              <span>{busy ? "Signing in…" : "Sign in"}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[var(--ht-border)] space-y-2 text-xs text-[var(--ht-text-muted)]">
            <p>
              First-time setup or Google Workspace?{" "}
              <button type="button" onClick={() => go("portal-login")} className="font-semibold text-[var(--ht-accent-text)] hover:underline cursor-pointer">
                Open full portal sign-in
              </button>
            </p>
            <p>
              Got an activation invitation?{" "}
              <button type="button" onClick={() => go("activate-account")} className="font-semibold text-[var(--ht-accent-text)] hover:underline cursor-pointer">
                Activate your account
              </button>
            </p>
            <p>
              Not yet admitted?{" "}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToApply();
                }}
                className="inline-flex items-center gap-1 font-semibold text-[var(--ht-accent-text)] hover:underline cursor-pointer"
              >
                Apply online <ArrowRight className="w-3 h-3" />
              </button>
            </p>
            <p className="text-[11px] text-[var(--ht-text-subtle)] pt-1">
              Having trouble? Contact the ICT help desk or the admissions office. Never share your password.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
