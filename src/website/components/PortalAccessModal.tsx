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
import { COLLEGE_BRAND_NAME, COLLEGE_LOGO_ALT, COLLEGE_LOGO_SRC } from "../../config/branding";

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
        className="relative w-full max-w-3xl max-h-[94vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-700 grid md:grid-cols-5"
      >
        <button
          type="button"
          aria-label="Close sign-in"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 md:text-slate-300 md:hover:bg-white/10 md:hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand panel */}
        <aside className="hidden md:flex md:col-span-2 flex-col justify-between bg-[#0f274a] text-white p-7">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white px-2.5 py-1.5 shadow-md shrink-0">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt={COLLEGE_LOGO_ALT}
                  width={385}
                  height={208}
                  className="h-10 w-auto max-w-[88px] object-contain"
                  decoding="async"
                />
              </div>
              <span className="text-sm font-black tracking-tight text-white">
                {COLLEGE_BRAND_NAME}
              </span>
            </div>
            <div>
              <h2 className="text-xl font-extrabold leading-tight">One sign-in for the whole college</h2>
              <p className="text-xs text-blue-200 mt-2 leading-relaxed">
                Use the account the college gave you. You will be taken straight to your own portal.
              </p>
            </div>
            <ul className="space-y-3">
              {WHO_CAN_SIGN_IN.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="mt-0.5 w-7 h-7 shrink-0 rounded-lg bg-white/10 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-blue-100" />
                  </span>
                  <span className="text-xs leading-snug">
                    <strong className="block text-white">{title}</strong>
                    <span className="text-blue-200">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="flex items-center gap-2 text-[11px] text-blue-200 pt-6">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            Protected sign-in with optional two-step verification.
          </p>
        </aside>

        {/* Form panel */}
        <section className="md:col-span-3 p-6 sm:p-8">
          <h3 id="signin-title" className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Sign in
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Welcome back. Enter your details to continue.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="signin-id" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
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
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#1769AA] focus:border-[#1769AA]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="signin-pw" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => go("/portal/forgot-password")}
                  className="text-xs font-semibold text-[#1769AA] dark:text-blue-300 hover:underline"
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
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 pl-3.5 pr-11 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#1769AA] focus:border-[#1769AA]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div aria-live="polite">
              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#153b70] hover:bg-[#0f274a] disabled:opacity-60 text-white py-2.5 text-sm font-bold transition"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LockKeyhole className="w-4 h-4" />}
              <span>{busy ? "Signing in…" : "Sign in"}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
            <p>
              First-time setup or Super Admin login?{" "}
              <button type="button" onClick={() => go("portal-login")} className="font-bold text-[#1769AA] dark:text-blue-300 hover:underline">
                Open full portal sign-in
              </button>
            </p>
            <p>
              Got an activation invitation?{" "}
              <button type="button" onClick={() => go("activate-account")} className="font-bold text-[#1769AA] dark:text-blue-300 hover:underline">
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
                className="inline-flex items-center gap-1 font-bold text-[#1769AA] dark:text-blue-300 hover:underline"
              >
                Apply online <ArrowRight className="w-3 h-3" />
              </button>
            </p>
            <p className="text-[11px] text-slate-400">
              Having trouble? Contact the ICT help desk or the admissions office. Never share your password with anyone.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
