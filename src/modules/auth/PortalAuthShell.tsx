import React, { type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Moon,
  ShieldCheck,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import {
  COLLEGE_BRAND_NAME,
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../config/branding';
import { useTheme } from '../../context/ThemeContext';

const DEFAULT_CAMPUS_BG_URL = new URL(
  '../../assets/images/hitech_innovation_campus_1794981896251.jpg',
  import.meta.url
).href;

export interface AuthHighlightItem {
  icon: LucideIcon;
  title: string;
  description: string;
}

export interface PortalAuthShellProps {
  /** Primary portal section title rendered in the editorial showcase pane (e.g. "Integrated Digital Portal"). */
  portalHeading: string;
  /** Concise single-sentence subtitle under the headline. */
  portalSubtitle: string;
  /** Three short institutional capability highlights shown on desktop. */
  highlights: readonly AuthHighlightItem[];
  /** Quiet accreditation strip separated by middots. */
  accreditation: string;
  /** Optional custom hero image URL; defaults to the main HIGHTECH campus photo. */
  heroImageUrl?: string;
  /** Accessible label for the sign-in landmark region. */
  ariaLabel: string;
  /** Active portal entry mode for the segmented switcher. */
  activeMode: 'unified' | 'student';
  /** Optional handler to switch to the companion sign-in view. */
  onSwitchMode?: () => void;
  /** Form heading above the inputs (e.g. "Portal Login" or "Student Login"). */
  formTitle: string;
  /** Form subtitle above the inputs. */
  formSubtitle: string;
  /** Inline error message. */
  error?: string;
  /** Inline status/info notice (e.g. OTP sent). */
  notice?: string;
  /** Optional primary top-right utility action (e.g. Apply Online). */
  topActionLabel?: string;
  onTopAction?: () => void;
  onNavigateHome?: () => void;
  onNavigatePrivacy?: () => void;
  onNavigateTerms?: () => void;
  onNavigateContact?: () => void;
  children: ReactNode;
}

/**
 * Shared architectural split-screen authentication shell used by both
 * the Integrated Digital Portal and the Student Portal sign-in flows.
 */
export default function PortalAuthShell({
  portalHeading,
  portalSubtitle,
  highlights,
  accreditation,
  heroImageUrl = DEFAULT_CAMPUS_BG_URL,
  ariaLabel,
  activeMode,
  onSwitchMode,
  formTitle,
  formSubtitle,
  error,
  notice,
  topActionLabel,
  onTopAction,
  onNavigateHome,
  onNavigatePrivacy,
  onNavigateTerms,
  onNavigateContact,
  children,
}: PortalAuthShellProps) {
  const { theme, toggleTheme } = useTheme();
  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_0.9fr] bg-[var(--ht-surface)] text-[var(--ht-text)] overflow-x-hidden">
      {/* Left Architectural Showcase Pane */}
      <aside className="relative flex flex-col justify-between bg-[#0c2340] text-white px-6 py-7 sm:px-10 sm:py-9 lg:sticky lg:top-0 lg:h-screen lg:px-12 lg:py-10 overflow-hidden">
        <img
          src={heroImageUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071426]/95 via-[#0c2340]/80 to-[#071426]/70"
        />

        {/* Top Bar on Showcase */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          {onNavigateHome ? (
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-slate-100 backdrop-blur-xs transition hover:bg-white/15 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Website</span>
            </button>
          ) : (
            <span />
          )}

          {/* Mobile-only theme & quick link */}
          <div className="flex items-center gap-2 lg:hidden">
            {topActionLabel && onTopAction && (
              <button
                type="button"
                onClick={onTopAction}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-xs transition hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{topActionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-100 transition hover:bg-white/20 shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <span className="hidden lg:inline-block text-xs font-medium text-slate-300/90 whitespace-nowrap">
            Nairobi · Kitengela, Kenya
          </span>
        </div>

        {/* Center-Lower Brand Lockup & Editorial Headline */}
        <div className="relative z-10 mt-8 lg:mt-auto lg:mb-10 max-w-xl">
          <div className="flex items-center gap-3.5">
            <div className="rounded-lg bg-white px-2.5 py-1.5 shrink-0">
              <img
                src={COLLEGE_LOGO_SRC}
                alt={COLLEGE_LOGO_ALT}
                width={COLLEGE_LOGO_WIDTH}
                height={COLLEGE_LOGO_HEIGHT}
                className="h-10 sm:h-11 w-auto max-w-[74px] object-contain"
                decoding="async"
              />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-base font-bold tracking-tight text-white leading-tight">
                {COLLEGE_BRAND_NAME}
              </div>
              <p className="text-xs text-slate-300/90 mt-0.5 leading-snug">
                Excellence in Technology, Skills &amp; Innovation
              </p>
            </div>
          </div>

          <h1 className="mt-6 lg:mt-8 font-display text-2xl sm:text-3xl lg:text-[2.45rem] font-bold leading-[1.1] tracking-tight text-white text-balance">
            {portalHeading}
          </h1>
          <p className="mt-3 text-sm sm:text-[0.95rem] text-slate-200/88 leading-relaxed max-w-md">
            {portalSubtitle}
          </p>

          {/* Desktop 3-Column Typographic Capability Row */}
          <dl className="hidden lg:grid grid-cols-3 gap-6 mt-10 pt-6 border-t border-white/15">
            {highlights.map(({ icon: Icon, title, description }) => (
              <div key={title} className="min-w-0">
                <Icon className="h-4 w-4 text-[#e5ba63] mb-2.5" aria-hidden="true" />
                <dt className="font-display text-xs font-semibold text-white leading-snug">
                  {title}
                </dt>
                <dd className="mt-1 text-[11px] text-slate-300/80 leading-relaxed">
                  {description}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Quiet Accreditation Strip (Desktop) */}
        <div className="relative z-10 hidden lg:flex items-center justify-between gap-4 pt-5 border-t border-white/12 text-[11px] font-medium text-slate-300/85">
          <span>{accreditation}</span>
          <span className="inline-flex items-center gap-1.5 text-slate-200 shrink-0">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Encrypted session
          </span>
        </div>
      </aside>

      {/* Right Authentication Pane */}
      <main
        aria-label={ariaLabel}
        className="flex flex-col justify-between bg-[var(--ht-surface)] text-[var(--ht-text)] px-6 py-6 sm:px-10 lg:px-14 xl:px-16"
      >
        {/* Desktop Utility Row */}
        <div className="hidden lg:flex items-center justify-end gap-2.5">
          {topActionLabel && onTopAction && (
            <button
              type="button"
              onClick={onTopAction}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ht-text)] transition hover:bg-[var(--ht-surface-muted)] hover:border-[var(--ht-border-strong)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{topActionLabel}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--ht-text-subtle)]" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] text-[var(--ht-text-muted)] transition hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)] shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Centered Form Column */}
        <div className="mx-auto my-auto w-full max-w-[416px] py-6 lg:py-10">
          {onSwitchMode && (
            <div
              role="tablist"
              aria-label="Choose sign-in portal"
              className="mb-7 grid grid-cols-2 rounded-lg bg-[var(--ht-surface-subtle)] p-1 border border-[var(--ht-border)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'unified'}
                onClick={activeMode === 'student' ? onSwitchMode : undefined}
                className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  activeMode === 'unified'
                    ? 'bg-[var(--ht-surface)] text-[var(--ht-text)] border border-[var(--ht-border)] shadow-xs'
                    : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] border border-transparent'
                }`}
              >
                Staff &amp; Unified
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'student'}
                onClick={activeMode === 'unified' ? onSwitchMode : undefined}
                className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  activeMode === 'student'
                    ? 'bg-[var(--ht-surface)] text-[var(--ht-text)] border border-[var(--ht-border)] shadow-xs'
                    : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] border border-transparent'
                }`}
              >
                Student Portal
              </button>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl sm:text-[1.65rem] font-bold tracking-tight text-[var(--ht-text)] leading-tight">
              {formTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ht-text-muted)] leading-relaxed">
              {formSubtitle}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 dark:border-red-900/60 bg-[var(--ht-danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--ht-danger)] leading-relaxed"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mt-5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-[var(--ht-success-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--ht-success)] leading-relaxed"
            >
              {notice}
            </div>
          )}

          <div className="mt-6">{children}</div>
        </div>

        {/* Quiet Legal Footer */}
        <footer className="border-t border-[var(--ht-border)] pt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px] text-[var(--ht-text-subtle)]">
          <span className="tabular-nums">© {currentYear} {COLLEGE_BRAND_NAME}</span>

          <nav aria-label="Portal legal links" className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {onNavigatePrivacy && (
              <button
                type="button"
                onClick={onNavigatePrivacy}
                className="hover:text-[var(--ht-text)] hover:underline whitespace-nowrap cursor-pointer"
              >
                Privacy Policy
              </button>
            )}
            {onNavigatePrivacy && onNavigateTerms && (
              <span aria-hidden="true">·</span>
            )}
            {onNavigateTerms && (
              <button
                type="button"
                onClick={onNavigateTerms}
                className="hover:text-[var(--ht-text)] hover:underline whitespace-nowrap cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
            )}
            {(onNavigatePrivacy || onNavigateTerms) && onNavigateContact && (
              <span aria-hidden="true">·</span>
            )}
            {onNavigateContact && (
              <button
                type="button"
                onClick={onNavigateContact}
                className="hover:text-[var(--ht-text)] hover:underline whitespace-nowrap cursor-pointer"
              >
                Contact Us
              </button>
            )}
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--ht-text-muted)] ml-1 whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Secure Portal</span>
            </span>
          </nav>
        </footer>
      </main>
    </div>
  );
}
