import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, ShieldCheck, Send, X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { COLLEGE_INFO } from '../../data/college';
import { usePublicProgrammes } from '../lib/publicData';

interface PublicVerifyEnquireModalsProps {
  verifyModalOpen: boolean;
  onCloseVerify: () => void;
  enquireModalOpen: boolean;
  onCloseEnquire: () => void;
}

interface UnifiedVerificationResult {
  found: boolean;
  source: 'cloudsql' | 'registry';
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

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const { courses: COURSES_CATALOGUE } = usePublicProgrammes();
  const [programme, setProgramme] = useState('');
  const [campus, setCampus] = useState(COLLEGE_INFO.campuses[0].name);
  const [intake, setIntake] = useState('January 2027 Intake');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [enqFeedback, setEnqFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const runVerification = useCallback(async (rawCode: string) => {
    const clean = rawCode.trim();
    if (!clean) return;
    setVerifying(true);
    try {
      const res = await fetch(`/api/platform/verify/${encodeURIComponent(clean)}`);
      if (res.ok) {
        const json = await res.json();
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
            } · Cloud SQL Registry`,
          });
          return;
        }
      }
    } catch {
      // Fallback cleanly to local credential registry below
    } finally {
      setVerifying(false);
    }

    try {
      const res = await fetch(`/api/campus-services/public/verify/${encodeURIComponent(clean)}`);
      const json = (await res.json().catch(() => null)) as { data?: Record<string, string | number | boolean> } | null;
      const d = json?.data;
      if (res.ok && d?.found) {
        setVerifyResult({
          found: true,
          source: 'registry',
          kind: String(d.awardType || 'Credential').replace(/_/g, ' '),
          code: String(d.verificationCode || clean),
          title: String(d.programme || ''),
          maskedHolderName: String(d.maskedHolderName || ''),
          status: String(d.status || ''),
          detailLine: `Award: ${String(d.awardType || '').replace(/_/g, ' ')} · Completed: ${d.completionDate} · Issued: ${d.issueDate}`,
          metaLine: `Code: ${d.verificationCode} · Public Verification Count: ${d.verificationCount}`,
        });
        return;
      }
    } catch {
      // fall through to "not found"
    }
    setVerifyResult({ found: false, source: 'cloudsql', code: clean });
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
                    HIGHTECH Public Credential &amp; Record Verification
                  </h2>
                  <p className="text-[11px] text-blue-200">
                    Privacy-minimized check · Cloud SQL Registry &amp; Signed Transcripts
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
                  disabled={verifying}
                  onClick={() => void runVerification(codeInput)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1769AA] hover:bg-[#102D50] text-white font-extrabold disabled:opacity-60"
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
                        <div className="text-[11px] text-emerald-700 font-semibold">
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
                  <h2 className="text-sm font-extrabold">Admissions Enquiry Desk (/?enquire=1)</h2>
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
                <option value="">Select a programme</option>
                {COURSES_CATALOGUE.map((c) => (
                  <option key={c.id} value={c.title}>
                    {c.title}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  {COLLEGE_INFO.campuses.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={intake}
                  onChange={(e) => setIntake(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="January 2027 Intake">January 2027 Intake</option>
                  <option value="May 2027 Intake">May 2027 Intake</option>
                  <option value="September 2027 Intake">September 2027 Intake</option>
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
                  I consent to HIGHTECH INTERNATIONAL COLLEGE contacting me regarding programme admissions under
                  the Kenya Data Protection Act, 2019.
                </span>
              </label>

              <button
                type="button"
                onClick={async () => {
                  if (!fullName || !email || !phone) {
                    setEnqFeedback({ type: 'err', text: 'Enter name, email, and phone number.' });
                    return;
                  }
                  if (!programme) {
                    setEnqFeedback({ type: 'err', text: 'Please choose the programme you are interested in.' });
                    return;
                  }
                  setEnqFeedback(null);
                  try {
                    const response = await fetch('/api/campus-services/public/enquiries', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        fullName,
                        email,
                        phone,
                        programmeInterest: programme,
                        preferredCampus: campus,
                        intake,
                        message: message || 'Requesting prospectus and intake guidance.',
                        consentGiven: consent,
                        honeypot,
                      }),
                    });
                    const json = (await response.json().catch(() => null)) as {
                      success?: boolean;
                      error?: string;
                      data?: { reference?: string };
                    } | null;
                    if (response.ok && json?.success) {
                      setEnqFeedback({
                        type: 'ok',
                        text: `Thank you. Your enquiry has been received. Reference: ${json.data?.reference ?? ''}. The admissions office will contact you.`,
                      });
                      setFullName('');
                      setEmail('');
                      setPhone('');
                      setMessage('');
                    } else {
                      setEnqFeedback({ type: 'err', text: json?.error || 'Failed to submit enquiry.' });
                    }
                  } catch {
                    setEnqFeedback({ type: 'err', text: 'Could not reach the server. Please try again.' });
                  }
                }}
                className="w-full bg-[#B83232] hover:bg-[#992626] text-white py-2.5 rounded-xl font-extrabold"
              >
                Submit Admissions Enquiry
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
