import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GitPullRequest,
  GraduationCap,
  Layers,
  Plus,
  Receipt,
  Save,
  Search,
  Send,
  ShieldAlert,
  UploadCloud,
  UserCheck,
  Users,
} from "lucide-react";
import confetti from "canvas-confetti";
import { collegeErpService } from "../../services/collegeErpService";
import { AdmissionApplication, PortalRole } from "../../types";
import { useSyncedPortalTab } from "../../context/PortalShellContext";
import { institutionalEventBus } from "../../services/institutionalEventBus";
import AdmissionOfferLetterModal from "../../components/AdmissionOfferLetterModal";
import ModuleDocumentRepository from "../documents/ModuleDocumentRepository";
import AdmissionsBulkUploadPanel from "./AdmissionsBulkUploadPanel";

interface AdmissionsPortalProps {
  onSwitchPortal?: (role: PortalRole) => void;
}

export const ADMISSION_CATEGORIES = [
  { code: "REGULAR_FULL_TIME", label: "Regular / Full-Time" },
  { code: "MATURE_ENTRY", label: "Mature Entry" },
  { code: "TRANSFER_STUDENT", label: "Transfer Student" },
  { code: "CONTINUING_PART_TIME", label: "Continuing / Part-Time" },
  { code: "SHORT_COURSE", label: "Short Course" },
  { code: "INTERNATIONAL", label: "International" },
  { code: "SCHOLARSHIP_SPONSORED", label: "Scholarship / Sponsored" },
  { code: "GOVERNMENT_PLACEMENT", label: "Government KUCCPS Placement" },
] as const;

interface ApiAdmissionDocument {
  name: string;
  status: "VERIFIED" | "PENDING" | "MISSING";
}

interface ApiAdmissionScreening {
  eligible: boolean;
  recommendedStatus: "ELIGIBLE" | "CONDITIONAL" | "NOT_ELIGIBLE";
  minimumGradeRequired: string;
  applicantMeanGrade: string;
  ruleSummary: string;
  checkedAt: string;
  checkedByName: string;
}

interface ApiAdmissionFeeVerification {
  status: "NOT_APPLICABLE" | "PENDING" | "PAID" | "WAIVED";
  blocking: false;
  reference?: string | null;
  amountKes?: number;
  receiptNumber?: string | null;
  note?: string | null;
}

interface ApiAdmissionApplication {
  id: string;
  applicationNumber: string;
  applicantName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationalIdOrIndex: string;
  programmeName: string;
  departmentName?: string;
  campusName: string;
  intakeName: string;
  studyMode: string;
  meanGrade: string;
  category?: string;
  guardianName?: string | null;
  guardianPhone?: string | null;
  previousSchool?: string | null;
  kcseYear?: string | null;
  sponsorshipType?: string | null;
  conditionalTerms?: string | null;
  tuitionSummaryKes?: number | null;
  screeningResult?: ApiAdmissionScreening | null;
  feeVerification?: ApiAdmissionFeeVerification;
  documents?: ApiAdmissionDocument[];
  status: string;
  missingDocumentsNote?: string | null;
  offerLetterRef?: string | null;
  offerExpiresAt?: string | null;
  generatedStudentRegNo?: string | null;
  linkedStudentId?: string | null;
  submittedAt: string;
  updatedAt: string;
}

interface IntakeRecord {
  id: string;
  code: string;
  name: string;
  academicYear: number;
  reportingDate: string;
  capacity: number;
  enrolledCount: number;
  waitlistCount: number;
  status: "OPEN" | "WAITLIST_ONLY" | "CLOSED";
}

interface InterviewRecord {
  id: string;
  applicationId: string;
  applicationNumber: string;
  applicantName: string;
  programmeName: string;
  scheduledAt: string;
  mode: "IN_PERSON" | "ONLINE" | "PRACTICAL_SCREENING";
  venueOrLink: string;
  panelLead: string;
  status: "SCHEDULED" | "COMPLETED" | "NO_SHOW" | "CANCELLED";
  score?: number | null;
  maxScore: number;
  recommendation?: "RECOMMEND_ADMISSION" | "CONDITIONAL" | "NOT_RECOMMENDED" | null;
}

interface PostOfferRequestRecord {
  id: string;
  applicationId: string;
  applicationNumber: string;
  applicantName: string;
  requestType: "DEFERRAL" | "COURSE_CHANGE" | "APPEAL";
  currentProgramme: string;
  requestedProgramme?: string | null;
  currentIntake: string;
  requestedIntake?: string | null;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decidedByName?: string | null;
}

interface AnalyticsData {
  total: number;
  converted: number;
  offersSent: number;
  conversionRatePct: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, number>;
  byCampus: Record<string, number>;
  pendingInterviews: number;
  pendingRequests: number;
}

const ADMISSION_STATUS_FILTERS = [
  "ALL",
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "DOCUMENTS_REQUIRED",
  "APPROVED",
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "REGISTERED",
  "REJECTED",
] as const;

function toModalApp(item: ApiAdmissionApplication): AdmissionApplication {
  return {
    id: item.id,
    applicationReference: item.applicationNumber,
    applicantName: item.applicantName,
    email: item.email,
    phoneNumber: item.phone,
    nationalIdOrIndex: item.nationalIdOrIndex,
    targetProgramme: item.programmeName,
    targetCampus: item.campusName,
    intake: item.intakeName,
    meanGrade: item.meanGrade,
    status:
      item.status === "OFFER_SENT"
        ? "OFFER_MADE"
        : item.status === "OFFER_ACCEPTED"
        ? "ACCEPTED"
        : (item.status as AdmissionApplication["status"]),
    submittedAt: item.submittedAt,
    applicationFeePaid: item.feeVerification?.status === "PAID",
    generatedStudentRegNo: item.generatedStudentRegNo ?? undefined,
    offerLetterRef: item.offerLetterRef ?? undefined,
    offerExpiresAt: item.offerExpiresAt ?? null,
    conditionalTerms: item.conditionalTerms ?? null,
    tuitionSummaryKes: item.tuitionSummaryKes ?? null,
    category: item.category,
  };
}

export default function AdmissionsPortal({ onSwitchPortal }: AdmissionsPortalProps) {
  const [applications, setApplications] = useState<ApiAdmissionApplication[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    submittedOrReview: 0,
    documentsRequired: 0,
    offersAndAccepted: 0,
    registered: 0,
  });
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useSyncedPortalTab<
    | "applications"
    | "new_apply"
    | "bulk_upload"
    | "interviews"
    | "intakes"
    | "requests"
    | "analytics"
    | "admissions_docs"
  >("admissions", "applications");

  const [selectedOfferApp, setSelectedOfferApp] = useState<AdmissionApplication | null>(null);
  const [docRequestApp, setDocRequestApp] = useState<ApiAdmissionApplication | null>(null);
  const [docRequestNote, setDocRequestNote] = useState(
    "Please upload a certified copy of your KCSE Result Slip and National ID."
  );
  const [reviewApp, setReviewApp] = useState<ApiAdmissionApplication | null>(null);
  const [feeApp, setFeeApp] = useState<ApiAdmissionApplication | null>(null);
  const [feeStatus, setFeeStatus] = useState<"NOT_APPLICABLE" | "PENDING" | "PAID" | "WAIVED">("PAID");
  const [feeRef, setFeeRef] = useState("");
  const [feeNote, setFeeNote] = useState("Optional application fee check (non-blocking).");

  // Intakes, Interviews, Requests, Analytics state
  const [intakes, setIntakes] = useState<IntakeRecord[]>([]);
  const [interviews, setInterviews] = useState<InterviewRecord[]>([]);
  const [requests, setRequests] = useState<PostOfferRequestRecord[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  // Interview scheduling form state
  const [intAppId, setIntAppId] = useState("");
  const [intDate, setIntDate] = useState("2026-05-18T10:00");
  const [intMode, setIntMode] = useState<"IN_PERSON" | "ONLINE" | "PRACTICAL_SCREENING">("IN_PERSON");
  const [intVenue, setIntVenue] = useState("Boardroom 2 · Admissions Wing");

  // New Request form state
  const [reqAppId, setReqAppId] = useState("");
  const [reqType, setReqType] = useState<"DEFERRAL" | "COURSE_CHANGE" | "APPEAL">("COURSE_CHANGE");
  const [reqTargetProg, setReqTargetProg] = useState("Diploma in Cyber Security");
  const [reqTargetIntake, setReqTargetIntake] = useState("January 2027 Intake");
  const [reqReason, setReqReason] = useState("");

  // 5-Section Intake Form State
  const [category, setCategory] = useState<string>("REGULAR_FULL_TIME");
  const [applicantName, setApplicantName] = useState("");
  const [applicantEmail, setApplicantEmail] = useState("");
  const [applicantPhone, setApplicantPhone] = useState("");
  const [nationalIdOrIndex, setNationalIdOrIndex] = useState("");
  const [targetProgramme, setTargetProgramme] = useState(
    "Diploma in Information Communication Technology (DICT)"
  );
  const [targetCampus, setTargetCampus] = useState("Nairobi Main Campus");
  const [intake, setIntake] = useState("September 2026 Intake");
  const [studyMode, setStudyMode] = useState("Full-time");
  const [meanGrade, setMeanGrade] = useState("B+");
  const [kcseYear, setKcseYear] = useState("2025");
  const [previousSchool, setPreviousSchool] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [sponsorshipType, setSponsorshipType] = useState("Self-Sponsored");
  const [docKcseSlip, setDocKcseSlip] = useState<string>("kcse_slip_verified.pdf");
  const [docNationalId, setDocNationalId] = useState<string>("national_id_card.pdf");
  const [docPassportPhoto, setDocPassportPhoto] = useState<string>("passport_photo_clean.jpg");
  const [applicationSuccess, setApplicationSuccess] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const qs = new URLSearchParams({
        status: statusFilter,
        category: categoryFilter,
        q: search.trim(),
        pageSize: "50",
      });
      const res = await fetch(`/api/admissions?${qs.toString()}`, {
        credentials: "include",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to load admissions applications.");
      }
      const items: ApiAdmissionApplication[] = json.data.items ?? [];
      setApplications(items);
      if (items[0]) {
        setIntAppId((prev) => prev || items[0].id);
        setReqAppId((prev) => prev || items[0].id);
      }
      if (json.data.summary) setSummary(json.data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch admissions records.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, search]);

  const loadSecondaryModules = useCallback(async () => {
    try {
      const [intkRes, intvRes, reqRes, anaRes] = await Promise.all([
        fetch("/api/admissions/intakes", { credentials: "include" }),
        fetch("/api/admissions/interviews", { credentials: "include" }),
        fetch("/api/admissions/requests", { credentials: "include" }),
        fetch("/api/admissions/reports/analytics", { credentials: "include" }),
      ]);
      const [intkJson, intvJson, reqJson, anaJson] = await Promise.all([
        intkRes.json().catch(() => null),
        intvRes.json().catch(() => null),
        reqRes.json().catch(() => null),
        anaRes.json().catch(() => null),
      ]);
      if (intkJson?.success) setIntakes(intkJson.data ?? []);
      if (intvJson?.success) setInterviews(intvJson.data ?? []);
      if (reqJson?.success) setRequests(reqJson.data ?? []);
      if (anaJson?.success) setAnalytics(anaJson.data ?? null);
    } catch {
      // non-fatal secondary refresh
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    if (["interviews", "intakes", "requests", "analytics"].includes(activeTab)) {
      loadSecondaryModules();
    }
  }, [activeTab, loadSecondaryModules]);

  const submitFormPayload = async (asDraft: boolean) => {
    setError(null);
    const endpoint = asDraft ? "/api/admissions/draft" : "/api/admissions";
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        applicantName,
        email: applicantEmail,
        phone: applicantPhone,
        nationalIdOrIndex,
        programmeName: targetProgramme,
        campusName: targetCampus,
        intakeName: intake,
        studyMode,
        meanGrade,
        kcseYear,
        previousSchool,
        guardianName,
        guardianPhone,
        sponsorshipType,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || "Unable to save admission application.");
    }
    return json.data as ApiAdmissionApplication & { draftToken?: string | null };
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await submitFormPayload(false);
      collegeErpService.submitOnlineApplication({
        applicantName,
        email: applicantEmail,
        phoneNumber: applicantPhone,
        nationalIdOrIndex,
        targetProgramme,
        targetCampus,
        intake,
        meanGrade,
      });

      setApplicationSuccess(
        `Application ${created.applicationNumber} created and persisted in the Admissions Registry.`
      );
      institutionalEventBus.publish({
        channel: "admissions",
        title: "New Admission Application Submitted",
        summary: `${applicantName} applied for ${targetProgramme} (${created.applicationNumber}).`,
        severity: "ACTION_REQUIRED",
        sourceRole: "Admissions Intake Desk",
        targetStaffName: "Grace Wangari",
        targetStaffRegNo: "HCA/STAFF/2026/007",
        actionLabel: "Review Application",
        actionTab: "applications",
        actionRole: "admissions",
      });
      await loadApplications();
      setTimeout(() => {
        setApplicationSuccess(null);
        setActiveTab("applications");
        setApplicantName("");
        setApplicantEmail("");
        setApplicantPhone("");
        setNationalIdOrIndex("");
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit application.");
    }
  };

  const handleSaveDraft = async () => {
    try {
      const draft = await submitFormPayload(true);
      setStatusNotice(
        `Draft ${draft.applicationNumber} saved (Token: ${draft.draftToken ?? "issued"}).`
      );
      await loadApplications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save draft.");
    }
  };

  const handleUpdateStatus = async (
    appId: string,
    status: string,
    missingDocumentsNote?: string
  ) => {
    try {
      setBusyId(appId);
      setError(null);
      const res = await fetch(`/api/admissions/${encodeURIComponent(appId)}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, missingDocumentsNote }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to update application status.");
      }
      setStatusNotice(
        `Application ${json.data.applicationNumber} moved to ${json.data.status}${
          json.data.offerLetterRef ? ` (${json.data.offerLetterRef})` : ""
        }.`
      );
      await loadApplications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update admission status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRunScreening = async (app: ApiAdmissionApplication) => {
    try {
      setBusyId(app.id);
      setError(null);
      const res = await fetch(`/api/admissions/${encodeURIComponent(app.id)}/screening`, {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to run automated screening.");
      }
      setReviewApp(json.data.application);
      setStatusNotice(
        `Screening result for ${app.applicationNumber}: ${json.data.screening.recommendedStatus} (${json.data.screening.ruleSummary})`
      );
      await loadApplications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Screening failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDocument = async (
    app: ApiAdmissionApplication,
    docName: string,
    status: "VERIFIED" | "PENDING" | "MISSING"
  ) => {
    try {
      setBusyId(app.id);
      setError(null);
      const res = await fetch(`/api/admissions/${encodeURIComponent(app.id)}/documents`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: docName, status }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to update document verification.");
      }
      setReviewApp(json.data);
      setStatusNotice(`Document "${docName}" marked ${status} for ${app.applicationNumber}.`);
      await loadApplications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update document.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveFeeVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeApp) return;
    try {
      setBusyId(feeApp.id);
      setError(null);
      const res = await fetch(
        `/api/admissions/${encodeURIComponent(feeApp.id)}/fee-verification`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: feeStatus,
            reference: feeRef,
            note: feeNote,
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Failed to update fee verification.");
      }
      setStatusNotice(
        `Non-blocking fee verification updated to ${feeStatus} for ${feeApp.applicationNumber}.`
      );
      setFeeApp(null);
      await loadApplications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fee verification failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleConvertToStudent = async (app: ApiAdmissionApplication) => {
    try {
      setBusyId(app.id);
      setError(null);
      const res = await fetch(`/api/admissions/${encodeURIComponent(app.id)}/convert`, {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Failed to convert applicant into student.");
      }

      try {
        confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
      } catch {
        // ignore headless
      }

      setStatusNotice(
        `Official Student Identity Created! Assigned Registration Number: ${json.data.generatedStudentRegNo}`
      );
      await loadApplications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      const res = await fetch("/api/admissions/interviews", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: intAppId,
          scheduledAt: intDate,
          mode: intMode,
          venueOrLink: intVenue,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Failed to schedule interview.");
      setStatusNotice(`Interview scheduled for ${json.data.applicantName}.`);
      await loadSecondaryModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule interview.");
    }
  };

  const handleScoreInterview = async (
    interviewId: string,
    score: number,
    recommendation: "RECOMMEND_ADMISSION" | "CONDITIONAL" | "NOT_RECOMMENDED"
  ) => {
    try {
      const res = await fetch(`/api/admissions/interviews/${encodeURIComponent(interviewId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "COMPLETED", score, recommendation }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Failed to save score.");
      setStatusNotice(`Recorded interview score (${score}/100 · ${recommendation}).`);
      await loadSecondaryModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record interview score.");
    }
  };

  const handleUpdateIntakeStatus = async (
    intakeId: string,
    status: "OPEN" | "WAITLIST_ONLY" | "CLOSED"
  ) => {
    try {
      const res = await fetch(`/api/admissions/intakes/${encodeURIComponent(intakeId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Failed to update intake.");
      setStatusNotice(`Intake ${json.data.name} set to ${status}.`);
      await loadSecondaryModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update intake.");
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admissions/requests", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: reqAppId,
          requestType: reqType,
          requestedProgramme: reqType === "COURSE_CHANGE" ? reqTargetProg : undefined,
          requestedIntake: reqType === "DEFERRAL" ? reqTargetIntake : undefined,
          reason: reqReason,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Failed to submit request.");
      setReqReason("");
      setStatusNotice(`Created ${reqType} request for ${json.data.applicationNumber}.`);
      await loadSecondaryModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create request.");
    }
  };

  const handleDecideRequest = async (requestId: string, status: "APPROVED" | "REJECTED") => {
    try {
      const res = await fetch(`/api/admissions/requests/${encodeURIComponent(requestId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, decisionNote: `Reviewed via Admissions Portal (${status})` }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || "Failed to update request.");
      setStatusNotice(`Request marked ${status}.`);
      await Promise.all([loadSecondaryModules(), loadApplications()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request update failed.");
    }
  };

  const statusTone = (status: string) => {
    switch (status) {
      case "REGISTERED":
        return "bg-emerald-100 text-emerald-800";
      case "OFFER_SENT":
      case "APPROVED":
        return "bg-blue-100 text-blue-800";
      case "OFFER_ACCEPTED":
        return "bg-indigo-100 text-indigo-800";
      case "DOCUMENTS_REQUIRED":
      case "REJECTED":
        return "bg-red-100 text-[#B83232]";
      default:
        return "bg-amber-100 text-amber-800";
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-[#092c60] text-white p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider mb-1">
            <GraduationCap size={16} />
            <span>ADMISSIONS &amp; STUDENT ENROLMENT PORTAL</span>
          </div>
          <h1 className="text-2xl font-bold">HI-TECH College Admissions Management</h1>
          <p className="text-blue-100 text-xs mt-1">
            8 admission pathways, automated KCSE eligibility screening, QR offer letters, interviews, intakes &amp; HCA/STU conversion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSwitchPortal && (
            <>
              <button
                type="button"
                onClick={() => onSwitchPortal("generator")}
                className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20 whitespace-nowrap shrink-0"
              >
                Reg Generator
              </button>
              <button
                type="button"
                onClick={() => onSwitchPortal("registrar")}
                className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20 whitespace-nowrap shrink-0"
              >
                Registrar Portal
              </button>
            </>
          )}
          <a
            href="/api/admissions/reports/export.csv"
            className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download size={15} /> Export CSV
          </a>
          <button
            type="button"
            onClick={() => setActiveTab("bulk_upload")}
            className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet size={15} /> Bulk Upload
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("new_apply")}
            className="px-4 py-2 bg-[#ffc400] hover:bg-[#ffda54] text-[#092c60] text-xs font-bold rounded-xl flex items-center gap-2 shadow whitespace-nowrap shrink-0"
          >
            <Plus size={16} /> New Application
          </button>
        </div>
      </div>

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 text-xs">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-slate-500 font-semibold">Total Applications</div>
          <div className="mt-1 text-2xl font-extrabold text-[#102D50] tabular-nums">
            {summary.total}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-slate-500 font-semibold">Pending / Under Review</div>
          <div className="mt-1 text-2xl font-extrabold text-[#1769AA] tabular-nums">
            {summary.submittedOrReview}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-slate-500 font-semibold">Approved / Offers Active</div>
          <div className="mt-1 text-2xl font-extrabold text-[#102D50] tabular-nums">
            {summary.offersAndAccepted}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-slate-500 font-semibold">Converted Students</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {summary.registered}
          </div>
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-3"
        >
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-[#B83232] text-xs font-semibold flex items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldAlert size={15} /> {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* TABS */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        {[
          { id: "applications", label: `Application Queue (${applications.length})`, icon: Users },
          { id: "new_apply", label: "5-Step Intake Form", icon: FileText },
          { id: "bulk_upload", label: "Bulk CSV / Excel", icon: FileSpreadsheet },
          { id: "interviews", label: "Interviews & Screening", icon: CalendarClock },
          { id: "intakes", label: "Intakes & Waitlist", icon: Layers },
          { id: "requests", label: "Deferrals & Appeals", icon: GitPullRequest },
          { id: "analytics", label: "Analytics & Reports", icon: BarChart3 },
          { id: "admissions_docs", label: "Documents DMS", icon: FileCheck2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`pb-3 px-3 text-xs font-bold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                active
                  ? "border-blue-600 text-blue-800"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon size={15} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* APPLICATIONS QUEUE TAB */}
      {activeTab === "applications" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">
                2026 Intake Applications &amp; Review Workflow
              </h3>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <select
                  aria-label="Filter by admission category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="ALL">All 8 Categories</option>
                  {ADMISSION_CATEGORIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search reference, name, email..."
                    className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ADMISSION_STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? "bg-[#102D50] text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {st.replaceAll("_", " ")}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Loading admissions applications...
            </div>
          ) : applications.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No admissions applications matched your selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold">
                  <tr>
                    <th className="p-4">Reference</th>
                    <th className="p-4">Applicant &amp; Category</th>
                    <th className="p-4">Target Programme</th>
                    <th className="p-4">Campus &amp; Intake</th>
                    <th className="p-4">Grade &amp; Screening</th>
                    <th className="p-4">Status &amp; Fee</th>
                    <th className="p-4 text-right">Workflow Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {applications.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50">
                      <td className="p-4 font-mono font-bold text-blue-900">
                        {app.applicationNumber}
                      </td>
                      <td className="p-4">
                        <strong className="text-slate-900 block">{app.applicantName}</strong>
                        <span className="text-[11px] text-slate-500 block">{app.email}</span>
                        <span className="text-[10px] font-semibold text-slate-600">
                          {(app.category ?? "REGULAR_FULL_TIME").replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="p-4 font-semibold text-slate-800">{app.programmeName}</td>
                      <td className="p-4 text-slate-600">
                        <span className="block">{app.campusName}</span>
                        <span className="text-[11px] text-slate-400">{app.intakeName}</span>
                      </td>
                      <td className="p-4">
                        <span className="font-mono font-bold text-slate-800 block">
                          Grade {app.meanGrade}
                        </span>
                        {app.screeningResult ? (
                          <span className="text-[10px] font-semibold text-emerald-700">
                            {app.screeningResult.recommendedStatus} (min {app.screeningResult.minimumGradeRequired})
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => handleRunScreening(app)}
                            className="mt-0.5 text-[10px] font-semibold text-blue-700 hover:underline"
                          >
                            Run Eligibility Check
                          </button>
                        )}
                      </td>
                      <td className="p-4 space-y-1">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${statusTone(app.status)}`}>
                          {app.status}
                        </span>
                        <div className="text-[10px] text-slate-500">
                          Fee: {app.feeVerification?.status ?? "NOT_APPLICABLE"} (Non-blocking)
                        </div>
                        {app.generatedStudentRegNo && (
                          <span className="block font-mono text-[10px] text-emerald-800 font-bold">
                            {app.generatedStudentRegNo}
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setReviewApp(app)}
                            className="px-2 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <ClipboardCheck size={12} /> Review &amp; Docs
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFeeApp(app);
                              setFeeStatus(app.feeVerification?.status ?? "PAID");
                              setFeeRef(app.feeVerification?.reference ?? "");
                            }}
                            className="px-2 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <Receipt size={12} /> Fee Note
                          </button>

                          {["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED"].includes(app.status) && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === app.id}
                                onClick={() => setDocRequestApp(app)}
                                className="px-2 py-1 text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 rounded whitespace-nowrap shrink-0"
                              >
                                Request Docs
                              </button>
                              <button
                                type="button"
                                disabled={busyId === app.id}
                                onClick={() => handleUpdateStatus(app.id, "APPROVED")}
                                className="px-2.5 py-1 text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded whitespace-nowrap shrink-0"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyId === app.id}
                                onClick={() => handleUpdateStatus(app.id, "OFFER_SENT")}
                                className="px-2.5 py-1 text-xs font-semibold bg-[#102D50] text-white hover:bg-[#1769AA] rounded whitespace-nowrap shrink-0"
                              >
                                Send Offer
                              </button>
                            </>
                          )}

                          {app.status === "APPROVED" && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === app.id}
                                onClick={() => handleUpdateStatus(app.id, "OFFER_SENT")}
                                className="px-2.5 py-1 text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded whitespace-nowrap shrink-0"
                              >
                                Send Offer
                              </button>
                              <button
                                type="button"
                                disabled={busyId === app.id}
                                onClick={() => handleConvertToStudent(app)}
                                className="px-3 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              >
                                <UserCheck size={13} /> Convert to Student
                              </button>
                            </>
                          )}

                          {["OFFER_SENT", "OFFER_ACCEPTED", "REGISTERED"].includes(app.status) && (
                            <button
                              type="button"
                              onClick={() => setSelectedOfferApp(toModalApp(app))}
                              className="px-2 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              <Eye size={12} /> Offer Letter
                            </button>
                          )}

                          {app.status === "OFFER_SENT" && (
                            <button
                              type="button"
                              disabled={busyId === app.id}
                              onClick={() => handleUpdateStatus(app.id, "OFFER_ACCEPTED")}
                              className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded whitespace-nowrap shrink-0"
                            >
                              Accept Offer
                            </button>
                          )}

                          {["OFFER_SENT", "OFFER_ACCEPTED"].includes(app.status) && (
                            <button
                              type="button"
                              disabled={busyId === app.id}
                              onClick={() => handleConvertToStudent(app)}
                              className="px-3 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              <UserCheck size={13} /> Convert
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 5-SECTION INTAKE FORM TAB */}
      {activeTab === "new_apply" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-3xl mx-auto space-y-6">
          <div className="border-b pb-4">
            <h3 className="text-base font-bold text-slate-900">
              5-Section Student Admission Intake Application
            </h3>
            <p className="text-xs text-slate-500">
              Supports all 8 admission pathways, draft saving, and instant registry submission.
            </p>
          </div>

          {applicationSuccess ? (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs flex items-center gap-3">
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
              <span>{applicationSuccess}</span>
            </div>
          ) : (
            <form onSubmit={handleApply} className="space-y-6">
              {/* Section 1 */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Category &amp; Programme Selection
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Admission Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      {ADMISSION_CATEGORIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Target Programme</label>
                    <select
                      value={targetProgramme}
                      onChange={(e) => setTargetProgramme(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option>Diploma in Information Communication Technology (DICT)</option>
                      <option>Diploma in Cyber Security</option>
                      <option>Diploma in Business Management</option>
                      <option>Diploma in Artificial Intelligence &amp; Machine Learning</option>
                      <option>Certificate in Information Technology</option>
                      <option>Certified Public Accountants (CPA)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Campus</label>
                    <select
                      value={targetCampus}
                      onChange={(e) => setTargetCampus(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option>Nairobi Main Campus</option>
                      <option>Westlands Technology Park Campus</option>
                      <option>Mombasa Coastal Campus</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Intake</label>
                      <select
                        value={intake}
                        onChange={(e) => setIntake(e.target.value)}
                        className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
                      >
                        <option>May 2026 Intake</option>
                        <option>September 2026 Intake</option>
                        <option>January 2027 Intake</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Study Mode</label>
                      <select
                        value={studyMode}
                        onChange={(e) => setStudyMode(e.target.value)}
                        className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
                      >
                        <option>Full-time</option>
                        <option>Evening</option>
                        <option>Part-time</option>
                        <option>Online</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2 */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Applicant Personal Details
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Full Applicant Name *</label>
                    <input
                      type="text"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder="e.g. Dennis Mutiso"
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">National ID / KCSE Index *</label>
                    <input
                      type="text"
                      value={nationalIdOrIndex}
                      onChange={(e) => setNationalIdOrIndex(e.target.value)}
                      placeholder="e.g. KCSE-2025-901823"
                      className="w-full p-2.5 border border-slate-300 rounded-lg font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Email Address *</label>
                    <input
                      type="email"
                      value={applicantEmail}
                      onChange={(e) => setApplicantEmail(e.target.value)}
                      placeholder="applicant@domain.com"
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Mobile Phone Number *</label>
                    <input
                      type="text"
                      value={applicantPhone}
                      onChange={(e) => setApplicantPhone(e.target.value)}
                      placeholder="+254 7XX XXX XXX"
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Section 3 */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  3. Academic Background
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">KCSE Mean Grade</label>
                    <select
                      value={meanGrade}
                      onChange={(e) => setMeanGrade(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      {["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D"].map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Exam Year</label>
                    <input
                      type="text"
                      value={kcseYear}
                      onChange={(e) => setKcseYear(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Previous School / College</label>
                    <input
                      type="text"
                      value={previousSchool}
                      onChange={(e) => setPreviousSchool(e.target.value)}
                      placeholder="e.g. Alliance High School"
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4 */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  4. Guardian / Sponsor Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Guardian / Sponsor Name</label>
                    <input
                      type="text"
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder="Full name"
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Guardian Phone</label>
                    <input
                      type="text"
                      value={guardianPhone}
                      onChange={(e) => setGuardianPhone(e.target.value)}
                      placeholder="+254 7XX XXX XXX"
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Sponsorship Type</label>
                    <select
                      value={sponsorshipType}
                      onChange={(e) => setSponsorshipType(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option>Self-Sponsored</option>
                      <option>HELB / Government KUCCPS</option>
                      <option>County / NGO Bursary</option>
                      <option>Employer Sponsored</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 5 */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b pb-2">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <FileCheck2 size={15} className="text-blue-700" />
                    5. Supporting Documents Checklist
                  </h4>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                    TVETA Verified
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {[
                    { label: "1. KCSE Result Slip", val: docKcseSlip, setVal: setDocKcseSlip, accept: ".pdf,.jpg,.jpeg,.png" },
                    { label: "2. National ID / Birth Cert", val: docNationalId, setVal: setDocNationalId, accept: ".pdf,.jpg,.jpeg,.png" },
                    { label: "3. Passport Photograph", val: docPassportPhoto, setVal: setDocPassportPhoto, accept: ".jpg,.jpeg,.png" },
                  ].map((doc) => (
                    <div key={doc.label} className="bg-white p-3 rounded-lg border border-slate-200 space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-800 block">{doc.label}</span>
                      <label className="flex items-center gap-2 p-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                        <UploadCloud size={16} className="text-blue-600 shrink-0" />
                        <span className="text-[10px] text-slate-600 truncate font-mono">{doc.val}</span>
                        <input
                          type="file"
                          className="hidden"
                          accept={doc.accept}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) doc.setVal(file.name);
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("applications")}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Save size={14} /> Save Draft
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Send size={14} /> Submit Application
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* BULK UPLOAD TAB */}
      {activeTab === "bulk_upload" && (
        <AdmissionsBulkUploadPanel
          onStudentsCommitted={async (created) => {
            setStatusNotice(
              `Bulk registration committed ${created.length} student record(s) to the Admissions & Student Registry.`
            );
            await loadApplications();
          }}
          onViewQueue={() => setActiveTab("applications")}
        />
      )}

      {/* INTERVIEWS TAB */}
      {activeTab === "interviews" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleScheduleInterview} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Schedule Applicant Interview</h3>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Applicant</label>
              <select
                value={intAppId}
                onChange={(e) => setIntAppId(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.applicationNumber} · {a.applicantName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Date &amp; Time</label>
              <input
                type="datetime-local"
                value={intDate}
                onChange={(e) => setIntDate(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Interview Mode</label>
              <select
                value={intMode}
                onChange={(e) => setIntMode(e.target.value as typeof intMode)}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="IN_PERSON">In Person</option>
                <option value="ONLINE">Online Video Panel</option>
                <option value="PRACTICAL_SCREENING">Practical Assessment</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Venue / Meeting Link</label>
              <input
                type="text"
                value={intVenue}
                onChange={(e) => setIntVenue(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#092c60] hover:bg-[#1769AA] text-white font-bold rounded-lg whitespace-nowrap shrink-0"
            >
              Schedule Interview
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Scheduled Interviews ({interviews.length})</h3>
            </div>
            {interviews.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No applicant interviews scheduled yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {interviews.map((item) => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-mono font-bold text-blue-900">{item.applicationNumber}</div>
                      <div className="font-bold text-slate-900">{item.applicantName}</div>
                      <div className="text-slate-500">
                        {item.programmeName} · {item.mode.replaceAll("_", " ")} · {item.venueOrLink}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Scheduled: {new Date(item.scheduledAt).toLocaleString()} · Status: <strong>{item.status}</strong>
                        {typeof item.score === "number" ? ` · Score ${item.score}/${item.maxScore} (${item.recommendation})` : ""}
                      </div>
                    </div>
                    {item.status === "SCHEDULED" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleScoreInterview(item.id, 84, "RECOMMEND_ADMISSION")}
                          className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg whitespace-nowrap shrink-0"
                        >
                          Pass (84/100)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleScoreInterview(item.id, 62, "CONDITIONAL")}
                          className="px-3 py-1.5 bg-amber-100 text-amber-900 font-bold rounded-lg whitespace-nowrap shrink-0"
                        >
                          Conditional
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* INTAKES & WAITLIST TAB */}
      {activeTab === "intakes" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {intakes.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-blue-800">{item.code}</span>
                  <h4 className="text-sm font-bold text-slate-900">{item.name}</h4>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px] text-slate-800">
                  {item.status}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl text-center">
                <div>
                  <span className="text-[10px] text-slate-500 block">Capacity</span>
                  <strong className="text-sm tabular-nums text-slate-900">{item.capacity}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Enrolled</span>
                  <strong className="text-sm tabular-nums text-emerald-700">{item.enrolledCount}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Waitlist</span>
                  <strong className="text-sm tabular-nums text-amber-700">{item.waitlistCount}</strong>
                </div>
              </div>
              <div className="text-slate-600">Reporting Date: <strong>{item.reportingDate}</strong></div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(["OPEN", "WAITLIST_ONLY", "CLOSED"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleUpdateIntakeStatus(item.id, st)}
                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap shrink-0 ${
                      item.status === st
                        ? "bg-[#092c60] text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {st.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DEFERRALS & APPEALS TAB */}
      {activeTab === "requests" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateRequest} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Log Deferral / Course Change / Appeal</h3>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Applicant</label>
              <select
                value={reqAppId}
                onChange={(e) => setReqAppId(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.applicationNumber} · {a.applicantName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Request Type</label>
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as typeof reqType)}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="COURSE_CHANGE">Course / Programme Transfer</option>
                <option value="DEFERRAL">Intake Deferral</option>
                <option value="APPEAL">Admission Decision Appeal</option>
              </select>
            </div>
            {reqType === "COURSE_CHANGE" && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Requested Programme</label>
                <input
                  type="text"
                  value={reqTargetProg}
                  onChange={(e) => setReqTargetProg(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
            )}
            {reqType === "DEFERRAL" && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Requested Intake</label>
                <input
                  type="text"
                  value={reqTargetIntake}
                  onChange={(e) => setReqTargetIntake(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
            )}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Reason / Justification</label>
              <textarea
                rows={3}
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                required
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#092c60] text-white font-bold rounded-lg whitespace-nowrap shrink-0"
            >
              Submit Request
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">Post-Offer Requests ({requests.length})</h3>
            </div>
            {requests.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No deferral, course change, or appeal requests submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {requests.map((r) => (
                  <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-mono font-bold text-blue-900">
                        {r.applicationNumber} · {r.requestType}
                      </div>
                      <div className="font-bold text-slate-900">{r.applicantName}</div>
                      <div className="text-slate-600">{r.reason}</div>
                      <div className="text-[11px] text-slate-500">
                        Status: <strong>{r.status}</strong>
                        {r.requestedProgramme ? ` · Target: ${r.requestedProgramme}` : ""}
                        {r.requestedIntake ? ` · Target Intake: ${r.requestedIntake}` : ""}
                      </div>
                    </div>
                    {r.status === "PENDING" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDecideRequest(r.id, "APPROVED")}
                          className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg whitespace-nowrap shrink-0"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecideRequest(r.id, "REJECTED")}
                          className="px-3 py-1.5 bg-red-100 text-[#B83232] font-bold rounded-lg whitespace-nowrap shrink-0"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ANALYTICS TAB */}
      {activeTab === "analytics" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-slate-500">Conversion Rate</span>
              <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                {analytics?.conversionRatePct ?? 0}%
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-slate-500">Offers Issued</span>
              <div className="text-2xl font-extrabold text-[#102D50] tabular-nums mt-1">
                {analytics?.offersSent ?? 0}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-slate-500">Scheduled Interviews</span>
              <div className="text-2xl font-extrabold text-[#1769AA] tabular-nums mt-1">
                {analytics?.pendingInterviews ?? 0}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-slate-500">Pending Appeals / Transfers</span>
              <div className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
                {analytics?.pendingRequests ?? 0}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <h4 className="text-sm font-bold text-slate-900">Breakdown by Campus</h4>
              {Object.entries(analytics?.byCampus ?? {}).map(([campus, count]) => (
                <div key={campus} className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-700 font-medium">{campus}</span>
                  <strong className="tabular-nums text-slate-900">{count}</strong>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <h4 className="text-sm font-bold text-slate-900">Breakdown by Admission Category</h4>
              {Object.entries(analytics?.byCategory ?? {}).map(([cat, count]) => (
                <div key={cat} className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-700 font-medium">{cat.replaceAll("_", " ")}</span>
                  <strong className="tabular-nums text-slate-900">{count}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DOCUMENTS DMS TAB */}
      {activeTab === "admissions_docs" && (
        <ModuleDocumentRepository
          moduleKey="ADMISSIONS_REGISTRAR"
          allowedCategories={["ADMISSION_LETTER", "STUDENT_REGISTRATION_RECORD", "SCHOLARSHIP_BURSARY_DOC"]}
          defaultRecipient="Admissions & Enrolment Desk"
          title="Admissions & Applicant Verification DMS"
          description="Verify applicant KCSE slips, national IDs, birth certificates, passport photos, and issued admission offer letters."
        />
      )}

      {/* APPLICATION REVIEW & DOCUMENT CHECKLIST MODAL */}
      {reviewApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono font-bold text-blue-900">{reviewApp.applicationNumber}</div>
                <h3 className="text-base font-bold text-slate-900">{reviewApp.applicantName}</h3>
                <p className="text-slate-500">{reviewApp.programmeName} · Grade {reviewApp.meanGrade}</p>
              </div>
              <button
                type="button"
                onClick={() => setReviewApp(null)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 font-semibold"
              >
                Close
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <strong className="text-slate-800">Automated Eligibility Screening</strong>
                <button
                  type="button"
                  disabled={busyId === reviewApp.id}
                  onClick={() => handleRunScreening(reviewApp)}
                  className="px-2.5 py-1 bg-[#092c60] text-white font-bold rounded-lg whitespace-nowrap shrink-0"
                >
                  Run Screening
                </button>
              </div>
              {reviewApp.screeningResult ? (
                <div className="text-slate-700">
                  <strong>{reviewApp.screeningResult.recommendedStatus}</strong> · {reviewApp.screeningResult.ruleSummary}
                </div>
              ) : (
                <div className="text-slate-500">Not screened yet. Click Run Screening to verify KCSE entry rules.</div>
              )}
            </div>

            <div className="space-y-2">
              <strong className="text-slate-800 block">Supporting Documents Checklist</strong>
              {(reviewApp.documents ?? []).map((doc) => (
                <div key={doc.name} className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5">
                  <div>
                    <strong className="text-slate-800">{doc.name}</strong>
                    <span className="ml-2 text-[11px] font-bold text-slate-500">{doc.status}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(["VERIFIED", "PENDING", "MISSING"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={busyId === reviewApp.id}
                        onClick={() => handleToggleDocument(reviewApp, doc.name, st)}
                        className={`px-2 py-1 rounded text-[10px] font-bold ${
                          doc.status === st
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NON-BLOCKING FEE VERIFICATION MODAL */}
      {feeApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveFeeVerification}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <h3 className="text-base font-bold text-[#102D50]">
              Non-Blocking Application Fee Record · {feeApp.applicationNumber}
            </h3>
            <p className="text-slate-600">
              Recording fee verification is strictly informational and never blocks admissions review or offer issuance.
            </p>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Verification Status</label>
              <select
                value={feeStatus}
                onChange={(e) => setFeeStatus(e.target.value as typeof feeStatus)}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="NOT_APPLICABLE">Not Applicable</option>
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid (M-Pesa / Bank Receipt)</option>
                <option value="WAIVED">Waived (Scholarship / Government)</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Receipt / Transaction Reference</label>
              <input
                type="text"
                value={feeRef}
                onChange={(e) => setFeeRef(e.target.value)}
                placeholder="e.g. MPESA-SHR76YQ12P"
                className="w-full p-2.5 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Note</label>
              <input
                type="text"
                value={feeNote}
                onChange={(e) => setFeeNote(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeeApp(null)}
                className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#092c60] text-white rounded-xl font-bold"
              >
                Save Fee Note
              </button>
            </div>
          </form>
        </div>
      )}

      {/* INLINE MISSING DOCUMENTS REQUEST MODAL */}
      {docRequestApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[#102D50]">
              Request Missing Documents · {docRequestApp.applicationNumber}
            </h3>
            <p className="text-xs text-slate-600">
              Specify the missing certificates or verification documents for{" "}
              <strong>{docRequestApp.applicantName}</strong>.
            </p>
            <textarea
              rows={3}
              value={docRequestNote}
              onChange={(e) => setDocRequestNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDocRequestApp(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = docRequestApp;
                  setDocRequestApp(null);
                  await handleUpdateStatus(target.id, "DOCUMENTS_REQUIRED", docRequestNote);
                }}
                className="rounded-xl bg-[#B83232] px-4 py-2 text-xs font-semibold text-white"
              >
                Send Document Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORMAL ADMISSION OFFER LETTER MODAL */}
      <AdmissionOfferLetterModal
        application={selectedOfferApp}
        onClose={() => setSelectedOfferApp(null)}
      />
    </div>
  );
}
