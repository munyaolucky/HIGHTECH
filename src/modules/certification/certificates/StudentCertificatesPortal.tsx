import React, { useCallback, useEffect, useState } from 'react';
import { Award, Download, MessageSquareWarning } from 'lucide-react';
import { formatNairobiDateTime } from '../../college-events/countdown/countdown.engine';
import { CERTIFICATE_TYPE_LABELS, type CertificateRecord } from './certificate.types';
import { certificatesApi } from './certificates.api';

export function StudentCertificatesPortal() {
  const [records, setRecords] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await certificatesApi.listMine();
      setRecords(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your certificates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setLoading(false);
      return;
    }
    void load();
  }, [load]);

  const submitCorrection = async (id: string) => {
    setError(null);
    setFeedback(null);
    try {
      await certificatesApi.requestCorrection(id, noteText);
      setNoteFor(null);
      setNoteText('');
      setFeedback('Your correction request has been logged with the Academic Registrar.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit correction request.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-[var(--ht-border)] pb-3">
        <h2 className="text-xl font-black text-[var(--ht-text)]">My Digital Certificates</h2>
        <p className="text-xs text-[var(--ht-text-muted)]">
          Official certificates become downloadable only after Academic Board approval and Registrar release. Each issued PDF carries a QR verification code.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-semibold text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-[var(--ht-text-muted)] py-4">Loading certificates...</p>
      ) : records.length === 0 ? (
        <div className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-10 text-center space-y-2">
          <Award size={26} className="mx-auto text-[var(--ht-text-subtle)]" aria-hidden="true" />
          <p className="text-sm font-extrabold text-[var(--ht-text)]">No certificates issued yet</p>
          <p className="text-xs text-[var(--ht-text-muted)]">
            Once your programme award is approved and released by the Academic Registrar, it will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {records.map((rec) => (
            <article
              key={rec.id}
              className={`grad-credential-sheet p-5 space-y-3 ${
                rec.status === 'ISSUED'
                  ? 'grad-credential-sheet--verified'
                  : rec.status === 'REVOKED'
                  ? 'grad-credential-sheet--revoked'
                  : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2 text-xs">
                <span className="font-mono font-bold text-[var(--ht-text-subtle)]">
                  {rec.certificateNumber}
                </span>
                <span
                  className={
                    rec.status === 'ISSUED'
                      ? 'font-extrabold text-emerald-700 dark:text-emerald-300'
                      : rec.status === 'REVOKED'
                      ? 'font-extrabold text-red-700 dark:text-red-300'
                      : 'font-extrabold text-amber-800 dark:text-amber-300'
                  }
                >
                  {rec.status.replace(/_/g, ' ')}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1769AA] dark:text-sky-300">
                  {CERTIFICATE_TYPE_LABELS[rec.certificateType]}
                </p>
                <h3 className="text-base font-black text-[var(--ht-text)] mt-0.5">
                  {rec.qualificationName}
                </h3>
                <p className="text-xs text-[var(--ht-text-muted)]">
                  {rec.awardClassification ? `${rec.awardClassification} · ` : ''}
                  {rec.awardingBodyName || 'HIGHTECH COLLEGE'}
                  {rec.issuedAt ? ` · Issued ${formatNairobiDateTime(rec.issuedAt)}` : ''}
                </p>
              </div>

              {rec.status === 'REVOKED' && rec.revocationReason && (
                <p className="text-xs text-red-700 dark:text-red-300">
                  Revocation notice: {rec.revocationReason}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ht-border)] text-xs">
                {rec.status === 'ISSUED' ? (
                  <a
                    href={certificatesApi.downloadUrl(rec.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] px-3.5 py-2 font-extrabold text-white"
                  >
                    <Download size={13} aria-hidden="true" />
                    <span>Download Official PDF</span>
                  </a>
                ) : (
                  <span className="text-[var(--ht-text-subtle)]">
                    Download unavailable while {rec.status.replace(/_/g, ' ').toLowerCase()}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNoteFor(noteFor === rec.id ? null : rec.id);
                    setNoteText(rec.correctionNote ?? '');
                  }}
                  className="ml-auto inline-flex items-center gap-1 text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] font-semibold cursor-pointer"
                >
                  <MessageSquareWarning size={13} aria-hidden="true" />
                  <span>Request Correction</span>
                </button>
              </div>

              {noteFor === rec.id && (
                <div className="space-y-2 pt-2">
                  <textarea
                    rows={2}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Describe any spelling or award detail correction required"
                    className="w-full rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-3 py-2 text-xs text-[var(--ht-text)]"
                  />
                  <button
                    type="button"
                    onClick={() => void submitCorrection(rec.id)}
                    className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Send to Registrar
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default StudentCertificatesPortal;
