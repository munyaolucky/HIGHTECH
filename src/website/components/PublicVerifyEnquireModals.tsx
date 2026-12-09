import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, ShieldCheck, Send, X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { COLLEGE_INFO, COURSES_CATALOGUE } from '../../data/college';

interface PublicVerifyEnquireModalsProps {
  verifyModalOpen: boolean;
  onCloseVerify: () => void;
  enquireModalOpen: boolean;
  onCloseEnquire: () => void;
}

interface UnifiedVerificationResult {
  found: boolean;
  source: 'cloudsql' | 'registry' | 'certificate';
  kind?: string;
  code: string;
  title?: string;
  maskedHolderName?: string;
  status?: string;
  detailLine?: string;
  metaLine?: string;
}

export default function PublicVerifyEnquireModals({
  verifyModalOpen,
  onCloseVerify,
  enquireModalOpen,
  onCloseEnquire,
}: PublicVerifyEnquireModalsProps) {
  const [verifyOpenInternal, setVerifyOpenInternal] = useState(false);
  const [enquireOpenInternal, setEnquireOpenInternal] = useState(false);

  const [codeInput, setCodeInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<UnifiedVerificationResult | null>(null);

  const [programmesList, setProgrammesList] = useState<string[]>(() =>
    COURSES_CATALOGUE.map((c) => c.title)
  );
  const [campusesList, setCampusesList] = useState<string[]>(() =>
    COLLEGE_INFO.campuses.map((c) => c.name)
  );
  const [intakesList, setIntakesList] = useState<string[]>([
    'May 2026 Intake',
    'September 2026 Intake',
    'January 2027 Intake',
  ]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [programme, setProgramme] = useState(COURSES_CATALOGUE[0]?.title || '');
  const [campus, setCampus] = useState(COLLEGE_INFO.campuses[0]?.name || 'Nairobi Main Campus');
  const [intake, setIntake] = useState('September 2026 Intake');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [enqFeedback, setEnqFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const runVerification = useCallback(async (rawCode: string) => {
    const clean = rawCode.trim();
    if (!clean) return;
    setVerifying(true);
    try {
      // 1. Unified Platform Registry (Digital Signatures, Student Reg, Managed Docs)
      const platformRes = await fetch(`/api/platform/verify/${encodeURIComponent(clean)}`);
      if (platformRes.ok) {
        const json = await platformRes.json().catch(() => null);
        const data = json?.data;
        if (data?.verified) {
          const kindLabel =
            data.sourceType === 'DIGITAL_SIGNATURE'
              ? 'Signed Institutional Record'
              : data.sourceType === 'STUDENT_REGISTRATION'
              ? 'Privacy-Minimized Enrolment Verification'
              : 'Issued College Document';
          setVerifyResult({
            found: true,
            source: 'cloudsql',
            kind: kindLabel,
            code: data.code || clean,
            title: data.title || 'Verified Institutional Record',
            maskedHolderName: data.holderMasked || 'Verified Holder',
            status: data.status || 'VERIFIED',
            detailLine: data.reference ? `${kindLabel} · ${data.reference}` : kindLabel,
            metaLine: `Code: ${data.code || clean} · Issued: ${
              String(data.issuedAt || '').slice(0, 10) || 'Verified'
            } · Institutional Registry`,
          });
          return;
        }
      }

      // 2. Campus Services Digital Credential Registry
      const credRes = await fetch(
        `/api/campus-services/public/verify/${encodeURIComponent(clean)}`
      );
      if (credRes.ok) {
        const json = await credRes.json().catch(() => null);
        const data = json?.data;
        if (data?.found) {
          setVerifyResult({
            found: true,
            source: 'registry',
            kind: data.awardType || 'Credential',
            code: data.verificationCode || clean,
            title: data.programme,
            maskedHolderName: data.maskedHolderName,
            status: data.status,
            detailLine: `Award: ${data.awardType} · Completed: ${data.completionDate} · Issued: ${data.issueDate}`,
            metaLine: `Code: ${data.verificationCode} · Public Verification Count: ${data.verificationCount}`,
          });
          return;
        }
      }

      // 3. Public Digital Certificate Verification
      const certRes = await fetch(
        `/api/public/verify-certificate/${encodeURIComponent(clean)}`
      );
      if (certRes.ok) {
        const json = await certRes.json().catch(() => null);
        const data = json?.data;
        if (data?.valid) {
          setVerifyResult({
            found: true,
            source: 'certificate',
            kind: 'Official Digital Certificate',
            code: data.serialNumber || clean,
            title: data.programmeName || 'Certified Programme Award',
            maskedHolderName: data.holderName || 'Verified Graduate',
            status: data.status || 'VALID',
            detailLine: `Award: ${data.classification || 'Certified'} · Issued: ${
              String(data.issuedAt || '').slice(0, 10) || 'Verified'
            }`,
            metaLine: `Serial: ${data.serialNumber || clean} · Verified via Digital Certification Ledger`,
          });
          return;
        }
      }

      setVerifyResult({
        found: false,
        source: 'cloudsql',
        code: clean,
      });
    } catch {
      setVerifyResult({
        found: false,
        source: 'cloudsql',
        code: clean,
      });
    } finally {
      setVerifying(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/public/overview')
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json?.success || !json?.data) return;
        const data = json.data;
        if (Array.isArray(data.programmes) && data.programmes.length > 0) {
          const titles = data.programmes
            .map((p: { title?: string }) => p.title)
            .filter((t: unknown): t is string => Boolean(t));
          if (titles.length > 0) {
            setProgrammesList(titles);
            setProgramme((prev) => (titles.includes(prev) ? prev : titles[0]));
          }
        }
        if (Array.isArray(data.campuses) && data.campuses.length > 0) {
          const names = data.campuses
            .map((c: { name?: string }) => c.name)
            .filter((n: unknown): n is string => Boolean(n));
          if (names.length > 0) {
            setCampusesList(names);
            setCampus((prev) => (names.includes(prev) ? prev : names[0]));
          }
        }
        if (Array.isArray(data.periods) && data.periods.length > 0) {
          const labels = data.periods
            .map((p: { academicYear?: string; semesterName?: string }) =>
              `${p.semesterName || ''} ${p.academicYear || ''}`.trim()
            )
            .filter(Boolean);
          if (labels.length > 0) {
            setIntakesList(labels);
            setIntake(labels[0]);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const vCode = params.get('verify');
    if (vCode) {
      setCodeInput(vCode);
      setVerifyOpenInternal(true);
      void runVerification(vCode);
    }
    if (params.get('enquire') === '1') {
      setEnquireOpenInternal(true);
    }
  }, [runVerification]);

  const showVerify = verifyModalOpen || verifyOpenInternal;
  const showEnquire = enquireModalOpen || enquireOpenInternal;

  const closeVerify = () => {
    setVerifyOpenInternal(false);
    onCloseVerify();
  };

  const closeEnquire = () => {
    setEnquireOpenInternal(false);
    onCloseEnquire();
  };

  const submitPublicEnquiry = async () => {
    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setEnqFeedback({ type: 'err', text: 'Enter name, email, and phone number.' });
      return;
    }
    if (!consent) {
      setEnqFeedback({
        type: 'err',
        text: 'Please accept data protection consent (ODPC Kenya) before submitting.',
      });
      return;
    }
    setSubmittingEnquiry(true);
    setEnqFeedback(null);
    try {
      const res = await fetch('/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          targetDepartment: 'Admissions Office',
          programmeInterest: programme,
          preferredCampus: campus,
          intake,
          message: message.trim() || 'Requesting prospectus and intake guidance.',
          consentGiven: consent,
          honeypot,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setEnqFeedback({
          type: 'ok',
          text: `Enquiry logged cleanly! Reference: ${json.data?.reference || 'Logged'}. Visible inside Reception & Admissions CRM.`,
        });
        setFullName('');
        setEmail('');
        setPhone('');
        setMessage('');
        setConsent(false);
      } else {
        setEnqFeedback({ type: 'err', text: json?.error || 'Failed to submit enquiry.' });
      }
    } catch {
      setEnqFeedback({ type: 'err', text: 'Network error submitting enquiry. Please try again.' });
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  return (
    <>
      {/* PUBLIC CREDENTIAL VERIFICATION MODAL (/verify or /?verify=CODE) */}
      {showVerify && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#102D50] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-sm font-extrabold">
                    HI-TECH Public Credential &amp; Record Verification
                  </h2>
                  <p className="text-[11px] text-blue-200">
                    Privacy-minimized check · Institutional Registry &amp; Signed Transcripts
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeVerify}
                className="p-1 rounded-lg hover:bg-white/10"
                aria-label="Close credential verification"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter Signature, Student Reg, or Credential Code..."
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  className="flex-1 border border-slate-300 rounded-lg px-3 py-2 font-mono uppercase"
                />
                <button
                  type="button"
                  disabled={verifying || !codeInput.trim()}
                  onClick={() => void runVerification(codeInput)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1769AA] hover:bg-[#102D50] text-white font-extrabold disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Verify</span>
                </button>
              </div>

              {verifyResult && (
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    verifyResult.found
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {verifyResult.found ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-sm flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                          <span>{verifyResult.maskedHolderName}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-black text-[10px]">
                          {verifyResult.status}
                        </span>
                      </div>
                      <div className="font-bold">{verifyResult.title}</div>
                      {verifyResult.detailLine && (
                        <div className="text-[11px] text-emerald-800">{verifyResult.detailLine}</div>
                      )}
                      {verifyResult.metaLine && (
                        <div className="text-[11px] text-emerald-700 font-semibold font-mono tabular-nums">
                          {verifyResult.metaLine}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="font-bold">
                      No matching verified signature, student registration, or credential found for
                      &ldquo;{verifyResult.code}&rdquo;.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PUBLIC ADMISSIONS CRM ENQUIRY MODAL (/?enquire=1) */}
      {showEnquire && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#1769AA] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-sm font-extrabold">Admissions Enquiry Desk</h2>
                  <p className="text-[11px] text-blue-100">
                    Routes directly into the Admissions CRM Advisor Pipeline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEnquire}
                className="p-1 rounded-lg hover:bg-white/10"
                aria-label="Close admissions enquiry"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              {enqFeedback && (
                <div
                  className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
                    enqFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {enqFeedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span>{enqFeedback.text}</span>
                </div>
              )}

              {/* Hidden Honeypot Anti-Spam Field */}
              <div className="hidden" aria-hidden="true">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <input
                type="text"
                placeholder="Your Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  type="tel"
                  placeholder="Phone (+2547...)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <select
                value={programme}
                onChange={(e) => setProgramme(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {programmesList.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  {campusesList.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  value={intake}
                  onChange={(e) => setIntake(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  {intakesList.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                placeholder="Questions about entry requirements, study mode, or fees..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <label className="flex items-start gap-2 text-[11px] text-slate-600">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 accent-[#1769AA]"
                />
                <span>
                  I consent to HI-TECH College contacting me regarding programme admissions under
                  the Kenya Data Protection Act, 2019.
                </span>
              </label>

              <button
                type="button"
                disabled={submittingEnquiry}
                onClick={() => void submitPublicEnquiry()}
                className="w-full bg-[#B83232] hover:bg-[#992626] disabled:opacity-60 text-white py-2.5 rounded-xl font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                {submittingEnquiry ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>{submittingEnquiry ? 'Submitting...' : 'Submit Admissions Enquiry'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
