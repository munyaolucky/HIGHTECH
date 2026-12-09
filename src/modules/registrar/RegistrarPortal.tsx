import React, { useCallback, useContext, useEffect, useState } from "react";
import {
  FileText,
  Award,
  Users,
  CheckCircle2,
  Search,
  Printer,
  ShieldCheck,
  Building2,
  FileCheck,
  ClipboardCheck,
  BookOpen,
} from "lucide-react";
import { AuthContext } from "../../auth/AuthProvider";
import { registrationIssuanceApi } from "../../services/registrationIssuanceApi";
import { portalApiJson } from "../../lib/portalApi";
import { PortalRole, RegistrationIssuance } from "../../types";
import { useSyncedPortalTab } from "../../context/PortalShellContext";
import SemesterRegistrationTab from "./SemesterRegistrationTab";
import ModuleDocumentRepository from "../documents/ModuleDocumentRepository";

interface RegistrarPortalProps {
  onSwitchPortal?: (role: PortalRole) => void;
}

interface SisChangeRequestItem {
  id: string;
  studentId: string;
  changeType: string;
  status: string;
  reason: string;
  requestedByName: string;
  studentName: string;
  registrationNumber: string;
  programmeName: string | null;
  campusName: string | null;
  createdAt: string;
}

interface SisTranscriptRequestItem {
  id: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  purpose: string;
  destinationEmail?: string;
  copies: number;
  status: "REQUESTED" | "APPROVED" | "REJECTED" | "ISSUED";
  requestedByName: string;
  approvedByName?: string;
  reviewComment?: string;
  verificationCode?: string;
  createdAt: string;
  reviewedAt?: string;
}

interface PendingUnitRegItem {
  id: string;
  studentProfileId: string;
  studentName: string;
  registrationNumber: string;
  programmeName: string | null;
  intakeCode: string;
  semesterName: string;
  totalCredits: number;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  feeThresholdCleared: boolean;
  unitsJson: Array<{ code: string; title: string; credits: number }>;
}

interface VerifyOutcomeState {
  valid: boolean;
  type?: string;
  holder?: string;
  reference?: string;
  detail?: string;
  status?: string;
  error?: string;
}

export default function RegistrarPortal({ onSwitchPortal }: RegistrarPortalProps) {
  const authCtx = useContext(AuthContext);
  const signedInRegistrarName = authCtx?.user?.fullName?.trim() || "Academic Registrar";

  const [activeTab, setActiveTab] = useSyncedPortalTab<
    | "students"
    | "academic_reg"
    | "requests"
    | "transcripts"
    | "certificates"
    | "verification"
    | "student_records"
  >("registrar", "students");

  const [regNotice, setRegNotice] = useState<string | null>(null);
  const [regError, setRegError] = useState<string | null>(null);
  const [enrolledStudents, setEnrolledStudents] = useState<RegistrationIssuance[]>([]);
  const [studentRegistryLoading, setStudentRegistryLoading] = useState(true);
  const [changeRequests, setChangeRequests] = useState<SisChangeRequestItem[]>([]);
  const [transcriptRequests, setTranscriptRequests] = useState<SisTranscriptRequestItem[]>([]);
  const [unitRegistrations, setUnitRegistrations] = useState<PendingUnitRegItem[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [issuingCertificate, setIssuingCertificate] = useState(false);

  // Certificate Issuance State
  const [certRecipient, setCertRecipient] = useState("");
  const [certProgramme, setCertProgramme] = useState("");
  const [certRefStudent, setCertRefStudent] = useState("");
  const [certSuccess, setCertSuccess] = useState<string | null>(null);

  // Verification Desk State (starts blank; never prefilled with demo codes)
  const [docVerifyInput, setDocVerifyInput] = useState("");
  const [verifyingDoc, setVerifyingDoc] = useState(false);
  const [verifyOutcome, setVerifyOutcome] = useState<VerifyOutcomeState | null>(null);

  const loadRegistrarWorkspace = useCallback(async () => {
    setStudentRegistryLoading(true);
    setRequestsLoading(true);
    setRegError(null);

    const [stuRes, crRes, trqRes, unitRes] = await Promise.all([
      registrationIssuanceApi.list("STU").catch((err: unknown) => err),
      portalApiJson<SisChangeRequestItem[]>("/api/sis/change-requests"),
      portalApiJson<{ items: SisTranscriptRequestItem[] }>("/api/sis/transcripts/requests"),
      portalApiJson<PendingUnitRegItem[]>("/api/platform/academic-registrations"),
    ]);

    if (Array.isArray(stuRes)) {
      setEnrolledStudents(stuRes);
    } else if (stuRes instanceof Error) {
      setRegError(stuRes.message);
    }
    setStudentRegistryLoading(false);

    if (crRes.ok && Array.isArray(crRes.data)) {
      setChangeRequests(crRes.data);
    }
    if (trqRes.ok && Array.isArray(trqRes.data?.items)) {
      setTranscriptRequests(trqRes.data.items);
    }
    if (unitRes.ok && Array.isArray(unitRes.data)) {
      setUnitRegistrations(unitRes.data);
    }
    setRequestsLoading(false);
  }, []);

  useEffect(() => {
    void loadRegistrarWorkspace();
  }, [loadRegistrarWorkspace]);

  const handleDecideChangeRequest = async (
    requestId: string,
    decision: "APPROVED" | "REJECTED"
  ) => {
    setBusyActionId(requestId);
    setRegError(null);
    const res = await portalApiJson(`/api/sis/change-requests/${encodeURIComponent(requestId)}/decide`, {
      method: "POST",
      body: { decision },
    });
    setBusyActionId(null);
    if (!res.ok) {
      setRegError(res.error ?? "Unable to update student lifecycle request.");
      return;
    }
    setRegNotice(`Student request marked ${decision}.`);
    await loadRegistrarWorkspace();
  };

  const handleDecideUnitRegistration = async (
    regId: string,
    decision: "APPROVED" | "REJECTED"
  ) => {
    setBusyActionId(regId);
    setRegError(null);
    const res = await portalApiJson(
      `/api/platform/academic-registrations/${encodeURIComponent(regId)}/decision`,
      {
        method: "PATCH",
        body: { decision },
      }
    );
    setBusyActionId(null);
    if (!res.ok) {
      setRegError(res.error ?? "Unable to update unit registration.");
      return;
    }
    setRegNotice(`Unit registration marked ${decision}.`);
    await loadRegistrarWorkspace();
  };

  const handleTranscriptDecision = async (
    requestId: string,
    decision: "APPROVE" | "REJECT",
    issue = false
  ) => {
    setBusyActionId(requestId);
    setRegError(null);
    const res = await portalApiJson(
      `/api/sis/transcripts/requests/${encodeURIComponent(requestId)}/approve`,
      {
        method: "POST",
        body: {
          decision,
          issue,
          comment:
            decision === "REJECT"
              ? "Declined during Registrar registry review."
              : "Verified and authorized by Office of the Academic Registrar.",
        },
      }
    );
    setBusyActionId(null);
    if (!res.ok) {
      setRegError(res.error ?? "Unable to process transcript request.");
      return;
    }
    setRegNotice(
      decision === "REJECT"
        ? "Transcript request declined."
        : issue
        ? "Official transcript approved and issued with verification code."
        : "Transcript request approved."
    );
    await loadRegistrarWorkspace();
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssuingCertificate(true);
    setRegError(null);
    try {
      const issuance = await registrationIssuanceApi.issue({
        recordType: "CERT",
        year: new Date().getFullYear(),
        institutionCode: "HCA",
        recipientName: certRecipient.trim(),
        identifierReference: certRefStudent.trim().toUpperCase(),
        department: "Academic Registry",
        programmeOrRole: certProgramme.trim(),
      });
      setCertSuccess(`Official Certificate Issued. Number: ${issuance.registrationNumber}`);
      setCertRecipient("");
      setCertProgramme("");
      setCertRefStudent("");
      window.setTimeout(() => setCertSuccess(null), 5000);
    } catch (error) {
      setRegError(error instanceof Error ? error.message : "Unable to issue certificate.");
    } finally {
      setIssuingCertificate(false);
    }
  };

  const handleVerifyDoc = async () => {
    const code = docVerifyInput.trim();
    if (!code) {
      setVerifyOutcome({
        valid: false,
        error: "Enter a transcript code, certificate number, signature code, or registration ID.",
      });
      return;
    }
    setRegError(null);
    setVerifyingDoc(true);
    try {
      // 1. Check loaded official transcripts first
      const matchedTrx = transcriptRequests.find(
        (t) =>
          t.verificationCode?.toUpperCase() === code.toUpperCase() ||
          t.id.toUpperCase() === code.toUpperCase()
      );
      if (matchedTrx) {
        setVerifyOutcome({
          valid: true,
          type: "OFFICIAL TRANSCRIPT",
          holder: `${matchedTrx.studentName} (${matchedTrx.studentRegNo})`,
          reference: matchedTrx.verificationCode || matchedTrx.id,
          detail: matchedTrx.purpose,
          status: matchedTrx.status,
        });
        return;
      }

      // 2. Check unified platform verifier (/api/platform/verify/:code)
      const platformRes = await portalApiJson<{
        verified?: boolean;
        sourceType?: string;
        code?: string;
        title?: string;
        reference?: string;
        status?: string;
        holderMasked?: string;
      }>(`/api/platform/verify/${encodeURIComponent(code)}`);
      if (platformRes.ok && platformRes.data?.verified) {
        setVerifyOutcome({
          valid: true,
          type: platformRes.data.sourceType || "INSTITUTIONAL RECORD",
          holder: platformRes.data.holderMasked || "Verified Holder",
          reference: platformRes.data.code || code,
          detail: platformRes.data.title || platformRes.data.reference || "Verified record",
          status: platformRes.data.status || "VERIFIED",
        });
        return;
      }

      // 3. Check campus services checksummed credentials (/api/campus-services/public/verify/:code)
      const credRes = await portalApiJson<{
        found?: boolean;
        maskedHolderName?: string;
        programme?: string;
        awardType?: string;
        status?: string;
        verificationCode?: string;
      }>(`/api/campus-services/public/verify/${encodeURIComponent(code)}`);
      if (credRes.ok && credRes.data?.found) {
        setVerifyOutcome({
          valid: true,
          type: credRes.data.awardType || "DIGITAL CREDENTIAL",
          holder: credRes.data.maskedHolderName || "Verified Holder",
          reference: credRes.data.verificationCode || code,
          detail: credRes.data.programme || "Accredited Programme",
          status: credRes.data.status || "ISSUED",
        });
        return;
      }

      // 4. Check public certification ledger (/api/public/verify-certificate/:code)
      const certRes = await portalApiJson<{
        valid?: boolean;
        holderName?: string;
        qualificationName?: string;
        certificateNumber?: string;
        status?: string;
      }>(`/api/public/verify-certificate/${encodeURIComponent(code)}`);
      if (certRes.ok && certRes.data?.valid) {
        setVerifyOutcome({
          valid: true,
          type: "EXAMINATION CERTIFICATE",
          holder: certRes.data.holderName || "Verified Graduate",
          reference: certRes.data.certificateNumber || code,
          detail: certRes.data.qualificationName || "Certified Qualification",
          status: certRes.data.status || "ISSUED",
        });
        return;
      }

      // 5. Check central registration ledger
      const regOutcome = await registrationIssuanceApi.verify(code).catch(() => null);
      if (regOutcome?.isValid && regOutcome.foundInLedger && regOutcome.record) {
        setVerifyOutcome({
          valid: true,
          type: `CENTRAL REGISTRY (${regOutcome.record.recordType})`,
          holder: regOutcome.record.recipientName,
          reference: regOutcome.record.registrationNumber,
          detail: regOutcome.record.programmeOrRole || regOutcome.record.department,
          status: regOutcome.record.status,
        });
        return;
      }

      setVerifyOutcome({
        valid: false,
        error: `No official record matching identifier '${code}' was found in the Registrar archive.`,
      });
    } catch (error) {
      setRegError(error instanceof Error ? error.message : "Unable to verify this credential.");
    } finally {
      setVerifyingDoc(false);
    }
  };

  const pendingChangeCount = changeRequests.filter((r) => r.status === "REQUESTED").length;
  const pendingUnitCount = unitRegistrations.filter((u) => u.approvalStatus === "PENDING").length;

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-[#092c60] text-white p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider mb-1">
            <Building2 size={16} aria-hidden="true" />
            <span>MODULE 19 · REGISTRAR PORTAL &amp; ACADEMIC RECORDS</span>
          </div>
          <h1 className="text-2xl font-bold">Office of the Academic Registrar</h1>
          <p className="text-blue-100 text-xs mt-1">
            Official repository for student academic files, transcript requests, certificates &amp; credentials verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSwitchPortal && (
            <>
              <button
                type="button"
                onClick={() => onSwitchPortal("admissions")}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20 whitespace-nowrap shrink-0"
              >
                Admissions Queue
              </button>
              <button
                type="button"
                onClick={() => onSwitchPortal("generator")}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20 whitespace-nowrap shrink-0"
              >
                Central Reg Ledger
              </button>
              <button
                type="button"
                onClick={() => onSwitchPortal("student")}
                className="px-3 py-1.5 bg-[#ffc400] hover:bg-[#ffda54] text-[#092c60] text-xs font-bold rounded-xl whitespace-nowrap shrink-0"
              >
                Student Portal
              </button>
            </>
          )}
          <div className="flex items-center gap-2 bg-blue-950/60 border border-blue-400/30 px-3 py-1.5 rounded-xl text-xs">
            <ShieldCheck size={16} className="text-amber-400" aria-hidden="true" />
            <span>
              Registrar Desk: <strong>{signedInRegistrarName}</strong>
            </span>
          </div>
        </div>
      </div>

      {regNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-3">
          <span>{regNotice}</span>
          <button type="button" onClick={() => setRegNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}
      {regError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold">
          {regError}
        </div>
      )}

      {/* TABS */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("students")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "students"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users size={16} aria-hidden="true" /> Enrolled Registry ({studentRegistryLoading ? "…" : enrolledStudents.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("academic_reg")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "academic_reg"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <BookOpen size={16} aria-hidden="true" /> Semester Unit Registrations
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("requests")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "requests"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ClipboardCheck size={16} aria-hidden="true" /> Student Requests ({pendingChangeCount + pendingUnitCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transcripts")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "transcripts"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileText size={16} aria-hidden="true" /> Transcript Issuance Register ({transcriptRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("certificates")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "certificates"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Award size={16} aria-hidden="true" /> Certificate Management (HCA/CERT/...)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("verification")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "verification"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileCheck size={16} aria-hidden="true" /> Document Verification Desk
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("student_records")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "student_records"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileText size={16} aria-hidden="true" /> Student Records DMS
        </button>
      </div>

      {/* SEMESTER ACADEMIC REGISTRATIONS TAB */}
      {activeTab === "academic_reg" && <SemesterRegistrationTab />}

      {/* STUDENTS TAB */}
      {activeTab === "students" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-900">
              Enrolled Student Registry (Synced with Central Ledger)
            </h3>
            <span className="text-xs text-slate-500">Academic Year {new Date().getFullYear()}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold">
                <tr>
                  <th className="p-4">Reg Number</th>
                  <th className="p-4">Student Name</th>
                  <th className="p-4">Programme</th>
                  <th className="p-4">Campus</th>
                  <th className="p-4">Issued By</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {studentRegistryLoading ? (
                  <tr>
                    <td className="p-4 text-slate-500" colSpan={6}>
                      Loading registered students…
                    </td>
                  </tr>
                ) : enrolledStudents.length === 0 ? (
                  <tr>
                    <td className="p-4 text-slate-500" colSpan={6}>
                      No registered students are recorded.
                    </td>
                  </tr>
                ) : (
                  enrolledStudents.map((stu) => (
                    <tr key={stu.id} className="hover:bg-slate-50">
                      <td className="p-4 font-mono tabular-nums font-bold text-blue-900">
                        {stu.registrationNumber}
                      </td>
                      <td className="p-4 font-bold text-slate-900">{stu.recipientName}</td>
                      <td className="p-4 text-slate-800">{stu.programmeOrRole}</td>
                      <td className="p-4 text-slate-600">{stu.campus}</td>
                      <td className="p-4 font-mono text-slate-700">{stu.issuedBy}</td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {stu.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STUDENT REQUESTS APPROVALS TAB */}
      {activeTab === "requests" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Pending Semester Unit Registrations ({unitRegistrations.length})
            </h3>
            {requestsLoading ? (
              <p className="text-slate-500">Loading unit registrations…</p>
            ) : unitRegistrations.length === 0 ? (
              <p className="text-slate-500">No semester unit registration requests recorded yet.</p>
            ) : (
              unitRegistrations.map((reg) => (
                <div key={reg.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex justify-between font-mono tabular-nums">
                    <strong className="text-[#092c60]">
                      {reg.registrationNumber} · {reg.intakeCode} ({reg.totalCredits} cr)
                    </strong>
                    <span className="font-bold text-amber-700">{reg.approvalStatus}</span>
                  </div>
                  <p className="text-slate-700 font-semibold">
                    {reg.studentName} · {reg.semesterName}
                  </p>
                  <p className="text-slate-500">
                    Units: {reg.unitsJson.map((u) => u.code).join(", ")}
                  </p>
                  {reg.approvalStatus === "PENDING" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyActionId === reg.id}
                        onClick={() => void handleDecideUnitRegistration(reg.id, "APPROVED")}
                        className="px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        Approve Units
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === reg.id}
                        onClick={() => void handleDecideUnitRegistration(reg.id, "REJECTED")}
                        className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Academic Leave, Deferment &amp; Lifecycle Requests ({changeRequests.length})
            </h3>
            {requestsLoading ? (
              <p className="text-slate-500">Loading SIS change requests…</p>
            ) : changeRequests.length === 0 ? (
              <p className="text-slate-500">
                No academic leave, deferment, or transfer requests submitted yet.
              </p>
            ) : (
              changeRequests.map((req) => (
                <div key={req.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex justify-between font-mono tabular-nums">
                    <strong className="text-[#092c60]">
                      {req.changeType.replaceAll("_", " ")} · {req.registrationNumber}
                    </strong>
                    <span className="font-bold text-amber-700">{req.status}</span>
                  </div>
                  <p className="text-slate-700 font-semibold">
                    {req.studentName} ({req.programmeName || "Registered Programme"})
                  </p>
                  <p className="text-slate-600">{req.reason}</p>
                  {req.status === "REQUESTED" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyActionId === req.id}
                        onClick={() => void handleDecideChangeRequest(req.id, "APPROVED")}
                        className="px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        Approve Request
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === req.id}
                        onClick={() => void handleDecideChangeRequest(req.id, "REJECTED")}
                        className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TRANSCRIPTS TAB */}
      {activeTab === "transcripts" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Official Transcript Issuance Register</h3>
              <p className="text-xs text-slate-500">
                Each official transcript request is dual-control reviewed and verified against academic records
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Printer size={14} aria-hidden="true" /> Print Register
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold">
                <tr>
                  <th className="p-4">Request ID</th>
                  <th className="p-4">Student Reg No</th>
                  <th className="p-4">Student Name</th>
                  <th className="p-4">Purpose &amp; Copies</th>
                  <th className="p-4">Requested Date</th>
                  <th className="p-4">Verification Code</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {transcriptRequests.length === 0 ? (
                  <tr>
                    <td className="p-6 text-center text-slate-500" colSpan={8}>
                      No official transcript requests have been submitted yet.
                    </td>
                  </tr>
                ) : (
                  transcriptRequests.map((trx) => (
                    <tr key={trx.id} className="hover:bg-slate-50">
                      <td className="p-4 font-mono tabular-nums font-bold text-emerald-800">{trx.id}</td>
                      <td className="p-4 font-mono tabular-nums font-bold text-blue-900">
                        {trx.studentRegNo}
                      </td>
                      <td className="p-4 font-bold text-slate-900">{trx.studentName}</td>
                      <td className="p-4 text-slate-700">
                        {trx.purpose} ({trx.copies} {trx.copies === 1 ? "copy" : "copies"})
                      </td>
                      <td className="p-4 font-mono tabular-nums text-slate-500">
                        {new Date(trx.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-4 font-mono tabular-nums text-slate-600">
                        {trx.verificationCode ?? "—"}
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                          {trx.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {(trx.status === "REQUESTED" || trx.status === "APPROVED") && (
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busyActionId === trx.id}
                              onClick={() => void handleTranscriptDecision(trx.id, "APPROVE", true)}
                              className="px-2.5 py-1 bg-emerald-600 text-white font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              Approve &amp; Issue
                            </button>
                            {trx.status === "REQUESTED" && (
                              <button
                                type="button"
                                disabled={busyActionId === trx.id}
                                onClick={() => void handleTranscriptDecision(trx.id, "REJECT", false)}
                                className="px-2.5 py-1 border border-red-300 text-red-700 font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
                              >
                                Decline
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CERTIFICATES TAB */}
      {activeTab === "certificates" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-2xl mx-auto space-y-6">
          <div className="border-b pb-4">
            <h3 className="text-base font-bold text-slate-900">Certificate Generation &amp; Conferment</h3>
            <p className="text-xs text-slate-500">
              Generates independent sequence under format{" "}
              <code className="font-mono text-blue-700">HCA/CERT/2026/xxx</code>
            </p>
          </div>

          {certSuccess ? (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" aria-hidden="true" />
              <span>{certSuccess}</span>
            </div>
          ) : (
            <form onSubmit={handleIssueCertificate} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Graduand Full Name
                </label>
                <input
                  type="text"
                  value={certRecipient}
                  onChange={(e) => setCertRecipient(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Student Registration Number
                </label>
                <input
                  type="text"
                  value={certRefStudent}
                  onChange={(e) => setCertRefStudent(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg font-mono font-bold"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Awarded Academic Credential
                </label>
                <input
                  type="text"
                  value={certProgramme}
                  onChange={(e) => setCertProgramme(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={issuingCertificate}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow"
              >
                {issuingCertificate
                  ? "Issuing certificate…"
                  : "Confer & Generate Official Certificate (HCA/CERT/...)"}
              </button>
            </form>
          )}
        </div>
      )}

      {/* VERIFICATION DESK TAB */}
      {activeTab === "verification" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-xl mx-auto space-y-4">
          <div className="border-b pb-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck size={18} className="text-emerald-600" aria-hidden="true" />
              Official Registrar Document Verification
            </h3>
            <p className="text-xs text-slate-500">
              Lookup any transcript verification code, certificate number, signature code, or student registration number
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={docVerifyInput}
              onChange={(e) => setDocVerifyInput(e.target.value)}
              placeholder="Enter credential, signature, or registration code"
              className="w-full text-xs font-mono font-bold p-2.5 border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              disabled={verifyingDoc}
              onClick={() => void handleVerifyDoc()}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shrink-0 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Search size={14} aria-hidden="true" /> {verifyingDoc ? "Verifying…" : "Verify"}
            </button>
          </div>

          {verifyOutcome && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-2 ${
                verifyOutcome.valid
                  ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                  : "bg-red-50 border-red-300 text-red-950"
              }`}
            >
              {verifyOutcome.valid ? (
                <>
                  <div className="flex items-center gap-2 font-bold text-emerald-800">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>AUTHENTIC &amp; CERTIFIED RECORD</span>
                  </div>
                  <div className="text-xs space-y-1 pt-1 border-t border-emerald-200">
                    <div>
                      Document Type: <strong>{verifyOutcome.type}</strong>
                    </div>
                    <div>
                      Holder: <strong>{verifyOutcome.holder}</strong>
                    </div>
                    <div>
                      Reference:{" "}
                      <span className="font-mono font-bold">{verifyOutcome.reference}</span>
                    </div>
                    <div>
                      Detail: <span>{verifyOutcome.detail}</span>
                    </div>
                    <div>
                      Status: <span className="font-bold text-emerald-700">{verifyOutcome.status}</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-red-700 font-semibold">{verifyOutcome.error}</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* STUDENT RECORDS DMS TAB */}
      {activeTab === "student_records" && (
        <ModuleDocumentRepository
          moduleKey="ADMISSIONS_REGISTRAR"
          defaultRecipient="Office of the Academic Registrar"
          title="Student Records, Admissions & Transcripts DMS"
          description="Unified academic records repository for student registration files, admission letters, official transcripts, certificates, and statutory forms."
        />
      )}
    </div>
  );
}
