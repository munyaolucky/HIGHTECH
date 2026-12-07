import React, { useState } from "react";
import confetti from "canvas-confetti";
import { COURSES_CATALOGUE, COLLEGE_INFO } from "../../data/college";
import { collegeErpService } from "../../services/collegeErpService";
import { CourseProgramme } from "../../types";
import {
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Lock,
  Save,
  RotateCcw,
} from "lucide-react";

interface ApplyProps {
  selectedCourse?: CourseProgramme | null;
  initialProgrammeName?: string;
  onNavigateToPortalGuide: () => void;
  onLaunchStudentDashboard: () => void;
}

const ADMISSION_CATEGORIES = [
  { code: "REGULAR_FULL_TIME", label: "Regular / Full-Time" },
  { code: "MATURE_ENTRY", label: "Mature Entry" },
  { code: "TRANSFER_STUDENT", label: "Transfer Student" },
  { code: "CONTINUING_PART_TIME", label: "Continuing / Part-Time" },
  { code: "SHORT_COURSE", label: "Short Course" },
  { code: "INTERNATIONAL", label: "International" },
  { code: "SCHOLARSHIP_SPONSORED", label: "Scholarship / Sponsored" },
  { code: "GOVERNMENT_PLACEMENT", label: "Government KUCCPS Placement" },
] as const;

export default function Apply({
  selectedCourse,
  initialProgrammeName,
  onNavigateToPortalGuide,
  onLaunchStudentDashboard,
}: ApplyProps) {
  const [category, setCategory] = useState("REGULAR_FULL_TIME");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [kcseYear, setKcseYear] = useState("2025");
  const [kcseIndex, setKcseIndex] = useState("");
  const [meanGrade, setMeanGrade] = useState("C+");
  const [previousSchool, setPreviousSchool] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [sponsorshipType, setSponsorshipType] = useState("Self-Sponsored");
  const [courseId, setCourseId] = useState(selectedCourse?.id || COURSES_CATALOGUE[0].id);
  const [customProgramme, setCustomProgramme] = useState<string>(initialProgrammeName || "");
  const [campus, setCampus] = useState(COLLEGE_INFO.campuses[0].name);
  const [intake, setIntake] = useState("September 2026");
  const [mode, setMode] = useState("Full-time");

  const [draftAppNum, setDraftAppNum] = useState<string | null>(null);
  const [draftToken, setDraftToken] = useState<string | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [resumeRef, setResumeRef] = useState("");
  const [resumeEmail, setResumeEmail] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedAppRef, setSubmittedAppRef] = useState<string | null>(null);

  React.useEffect(() => {
    if (selectedCourse?.id) setCourseId(selectedCourse.id);
    if (initialProgrammeName) setCustomProgramme(initialProgrammeName);
  }, [selectedCourse, initialProgrammeName]);

  const resolvedCourseTitle =
    customProgramme && !COURSES_CATALOGUE.some((c) => c.id === courseId && c.title === customProgramme)
      ? customProgramme
      : COURSES_CATALOGUE.find((c) => c.id === courseId)?.title ||
        "Diploma in Information Communication Technology (DICT)";

  const buildPayload = () => ({
    category,
    applicantName: fullName,
    email,
    phone: phoneNumber,
    nationalIdOrIndex: kcseIndex || nationalId || `KCSE-${kcseYear}`,
    programmeName: resolvedCourseTitle,
    campusName: campus,
    intakeName: `${intake} Intake`,
    studyMode: mode,
    meanGrade,
    kcseYear,
    previousSchool,
    guardianName,
    guardianPhone,
    sponsorshipType,
    applicationNumber: draftAppNum ?? undefined,
    draftToken: draftToken ?? undefined,
  });

  const handleSaveDraft = async () => {
    setSubmitError(null);
    setDraftNotice(null);
    if (!fullName.trim() || !email.trim()) {
      setSubmitError("Enter your full name and email address before saving a draft.");
      return;
    }
    try {
      const res = await fetch("/api/admissions/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to save application draft.");
      }
      setDraftAppNum(json.data.applicationNumber);
      setDraftToken(json.data.draftToken);
      setDraftNotice(
        `Draft saved! Reference: ${json.data.applicationNumber} (use your email to resume anytime).`
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to save draft.");
    }
  };

  const handleResumeDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setDraftNotice(null);
    try {
      const qs = new URLSearchParams({ ref: resumeRef.trim(), email: resumeEmail.trim() });
      const res = await fetch(`/api/admissions/draft?${qs.toString()}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Saved draft not found.");
      }
      const d = json.data;
      setDraftAppNum(d.applicationNumber);
      setDraftToken(d.draftToken ?? null);
      setCategory(d.category || "REGULAR_FULL_TIME");
      setFullName(d.applicantName || "");
      setEmail(d.email || "");
      setPhoneNumber(d.phone || "");
      setKcseIndex(d.nationalIdOrIndex || "");
      setMeanGrade(d.meanGrade || "C+");
      setPreviousSchool(d.previousSchool || "");
      setGuardianName(d.guardianName || "");
      setGuardianPhone(d.guardianPhone || "");
      setResumeOpen(false);
      setDraftNotice(`Resumed saved draft ${d.applicationNumber}. Review and submit when ready.`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unable to resume draft.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/admissions/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to submit online application.");
      }

      collegeErpService.submitOnlineApplication({
        applicantName: fullName,
        email,
        phoneNumber,
        nationalIdOrIndex: kcseIndex || nationalId || `KCSE-${kcseYear}`,
        targetProgramme: resolvedCourseTitle,
        targetCampus: campus,
        intake: `${intake} Intake`,
        meanGrade,
      });

      setSubmittedAppRef(json.data.applicationNumber);
      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {
        // ignore headless
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Network error submitting application.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentCourse = COURSES_CATALOGUE.find((c) => c.id === courseId);

  return (
    <div className="space-y-10 pb-16">
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-3">
            <span className="inline-block bg-red-600/30 text-red-200 border border-red-500/40 text-xs font-bold px-3 py-1 rounded uppercase tracking-wider">
              2026 Online Admissions Portal
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Apply for Admission to HI-TECH College
            </h1>
            <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
              Choose your admission pathway, save a draft anytime, and submit to receive your tracking reference number immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResumeOpen((v) => !v)}
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <RotateCcw size={15} /> Resume Saved Draft
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        {resumeOpen && (
          <form
            onSubmit={handleResumeDraft}
            className="bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row items-end gap-3 text-xs"
          >
            <div className="flex-1 w-full">
              <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                Draft Reference (e.g. APP-2026-0110)
              </label>
              <input
                type="text"
                required
                value={resumeRef}
                onChange={(e) => setResumeRef(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex-1 w-full">
              <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                Applicant Email
              </label>
              <input
                type="email"
                required
                value={resumeEmail}
                onChange={(e) => setResumeEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#153b70] text-white font-bold rounded-lg whitespace-nowrap shrink-0"
            >
              Load Draft
            </button>
          </form>
        )}

        {draftNotice && (
          <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-900">
            {draftNotice}
          </div>
        )}

        {submittedAppRef ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-8 sm:p-10 space-y-6">
            <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="text-center space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Application Successfully Submitted!
              </span>
              <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
                Congratulations, {fullName}!
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Your admission request has been queued in the HI-TECH Admissions &amp; Registrar ERP system.
              </p>
            </div>

            <div className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-xl p-5 text-center space-y-1.5 max-w-md mx-auto">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-200">
                Official Application Reference Number
              </span>
              <div className="font-mono text-xl sm:text-2xl font-black text-[#153b70] dark:text-blue-300">
                {submittedAppRef}
              </div>
              <p className="text-[11px] text-blue-700 dark:text-blue-300">
                Programme: <strong>{currentCourse?.title || resolvedCourseTitle}</strong> ({campus})
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-5 space-y-3 text-xs text-slate-700 dark:text-slate-200">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Next Step: Tracking &amp; Enrolment</span>
              </h3>
              <ol className="list-decimal list-inside space-y-2 text-slate-600 dark:text-slate-300 pl-1 leading-relaxed">
                <li>Use your reference <strong>{submittedAppRef}</strong> on the Admissions page to track status updates anytime.</li>
                <li>Our Admissions Office verifies academic qualifications and issues your QR-verified Offer Letter.</li>
                <li>Accept your offer to receive your institutional student ID (HCA/STU/2026/...) and portal access.</li>
              </ol>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onLaunchStudentDashboard}
                className="w-full sm:w-auto bg-[#153b70] hover:bg-[#0f274a] text-white px-6 py-3 rounded-xl font-bold text-xs tracking-wide transition shadow-md flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>Student Portal Sign In</span>
              </button>
              <button
                type="button"
                onClick={onNavigateToPortalGuide}
                className="w-full sm:w-auto bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 px-5 py-3 rounded-xl font-semibold text-xs transition"
              >
                Read Portal Access Guide
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-6 sm:p-10 space-y-8"
          >
            {/* Section 1: Category & Programme */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  1. Admission Category &amp; Course Choice
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label htmlFor="apply-category" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Admission Pathway / Category *
                  </label>
                  <select
                    id="apply-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {ADMISSION_CATEGORIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="apply-programme" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Selected Academic Programme *
                  </label>
                  <select
                    id="apply-programme"
                    value={customProgramme && !COURSES_CATALOGUE.some((c) => c.title === customProgramme) ? "__custom__" : courseId}
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        setCustomProgramme("");
                        setCourseId(e.target.value);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                  >
                    {customProgramme && !COURSES_CATALOGUE.some((c) => c.title === customProgramme) && (
                      <option value="__custom__">{customProgramme} (Department Selection)</option>
                    )}
                    {COURSES_CATALOGUE.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} — {c.level} ({c.duration})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="apply-campus" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Preferred Campus *
                  </label>
                  <select
                    id="apply-campus"
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {COLLEGE_INFO.campuses.map((camp) => (
                      <option key={camp.name} value={camp.name}>{camp.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="apply-intake" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Intake Period *
                    </label>
                    <select
                      id="apply-intake"
                      value={intake}
                      onChange={(e) => setIntake(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      <option value="May 2026">May 2026 Intake</option>
                      <option value="September 2026">September 2026 Intake</option>
                      <option value="January 2027">January 2027 Intake</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="apply-mode" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Study Mode *
                    </label>
                    <select
                      id="apply-mode"
                      value={mode}
                      onChange={(e) => setMode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Evening">Evening</option>
                      <option value="Part-time">Part-time / Weekend</option>
                      <option value="Online">Online / Distance</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Personal Details */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  2. Applicant Personal Details
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label htmlFor="apply-full-name" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Full Legal Name (as on KCSE Certificate) *
                  </label>
                  <input
                    id="apply-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Kelvin Kipchumba"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="apply-national-id" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    National ID / Birth Certificate Number *
                  </label>
                  <input
                    id="apply-national-id"
                    type="text"
                    required
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder="e.g. 38491024"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="apply-email" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Email Address *
                  </label>
                  <input
                    id="apply-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. kelvin@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="apply-phone" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Active Mobile Phone Number (SMS Alerts) *
                  </label>
                  <input
                    id="apply-phone"
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g. 0712 345 678"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Academic Background */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  3. Academic Background
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <label htmlFor="apply-kcse-year" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    KCSE Year *
                  </label>
                  <select
                    id="apply-kcse-year"
                    value={kcseYear}
                    onChange={(e) => setKcseYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="2025">2025</option>
                    <option value="2024">2024</option>
                    <option value="2023">2023</option>
                    <option value="2022">2022</option>
                    <option value="Earlier">2021 or Earlier</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="apply-kcse-index" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    KCSE Index Number *
                  </label>
                  <input
                    id="apply-kcse-index"
                    type="text"
                    required
                    value={kcseIndex}
                    onChange={(e) => setKcseIndex(e.target.value)}
                    placeholder="e.g. 2040182001"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label htmlFor="apply-mean-grade" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Mean Grade *
                  </label>
                  <select
                    id="apply-mean-grade"
                    value={meanGrade}
                    onChange={(e) => setMeanGrade(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                  >
                    {["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "E"].map((g) => (
                      <option key={g} value={g}>Grade {g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="apply-prev-school" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Former School
                  </label>
                  <input
                    id="apply-prev-school"
                    type="text"
                    value={previousSchool}
                    onChange={(e) => setPreviousSchool(e.target.value)}
                    placeholder="Secondary school"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Guardian & Sponsor */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  4. Guardian &amp; Sponsorship Details
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Parent / Guardian / Sponsor Name
                  </label>
                  <input
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Guardian Mobile Phone
                  </label>
                  <input
                    type="tel"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    placeholder="07XX XXX XXX"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Fee Sponsorship Source
                  </label>
                  <select
                    value={sponsorshipType}
                    onChange={(e) => setSponsorshipType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option>Self-Sponsored</option>
                    <option>HELB / Government KUCCPS</option>
                    <option>County / NGO Bursary</option>
                    <option>Employer Sponsored</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 5: Declaration & Submit */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                5. Documents &amp; Declaration
              </h3>
              <p className="text-xs text-slate-500">
                Original certificates (KCSE Result Slip, National ID/Birth Certificate, Passport Photo) will be verified during reporting or follow-up upload. No upfront application fee blocks submission.
              </p>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" required className="mt-0.5 rounded text-blue-600" />
                <span>
                  I certify that all details provided are accurate and understand that falsification will lead to automatic disqualification. I consent to receive official admission notifications via SMS and email.
                </span>
              </label>

              {submitError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
                  {submitError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="sm:w-auto px-5 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-800 dark:text-slate-100 font-bold text-xs inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Save className="w-4 h-4" /> Save Draft
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 bg-[#d92332] hover:bg-[#b81d2a] text-white py-3.5 rounded-xl font-bold text-sm tracking-wide transition shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <span>Submitting Online Application...</span>
                  ) : (
                    <>
                      <span>Submit Application for 2026 Intake</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
