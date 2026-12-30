import React, { useCallback, useEffect, useState } from "react";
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
  Download,
} from "lucide-react";
import { PortalRole, RegistrationIssuance } from "../../types";
import { useSyncedPortalTab } from "../../context/PortalShellContext";
import { portalApiJson } from "../../lib/portalApi";
import { downloadTranscriptRegisterPdf } from "../student/services/transcriptPdf";
import SemesterRegistrationTab from "./SemesterRegistrationTab";
import ModuleDocumentRepository from "../documents/ModuleDocumentRepository";
import RegistrarEnrolmentQueue from "../admissions/RegistrarEnrolmentQueue";
import SisLifecyclePanel from "../sis/SisLifecyclePanel";
import ParentLinkApprovalPanel from "../parent-portal/ParentLinkApprovalPanel";
import RegistrarQueuePage from "../../features/registration/pages/RegistrarQueuePage";
import RegistrationReviewPage from "../../features/registration/pages/RegistrationReviewPage";

interface RegistrarPortalProps {
  onSwitchPortal?: (role: PortalRole) => void;
}

interface OverviewStudent {
  id: string;
  registrationNumber: string;
  fullName: string;
  programmeName: string;
  campusName: string;
  status: string;
  admissionDate: string;
}

interface OverviewChangeRequest {
  id: string;
  studentId: string;
  changeType: string;
  status: string;
  reason: string;
  requestedByName?: string;
  reviewedByName?: string | null;
  reviewComment?: string | null;
  effectiveDate?: string | null;
  createdAt: string;
  studentName: string;
  registrationNumber: string;
  programmeName?: string | null;
  campusName?: string | null;
}

interface OverviewTranscriptRequest {
  id: string;
  studentRegNo: string;
  studentName: string;
  programme: string;
  purpose: string;
  status: string;
  createdAt: string;
  verificationCode?: string;
  approvedByName?: string;
}

interface RegistrarOverviewResponse {
  chiefRegistrarName: string;
  enrolledStudents: OverviewStudent[];
  changeRequests: OverviewChangeRequest[];
  transcriptRequests: OverviewTranscriptRequest[];
  certificates: RegistrationIssuance[];
}

export default function RegistrarPortal({ onSwitchPortal }: RegistrarPortalProps) {
  const [activeTab, setActiveTab] = useSyncedPortalTab<
    "students" | "registration_review" | "enrolment_queue" | "academic_reg" | "requests" | "transcripts" | "certificates" | "verification" | "student_records" | "sis_lifecycle" | "parent_links"
  >("registrar", "students");
  const [selectedRegistrationId, setSelectedRegistrationId] = useState<string | null>(null);
  const [overview, setOverview] = useState<RegistrarOverviewResponse>({
    chiefRegistrarName: "Office of the Academic Registrar",
    enrolledStudents: [],
    changeRequests: [],
    transcriptRequests: [],
    certificates: [],
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [regNotice, setRegNotice] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    const res = await portalApiJson<RegistrarOverviewResponse>("/api/sis/registrar/overview");
    if (res.ok && res.data) {
      setOverview({
        chiefRegistrarName: res.data.chiefRegistrarName || "Office of the Academic Registrar",
        enrolledStudents: Array.isArray(res.data.enrolledStudents) ? res.data.enrolledStudents : [],
        changeRequests: Array.isArray(res.data.changeRequests) ? res.data.changeRequests : [],
        transcriptRequests: Array.isArray(res.data.transcriptRequests) ? res.data.transcriptRequests : [],
        certificates: Array.isArray(res.data.certificates) ? res.data.certificates : [],
      });
    } else if (res.error) {
      setRegNotice(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Certificate Issuance State
  const [certRecipient, setCertRecipient] = useState("");
  const [certProgramme, setCertProgramme] = useState("");
  const [certRefStudent, setCertRefStudent] = useState("");
  const [certSuccess, setCertSuccess] = useState<string | null>(null);

  // Verification Desk State
  const [docVerifyInput, setDocVerifyInput] = useState("");
  const [verifyOutcome, setVerifyOutcome] = useState<{
    valid: boolean;
    type?: string;
    holder?: string;
    reference?: string;
    detail?: string;
    status?: string;
    error?: string;
  } | null>(null);

  const handleDecideChangeRequest = async (
    requestId: string,
    decision: "APPROVED" | "REJECTED"
  ) => {
    setBusyId(requestId);
    const res = await portalApiJson(`/api/sis/change-requests/${encodeURIComponent(requestId)}/decide`, {
      method: "POST",
      body: {
        decision,
        comment:
          decision === "APPROVED"
            ? "Approved by Office of the Academic Registrar"
            : "Declined by Office of the Academic Registrar",
      },
    });
    setBusyId(null);
    if (!res.ok) {
      setRegNotice(res.error ?? "Unable to update student lifecycle request.");
      return;
    }
    setRegNotice(`Student request ${decision === "APPROVED" ? "approved" : "declined"} cleanly.`);
    await loadOverview();
  };

  const handleDecideTranscriptRequest = async (
    requestId: string,
    decision: "APPROVE" | "REJECT"
  ) => {
    setBusyId(requestId);
    const res = await portalApiJson(
      `/api/sis/transcripts/requests/${encodeURIComponent(requestId)}/approve`,
      {
        method: "POST",
        body:
          decision === "APPROVE"
            ? { decision: "APPROVE", issue: true, comment: "Approved and issued by Registrar" }
            : { decision: "REJECT", comment: "Declined by Registrar" },
      }
    );
    setBusyId(null);
    if (!res.ok) {
      setRegNotice(res.error ?? "Unable to update transcript request.");
      return;
    }
    setRegNotice(
      decision === "APPROVE"
        ? "Official transcript request approved and verification code issued."
        : "Transcript request declined."
    );
    await loadOverview();
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await portalApiJson<RegistrationIssuance>("/api/sis/registrar/certificates", {
      method: "POST",
      body: {
        recipientName: certRecipient,
        identifierReference: certRefStudent,
        programmeOrRole: certProgramme,
      },
    });
    if (!res.ok || !res.data) {
      setRegNotice(res.error ?? "Unable to issue official certificate.");
      return;
    }

    setCertSuccess(`Official Certificate Issued! Number: ${res.data.registrationNumber}`);
    setCertRecipient("");
    setCertRefStudent("");
    setCertProgramme("");
    await loadOverview();
    setTimeout(() => {
      setCertSuccess(null);
    }, 4000);
  };

  const handleVerifyDoc = async () => {
    const clean = docVerifyInput.trim();
    if (!clean) return;
    const res = await portalApiJson<{
      verified: boolean;
      sourceType: string;
      code: string;
      title: string;
      reference: string;
      status: string;
      issuedAt?: string;
      holderMasked: string;
    }>(`/api/platform/verify/${encodeURIComponent(clean)}`);

    if (res.ok && res.data?.verified) {
      setVerifyOutcome({
        valid: true,
        type: res.data.sourceType,
        holder: res.data.holderMasked,
        reference: res.data.code,
        detail: `${res.data.title} · ${res.data.reference}`,
        status: res.data.status,
      });
      return;
    }

    setVerifyOutcome({
      valid: false,
      error: res.error ?? `No official record matching identifier '${clean}' was found in the Registrar archive.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-[#092c60] text-white p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider mb-1">
            <Building2 size={16} />
            <span>MODULE 19 · REGISTRAR PORTAL &amp; ACADEMIC RECORDS</span>
          </div>
          <h1 className="text-2xl font-bold">Office of the Academic Registrar</h1>
          <p className="text-blue-100 text-xs mt-1">
            Official repository for student academic files, transcript registers, certificates &amp; credentials verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSwitchPortal && (
            <>
              <button
                type="button"
                onClick={() => onSwitchPortal("admissions")}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20"
              >
                Admissions Queue
              </button>
              <button
                type="button"
                onClick={() => onSwitchPortal("generator")}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20"
              >
                Central Reg Ledger
              </button>
              <button
                type="button"
                onClick={() => onSwitchPortal("student")}
                className="px-3 py-1.5 bg-[#ffc400] hover:bg-[#ffda54] text-[#092c60] text-xs font-bold rounded-xl"
              >
                Student Portal
              </button>
            </>
          )}
          <div className="flex items-center gap-2 bg-blue-950/60 border border-blue-400/30 px-3 py-1.5 rounded-xl text-xs">
            <ShieldCheck size={16} className="text-amber-400" />
            <span>
              Chief Registrar: <strong>{overview.chiefRegistrarName}</strong>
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

      {/* TABS */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("students")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "students"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users size={16} /> Enrolled Registry ({overview.enrolledStudents.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setSelectedRegistrationId(null);
            setActiveTab("registration_review");
          }}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "registration_review"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ClipboardCheck size={16} /> Registration Review
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("enrolment_queue")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "enrolment_queue"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ShieldCheck size={16} /> Enrolment Approvals
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("academic_reg")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "academic_reg"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <BookOpen size={16} /> Semester Unit Registrations
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("requests")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "requests"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ClipboardCheck size={16} /> Student Requests ({overview.changeRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transcripts")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "transcripts"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileText size={16} /> Transcript Register ({overview.transcriptRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("certificates")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "certificates"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Award size={16} /> Certificate Management ({overview.certificates.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("verification")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "verification"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileCheck size={16} /> Document Verification Desk
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("student_records")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "student_records"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileText size={16} /> Student Records DMS
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("sis_lifecycle")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "sis_lifecycle"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users size={16} /> SIS Lifecycle &amp; IDs
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("parent_links")}
          className={`pb-3 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "parent_links"
              ? "border-blue-600 text-blue-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ShieldCheck size={16} /> Parent Links
        </button>
      </div>

      {/* PHASE 5 REGISTRATION REVIEW QUEUE & DETAIL */}
      {activeTab === "registration_review" &&
        (selectedRegistrationId ? (
          <RegistrationReviewPage
            registrationId={selectedRegistrationId}
            onBack={() => setSelectedRegistrationId(null)}
          />
        ) : (
          <RegistrarQueuePage onSelectRegistration={(id) => setSelectedRegistrationId(id)} />
        ))}

      {/* REGISTRAR FINAL ENROLMENT QUEUE TAB */}
      {activeTab === "enrolment_queue" && <RegistrarEnrolmentQueue mode="registrar" />}

      {/* SEMESTER ACADEMIC REGISTRATIONS TAB */}
      {activeTab === "academic_reg" && <SemesterRegistrationTab />}

      {/* STUDENTS TAB */}
      {activeTab === "students" && (
        <div className="portal-panel bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-900">
              Enrolled Student Registry (Live SIS Database)
            </h3>
            <span className="text-xs text-slate-500">Official Nominal Roll</span>
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-500">Loading student registry...</div>
          ) : overview.enrolledStudents.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No enrolled student profiles recorded in SIS yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold">
                  <tr>
                    <th className="p-4">Reg Number</th>
                    <th className="p-4">Student Name</th>
                    <th className="p-4">Programme</th>
                    <th className="p-4">Campus</th>
                    <th className="p-4">Admission Date</th>
                    <th className="p-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {overview.enrolledStudents.map((stu) => (
                    <tr key={stu.id} className="hover:bg-slate-50">
                      <td className="p-4 font-mono font-bold text-blue-900">
                        {stu.registrationNumber}
                      </td>
                      <td className="p-4 font-bold text-slate-900">{stu.fullName}</td>
                      <td className="p-4 text-slate-800">{stu.programmeName}</td>
                      <td className="p-4 text-slate-600">{stu.campusName}</td>
                      <td className="p-4 font-mono text-slate-600">
                        {String(stu.admissionDate).slice(0, 10)}
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {stu.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STUDENT REQUESTS APPROVALS TAB */}
      {activeTab === "requests" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Student Academic Status, Deferment &amp; Transfer Requests ({overview.changeRequests.length})
          </h3>
          {overview.changeRequests.length === 0 ? (
            <p className="text-slate-500">No student lifecycle change requests submitted yet.</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {overview.changeRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex justify-between items-start gap-2 font-mono">
                    <div>
                      <strong className="text-[#092c60] block">
                        {req.changeType.replaceAll("_", " ")} · {req.registrationNumber}
                      </strong>
                      <span className="text-slate-700 font-sans font-semibold">
                        {req.studentName}
                      </span>
                    </div>
                    <span className="font-bold text-amber-700">{req.status}</span>
                  </div>
                  <p className="text-slate-600">{req.reason}</p>
                  {req.status === "PENDING" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleDecideChangeRequest(req.id, "APPROVED")}
                        className="px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg disabled:opacity-50"
                      >
                        Approve Request
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleDecideChangeRequest(req.id, "REJECTED")}
                        className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 font-semibold rounded-lg disabled:opacity-50"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TRANSCRIPTS TAB */}
      {activeTab === "transcripts" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Official Transcript Issuance Register
              </h3>
              <p className="text-xs text-slate-500">
                Dual-control transcript approval &amp; verification registry
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const filename = downloadTranscriptRegisterPdf({
                    officeName: overview.chiefRegistrarName,
                    requests: overview.transcriptRequests,
                  });
                  setRegNotice(`Official transcript register exported as PDF (${filename}).`);
                }}
                className="px-3 py-1.5 text-xs font-semibold bg-[#092c60] text-white hover:bg-[#1769AA] rounded-lg flex items-center gap-1.5 transition"
              >
                <Download size={14} aria-hidden="true" /> Export Register PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg flex items-center gap-1.5"
              >
                <Printer size={14} aria-hidden="true" /> Print Register
              </button>
            </div>
          </div>

          {overview.transcriptRequests.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No transcript requests have been lodged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold">
                  <tr>
                    <th className="p-4">Request ID</th>
                    <th className="p-4">Student Reg No</th>
                    <th className="p-4">Student Name</th>
                    <th className="p-4">Programme &amp; Purpose</th>
                    <th className="p-4">Verification Code</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {overview.transcriptRequests.map((trx) => (
                    <tr key={trx.id} className="hover:bg-slate-50">
                      <td className="p-4 font-mono font-bold text-emerald-800">{trx.id}</td>
                      <td className="p-4 font-mono font-bold text-blue-900">{trx.studentRegNo}</td>
                      <td className="p-4 font-bold text-slate-900">{trx.studentName}</td>
                      <td className="p-4 text-slate-700">
                        <div>{trx.programme}</div>
                        <div className="text-[11px] text-slate-500">{trx.purpose}</div>
                      </td>
                      <td className="p-4 font-mono text-slate-600">
                        {trx.verificationCode ?? "Pending Issuance"}
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                          {trx.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {trx.status === "PENDING" && (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === trx.id}
                              onClick={() => handleDecideTranscriptRequest(trx.id, "APPROVE")}
                              className="px-2.5 py-1 bg-emerald-600 text-white font-semibold rounded"
                            >
                              Approve &amp; Issue
                            </button>
                            <button
                              type="button"
                              disabled={busyId === trx.id}
                              onClick={() => handleDecideTranscriptRequest(trx.id, "REJECT")}
                              className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 font-semibold rounded"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CERTIFICATES TAB */}
      {activeTab === "certificates" && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-2xl mx-auto space-y-6">
            <div className="border-b pb-4">
              <h3 className="text-base font-bold text-slate-900">
                Certificate Generation &amp; Conferment
              </h3>
              <p className="text-xs text-slate-500">
                Generates independent sequence under format{" "}
                <code className="font-mono text-blue-700">HCA/CERT/YEAR/SEQ</code>
              </p>
            </div>

            {certSuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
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
                    placeholder="Full legal name of graduand"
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
                    onChange={(e) => setCertRefStudent(e.target.value.toUpperCase())}
                    placeholder="HCA/STU/2026/..."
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
                    placeholder="Programme title conferred"
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow"
                >
                  Confer &amp; Generate Official Certificate (HCA/CERT/...)
                </button>
              </form>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <h4 className="text-sm font-bold text-slate-900">
                Issued Certificate Ledger ({overview.certificates.length})
              </h4>
            </div>
            {overview.certificates.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No official certificates issued yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                    <tr>
                      <th className="p-3">Certificate No</th>
                      <th className="p-3">Recipient</th>
                      <th className="p-3">Student Reg</th>
                      <th className="p-3">Award</th>
                      <th className="p-3">Issued</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.certificates.map((cert) => (
                      <tr key={cert.id}>
                        <td className="p-3 font-mono font-bold text-blue-900">
                          {cert.registrationNumber}
                        </td>
                        <td className="p-3 font-bold text-slate-900">{cert.recipientName}</td>
                        <td className="p-3 font-mono text-slate-600">{cert.identifierReference}</td>
                        <td className="p-3 text-slate-700">{cert.programmeOrRole}</td>
                        <td className="p-3 text-slate-500">
                          {String(cert.issuedAt).slice(0, 10)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VERIFICATION DESK TAB */}
      {activeTab === "verification" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-xl mx-auto space-y-4">
          <div className="border-b pb-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck size={18} className="text-emerald-600" />
              Official Registrar Document Verification
            </h3>
            <p className="text-xs text-slate-500">
              Lookup any transcript code, signature ID, student registration number, or certificate reference
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={docVerifyInput}
              onChange={(e) => setDocVerifyInput(e.target.value)}
              placeholder="Enter credential, signature, or registration code..."
              className="w-full text-xs font-mono font-bold p-2.5 border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={() => void handleVerifyDoc()}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shrink-0 flex items-center gap-1.5"
            >
              <Search size={14} /> Verify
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
                    <CheckCircle2 size={16} />
                    <span>AUTHENTIC &amp; CERTIFIED RECORD</span>
                  </div>
                  <div className="text-xs space-y-1 pt-1 border-t border-emerald-200">
                    <div>
                      Record Type: <strong>{verifyOutcome.type}</strong>
                    </div>
                    <div>
                      Holder: <strong>{verifyOutcome.holder}</strong>
                    </div>
                    <div>
                      Reference: <span className="font-mono font-bold">{verifyOutcome.reference}</span>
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

      {activeTab === "sis_lifecycle" && <SisLifecyclePanel />}

      {activeTab === "parent_links" && <ParentLinkApprovalPanel />}
    </div>
  );
}
