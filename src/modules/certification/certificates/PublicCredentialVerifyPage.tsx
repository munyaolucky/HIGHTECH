import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  FileText,
  Lock,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../../config/branding';
import { formatNairobiDateTime } from '../../college-events/countdown/countdown.engine';
import {
  CERTIFICATE_TYPE_LABELS,
  type PublicCertificateVerificationResult,
} from './certificate.types';
import { certificatesApi } from './certificates.api';
import type { PublicTranscriptVerificationResult } from '../../academics/transcripts/transcript.types';
import { transcriptsApi } from '../../academics/transcripts/transcripts.api';

export type CredentialKind = 'certificate' | 'transcript';

export interface PublicCredentialVerifyPageProps {
  kind?: CredentialKind;
  initialToken?: string;
  onBack?: () => void;
  onOpenLegacyVerify?: () => void;
  embedded?: boolean;
}

type VerificationOutcome =
  | { kind: 'certificate'; result: PublicCertificateVerificationResult }
  | { kind: 'transcript'; result: PublicTranscriptVerificationResult };

function extractTokenInput(raw: string): { token: string; detectedKind?: CredentialKind } {
  const trimmed = raw.trim();
  if (!trimmed) return { token: '' };
  const certMatch = trimmed.match(/\/verify-certificate\/([^/?#]+)/i);
  if (certMatch?.[1]) {
    return { token: decodeURIComponent(certMatch[1]), detectedKind: 'certificate' };
  }
  const trnMatch = trimmed.match(/\/verify-transcript\/([^/?#]+)/i);
  if (trnMatch?.[1]) {
    return { token: decodeURIComponent(trnMatch[1]), detectedKind: 'transcript' };
  }
  return { token: trimmed };
}

function formatDateSafe(value?: string | null): string | null {
  if (!value) return null;
  try {
    return formatNairobiDateTime(value, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return value;
  }
}

export function PublicCredentialVerifyPage({
  kind = 'certificate',
  initialToken = '',
  onBack,
  onOpenLegacyVerify,
  embedded = false,
}: PublicCredentialVerifyPageProps) {
  const [activeKind, setActiveKind] = useState<CredentialKind>(kind);
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<VerificationOutcome | null>(null);

  useEffect(() => {
    setActiveKind(kind);
  }, [kind]);

  const runVerification = useCallback(async (targetKind: CredentialKind, rawToken: string) => {
    const cleaned = rawToken.trim();
    if (!cleaned) {
      setError('Enter or paste a verification token from the issued QR code.');
      setOutcome(null);
      return;
    }
    setLoading(true);
    setError(null);
    setOutcome(null);
    try {
      if (targetKind === 'certificate') {
        const result = await certificatesApi.verifyPublic(cleaned);
        setOutcome({ kind: 'certificate', result });
      } else {
        const result = await transcriptsApi.verifyPublic(cleaned);
        setOutcome({ kind: 'transcript', result });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete verification right now. Please try again shortly.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (initialToken && initialToken.trim().length > 0) {
      setTokenInput(initialToken.trim());
      void runVerification(kind, initialToken.trim());
    }
  }, [initialToken, kind, runVerification]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { token, detectedKind } = extractTokenInput(tokenInput);
    const resolvedKind = detectedKind ?? activeKind;
    if (detectedKind && detectedKind !== activeKind) {
      setActiveKind(detectedKind);
    }
    setTokenInput(token);
    void runVerification(resolvedKind, token);
  };

  const handleKindSwitch = (nextKind: CredentialKind) => {
    if (nextKind === activeKind) return;
    setActiveKind(nextKind);
    setOutcome(null);
    setError(null);
  };

  const status = outcome?.result.status;
  const sheetModifier =
    status === 'VALID'
      ? 'grad-credential-sheet--verified'
      : status === 'REVOKED'
      ? 'grad-credential-sheet--revoked'
      : status === 'SUPERSEDED'
      ? 'grad-credential-sheet--superseded'
      : '';

  const content = (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ht-text)] hover:bg-[var(--ht-surface-muted)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back to HIGHTECH COLLEGE</span>
            </button>
          )}
          {onOpenLegacyVerify && (
            <button
              type="button"
              onClick={onOpenLegacyVerify}
              className="text-xs font-semibold text-[#1769AA] dark:text-sky-300 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Verify Event Pass or Serial Number
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <div className="rounded-xl bg-white border border-slate-200/80 dark:border-white/20 px-2.5 py-1.5 shadow-sm shrink-0">
            <img
              src={COLLEGE_LOGO_SRC}
              alt={COLLEGE_LOGO_ALT}
              width={COLLEGE_LOGO_WIDTH}
              height={COLLEGE_LOGO_HEIGHT}
              className="h-12 w-auto max-w-[82px] object-contain"
              decoding="async"
            />
          </div>
          <div className="space-y-1 min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#8a5c08] dark:text-[#f2c361]">
              HIGHTECH COLLEGE · Office of the Academic Registrar
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ht-text)] text-balance">
              Official Credential Verification
            </h1>
            <p className="text-sm text-[var(--ht-text-muted)] leading-relaxed max-w-2xl">
              Confirm the authenticity and current registry status of an issued HIGHTECH COLLEGE
              certificate or academic transcript using its QR verification token.
            </p>
          </div>
        </div>
      </header>

      {/* Lookup Card */}
      <section className="grad-credential-sheet p-5 sm:p-6 space-y-5" aria-label="Credential lookup">
        <div
          role="tablist"
          aria-label="Select credential type"
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--ht-surface-muted)] border border-[var(--ht-border)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeKind === 'certificate'}
            onClick={() => handleKindSwitch('certificate')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeKind === 'certificate'
                ? 'bg-[#102D50] text-white'
                : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)]'
            }`}
          >
            <Award size={14} aria-hidden="true" />
            <span>Certificate</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKind === 'transcript'}
            onClick={() => handleKindSwitch('transcript')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeKind === 'transcript'
                ? 'bg-[#102D50] text-white'
                : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)]'
            }`}
          >
            <FileText size={14} aria-hidden="true" />
            <span>Academic Transcript</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label htmlFor="credential-verify-token" className="block text-xs font-semibold text-[var(--ht-text)]">
            Verification Token or QR Link
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="credential-verify-token"
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste the verification token printed inside the document QR link"
              autoComplete="off"
              spellCheck={false}
              className="flex-1 rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3.5 py-2.5 font-mono text-xs text-[var(--ht-text)] focus-visible:outline-2 focus-visible:outline-[#1769AA]"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#102D50] hover:bg-[#173f6f] disabled:opacity-60 px-5 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Search size={14} aria-hidden="true" />
              <span>{loading ? 'Checking Registry...' : 'Verify Credential'}</span>
            </button>
          </div>
          <p className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ht-text-muted)]">
            <Lock size={12} aria-hidden="true" />
            <span>
              Privacy-protected check: personal contact details, national IDs, unit marks, GPA, and
              PDF downloads are never exposed publicly.
            </span>
          </p>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3.5 text-xs font-semibold text-red-800 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {/* Verification Result */}
      {outcome && (
        <section
          aria-live="polite"
          aria-label="Verification result"
          className={`grad-credential-sheet ${sheetModifier} p-6 space-y-5`}
        >
          <div className="flex items-start gap-3.5 border-b border-[var(--ht-border)] pb-4">
            {status === 'VALID' ? (
              <CheckCircle2
                size={24}
                className="text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : status === 'REVOKED' ? (
              <XCircle
                size={24}
                className="text-red-700 dark:text-red-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : status === 'SUPERSEDED' ? (
              <AlertTriangle
                size={24}
                className="text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <ShieldCheck
                size={24}
                className="text-slate-500 dark:text-slate-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}

            <div className="space-y-1">
              <p
                className={
                  status === 'VALID'
                    ? 'text-xs font-bold text-emerald-700 dark:text-emerald-300'
                    : status === 'REVOKED'
                    ? 'text-xs font-bold text-red-700 dark:text-red-300'
                    : status === 'SUPERSEDED'
                    ? 'text-xs font-bold text-amber-800 dark:text-amber-300'
                    : 'text-xs font-bold text-[var(--ht-text-muted)]'
                }
              >
                {status === 'VALID'
                  ? 'Valid & Active Record'
                  : status === 'REVOKED'
                  ? 'Revoked Record'
                  : status === 'SUPERSEDED'
                  ? 'Superseded by Newer Issue'
                  : 'Record Not Found'}
                {' · '}
                {outcome.kind === 'certificate' ? 'Certificate' : 'Academic Transcript'}
              </p>
              <h2 className="text-lg font-bold text-[var(--ht-text)]">
                {status === 'VALID'
                  ? 'Authenticity Confirmed'
                  : status === 'REVOKED'
                  ? 'This Credential Is No Longer Valid'
                  : status === 'SUPERSEDED'
                  ? 'An Updated Version Has Been Issued'
                  : 'No Matching Issued Credential Found'}
              </h2>
              <p className="text-xs text-[var(--ht-text-muted)] leading-relaxed">
                {outcome.result.message}
              </p>
            </div>
          </div>

          {status !== 'NOT_FOUND' && outcome.kind === 'certificate' && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-xs">
              {outcome.result.certificateNumber && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Certificate Number
                  </dt>
                  <dd className="mt-0.5 font-mono font-bold tabular-nums text-[var(--ht-text)]">
                    {outcome.result.certificateNumber}
                  </dd>
                </div>
              )}
              {outcome.result.holderInitials && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Holder Initials
                  </dt>
                  <dd className="mt-0.5 font-mono font-bold text-[var(--ht-text)]">
                    {outcome.result.holderInitials}
                  </dd>
                </div>
              )}
              {outcome.result.certificateType && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Award Category
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ht-text)]">
                    {CERTIFICATE_TYPE_LABELS[outcome.result.certificateType] ??
                      outcome.result.certificateType}
                  </dd>
                </div>
              )}
              {outcome.result.qualificationName && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Qualification
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ht-text)]">
                    {outcome.result.qualificationName}
                  </dd>
                </div>
              )}
              {outcome.result.awardClassification && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Classification
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ht-text)]">
                    {outcome.result.awardClassification}
                  </dd>
                </div>
              )}
              {(outcome.result.awardingBodyName || outcome.result.institutionName) && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Issuing / Awarding Body
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ht-text)]">
                    {outcome.result.awardingBodyName || outcome.result.institutionName}
                  </dd>
                </div>
              )}
              {formatDateSafe(outcome.result.issuedDate) && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Date Issued
                  </dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ht-text)]">
                    {formatDateSafe(outcome.result.issuedDate)}
                  </dd>
                </div>
              )}
              {formatDateSafe(outcome.result.revokedDate) && (
                <div>
                  <dt className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                    Date Revoked
                  </dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-red-700 dark:text-red-300">
                    {formatDateSafe(outcome.result.revokedDate)}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {status !== 'NOT_FOUND' && outcome.kind === 'transcript' && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-xs">
              {outcome.result.transcriptNumber && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Transcript Reference
                  </dt>
                  <dd className="mt-0.5 font-mono font-bold tabular-nums text-[var(--ht-text)]">
                    {outcome.result.transcriptNumber}
                  </dd>
                </div>
              )}
              {outcome.result.holderInitials && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Holder Initials
                  </dt>
                  <dd className="mt-0.5 font-mono font-bold text-[var(--ht-text)]">
                    {outcome.result.holderInitials}
                  </dd>
                </div>
              )}
              {outcome.result.transcriptType && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Transcript Edition
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ht-text)]">
                    {outcome.result.transcriptType === 'FINAL'
                      ? 'Final Official Transcript'
                      : 'Interim Transcript'}
                    {typeof outcome.result.version === 'number'
                      ? ` · Version ${outcome.result.version}`
                      : ''}
                  </dd>
                </div>
              )}
              {outcome.result.programmeName && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Programme
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ht-text)]">
                    {outcome.result.programmeName}
                  </dd>
                </div>
              )}
              {outcome.result.qualificationName && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Qualification
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ht-text)]">
                    {outcome.result.qualificationName}
                  </dd>
                </div>
              )}
              {outcome.result.institutionName && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Issuing Institution
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ht-text)]">
                    {outcome.result.institutionName}
                  </dd>
                </div>
              )}
              {formatDateSafe(outcome.result.issuedDate) && (
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--ht-text-muted)]">
                    Date Issued
                  </dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ht-text)]">
                    {formatDateSafe(outcome.result.issuedDate)}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </section>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <main className="min-h-screen bg-[#F7F3ED] dark:bg-[#0b1424] px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {content}
    </main>
  );
}

export default PublicCredentialVerifyPage;
