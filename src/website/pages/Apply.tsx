import React, { useState } from "react";
import confetti from "canvas-confetti";
import { COLLEGE_INFO } from "../../data/college";
import { usePublicProgrammes } from "../lib/publicData";
import { CourseProgramme } from "../../types";
import {
  programmeCatalogueApi,
  type PublicProgrammeSummary,
} from "../../modules/website/programmes/programmeCatalogueApi";
import { resolveProgrammeSelection } from "./apply-programme-selection";
import {
  GraduationCap,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  FileCheck2,
  Clock,
  Lock,
} from "lucide-react";

interface ApplyProps {
  selectedCourse?: CourseProgramme | null;
  initialProgrammeCode?: string;
  initialProgrammeName?: string;
  onNavigateToPortalGuide: () => void;
  onLaunchStudentDashboard: () => void;
}

export default function Apply({
  selectedCourse,
  initialProgrammeCode,
  initialProgrammeName,
  onNavigateToPortalGuide,
  onLaunchStudentDashboard,
}: ApplyProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [kcseYear, setKcseYear] = useState("2025");
  const [kcseIndex, setKcseIndex] = useState("");
  const [meanGrade, setMeanGrade] = useState("C+");
  const { courses: COURSES_CATALOGUE } = usePublicProgrammes();
  const [catalogueProgrammes, setCatalogueProgrammes] = useState<PublicProgrammeSummary[]>([]);
  const [selectedProgrammeCode, setSelectedProgrammeCode] = useState<string>(
    initialProgrammeCode || selectedCourse?.code || ""
  );
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
  const [courseId, setCourseId] = useState(selectedCourse?.id || "");
  const [customProgramme, setCustomProgramme] = useState<string>(initialProgrammeName || "");
  const [campus, setCampus] = useState(COLLEGE_INFO.campuses[0].name);
  const [intake, setIntake] = useState("January 2027");
  const [mode, setMode] = useState("Full-time");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedAppRef, setSubmittedAppRef] = useState<string | null>(null);
  const [referralCode, setReferralCode] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get("ref") || params.get("code") || "").trim().toUpperCase();
    if (fromUrl) {
      try {
        window.sessionStorage.setItem("ht_referral_code", fromUrl);
      } catch {
        // ignore storage errors
      }
      return fromUrl;
    }
    try {
      return (window.sessionStorage.getItem("ht_referral_code") || "").trim().toUpperCase();
    } catch {
      return "";
    }
  });

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get("ref") || params.get("code") || "").trim().toUpperCase();
    if (fromUrl) {
      setReferralCode(fromUrl);
      try {
        window.sessionStorage.setItem("ht_referral_code", fromUrl);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    programmeCatalogueApi
      .listPublic()
      .then((res) => {
        if (!active) return;
        setCatalogueProgrammes(res.items);
        if (typeof window !== "undefined") {
          const searchStr = initialProgrammeCode
            ? `?programmeCode=${encodeURIComponent(initialProgrammeCode)}`
            : window.location.search;
          const resolved = resolveProgrammeSelection(res.items, searchStr);
          if (resolved.error) {
            setSelectionNotice(resolved.error);
          } else if (resolved.selected) {
            setSelectionNotice(null);
            setSelectedProgrammeCode(resolved.selected.code);
            setCustomProgramme("");
          }
        }
      })
      .catch(() => {
        // Fallback smoothly to legacy public programmes list
      });
    return () => {
      active = false;
    };
  }, [initialProgrammeCode]);

  React.useEffect(() => {
    // Preselect the first live programme once the list has loaded (unless one was chosen already).
    if (!courseId && !selectedCourse?.id && !selectedProgrammeCode && COURSES_CATALOGUE.length > 0) {
      setCourseId(COURSES_CATALOGUE[0].id);
    }
  }, [COURSES_CATALOGUE, courseId, selectedCourse, selectedProgrammeCode]);

  React.useEffect(() => {
    if (selectedCourse?.id) {
      setCourseId(selectedCourse.id);
    }
    if (selectedCourse?.code) {
      setSelectedProgrammeCode(selectedCourse.code);
    }
    if (initialProgrammeCode) {
      setSelectedProgrammeCode(initialProgrammeCode);
    }
    if (initialProgrammeName) {
      setCustomProgramme(initialProgrammeName);
    }
  }, [selectedCourse, initialProgrammeCode, initialProgrammeName]);

  const matchedCatalogueProg = catalogueProgrammes.find(
    (p) => p.code.toUpperCase() === selectedProgrammeCode.toUpperCase()
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    const legacyCourse = COURSES_CATALOGUE.find((c) => c.id === courseId);
    const courseTitle =
      matchedCatalogueProg?.title ||
      (customProgramme && !COURSES_CATALOGUE.some((c) => c.id === courseId && c.title === customProgramme)
        ? customProgramme
        : legacyCourse?.title || "");
    const deptName = matchedCatalogueProg?.departmentName || legacyCourse?.department || undefined;
    const progCode = matchedCatalogueProg?.code || (selectedProgrammeCode || undefined);

    if (!courseTitle) {
      setSubmitError("Please choose the programme you are applying for.");
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/admissions/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          applicantName: fullName,
          email,
          phone: phoneNumber,
          nationalIdOrIndex: kcseIndex || nationalId || `KCSE-${kcseYear}`,
          ...(progCode ? { programmeCode: progCode } : {}),
          programmeName: courseTitle,
          ...(deptName ? { departmentName: deptName } : {}),
          campusName: campus,
          intakeName: `${intake} Intake`,
          studyMode: mode,
          meanGrade,
          ...(referralCode.trim() ? { referralCode: referralCode.trim().toUpperCase() } : {}),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to submit online application.");
      }

      setSubmittedAppRef(json.data.applicationNumber);

      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore headless
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Network error submitting application."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentCourse = COURSES_CATALOGUE.find((c) => c.id === courseId);

  return (
    <div className="space-y-12 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-red-600/30 text-red-200 border border-red-500/40 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            <span>2026 Online Admissions Portal</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Apply for Admission to HIGHTECH INTERNATIONAL COLLEGE
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Fill in the online application form below. Upon submission, you will receive an official application reference number and an automated admission assessment notification.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        {submittedAppRef ? (
          /* Submission Success State */
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-8 sm:p-10 space-y-6 animate-fadeIn">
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
                Your admission request has been queued in the HIGHTECH INTERNATIONAL COLLEGE Admissions &amp; Registrar ERP system.
              </p>
            </div>

            {/* Generated Application Reference */}
            <div className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-xl p-5 text-center space-y-1.5 max-w-md mx-auto">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-200">
                Official Application Reference Number
              </span>
              <div className="font-mono text-xl sm:text-2xl font-black text-[#153b70] dark:text-blue-300">
                {submittedAppRef}
              </div>
              <p className="text-[11px] text-blue-700 dark:text-blue-300">
                Programme: <strong>{currentCourse?.title}</strong> ({campus})
              </p>
            </div>

            {/* How Student Gets Portal Explanation */}
            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-5 space-y-3 text-xs text-slate-700 dark:text-slate-200">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Next Step: How You Get Your Student Portal</span>
              </h3>
              <ol className="list-decimal list-inside space-y-2 text-slate-600 dark:text-slate-300 pl-1 leading-relaxed">
                <li>
                  Our Admissions Office verifies your KCSE results ({kcseIndex || "KCSE-2025"}) within 24 business hours.
                </li>
                <li>
                  The <strong>Central Registration Generator</strong> automatically creates your official student identity: <strong className="text-blue-900 dark:text-blue-300">HCA/STU/2026/001</strong>.
                </li>
                <li>
                  You receive your official Letter of Admission and initial password via SMS and to <code>{email}</code>.
                </li>
                <li>
                  Click <strong>&quot;Student Portal&quot;</strong> on the website to sign in, pick units, and access digital learning materials!
                </li>
              </ol>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onLaunchStudentDashboard}
                className="w-full sm:w-auto bg-[#153b70] hover:bg-[#0f274a] text-white px-6 py-3 rounded-xl font-bold text-xs tracking-wide transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>Sign in to the Student Portal</span>
              </button>

              <button
                type="button"
                onClick={onNavigateToPortalGuide}
                className="w-full sm:w-auto bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-5 py-3 rounded-xl font-semibold text-xs transition cursor-pointer"
              >
                Admissions &amp; Requirements
              </button>
            </div>
          </div>
        ) : (
          /* Application Form */
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-6 sm:p-10 space-y-8"
          >
            {referralCode && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 dark:bg-sky-950/40 dark:border-sky-800 px-4 py-3 text-xs text-[#102D50] dark:text-sky-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0 text-[#1769AA]" />
                  <span>
                    Referred through the <strong>Refer &amp; Grow</strong> programme with code{" "}
                    <strong className="font-mono">{referralCode}</strong>.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReferralCode("");
                    try {
                      window.sessionStorage.removeItem("ht_referral_code");
                    } catch {
                      // ignore storage errors
                    }
                  }}
                  className="text-[11px] font-semibold underline shrink-0"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Step 1: Personal Details */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  1. Applicant Personal Details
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
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Academic Qualifications */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  2. Academic Qualifications
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label htmlFor="apply-kcse-year" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    KCSE Year *
                  </label>
                  <select
                    id="apply-kcse-year"
                    value={kcseYear}
                    onChange={(e) => setKcseYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label htmlFor="apply-mean-grade" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    KCSE Mean Grade *
                  </label>
                  <select
                    id="apply-mean-grade"
                    value={meanGrade}
                    onChange={(e) => setMeanGrade(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                  >
                    {["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "E"].map(
                      (g) => (
                        <option key={g} value={g}>
                          Grade {g}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
            </div>

            {/* Step 3: Programme Selection */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  3. Course &amp; Campus Choice
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2 space-y-2">
                  {selectionNotice && (
                    <div
                      role="alert"
                      className="rounded-lg border border-amber-300 dark:border-amber-800 bg-[#F5EBDD]/70 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-semibold text-[#102D50] dark:text-amber-200"
                    >
                      {selectionNotice}
                    </div>
                  )}
                  <label htmlFor="apply-programme" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Selected Academic Programme *
                  </label>
                  <select
                    id="apply-programme"
                    value={
                      matchedCatalogueProg
                        ? `code:${matchedCatalogueProg.code}`
                        : customProgramme && !COURSES_CATALOGUE.some((c) => c.title === customProgramme)
                        ? "__custom__"
                        : courseId
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith("code:")) {
                        setSelectedProgrammeCode(val.slice(5));
                        setCustomProgramme("");
                        setSelectionNotice(null);
                      } else if (val !== "__custom__") {
                        setSelectedProgrammeCode("");
                        setCustomProgramme("");
                        setCourseId(val);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                  >
                    {catalogueProgrammes.length > 0 && (
                      <optgroup label="Official Programme Catalogue">
                        {catalogueProgrammes.map((p) => (
                          <option key={p.id} value={`code:${p.code}`} disabled={!p.admissionsOpen}>
                            {p.code} — {p.title} ({p.duration}){!p.admissionsOpen ? " [Closed]" : ""}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {customProgramme && !matchedCatalogueProg && !COURSES_CATALOGUE.some((c) => c.title === customProgramme) && (
                      <option value="__custom__">{customProgramme} (Department Selection)</option>
                    )}
                    {COURSES_CATALOGUE.length > 0 && (
                      <optgroup label="All Programmes">
                        {COURSES_CATALOGUE.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} — {c.level} ({c.duration})
                          </option>
                        ))}
                      </optgroup>
                    )}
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
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {COLLEGE_INFO.campuses.map((camp) => (
                      <option key={camp.name} value={camp.name}>
                        {camp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="apply-intake" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Intake Period *
                  </label>
                  <select
                    id="apply-intake"
                    value={intake}
                    onChange={(e) => setIntake(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Full-time">Full-time (Day Classes)</option>
                    <option value="Evening">Evening (5:30 PM - 8:00 PM)</option>
                    <option value="Part-time">Part-time / Weekend</option>
                    <option value="Online">Online / Distance Learning</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="apply-referral-code" className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Referral Code <span className="font-normal text-slate-500 dark:text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="apply-referral-code"
                    type="text"
                    value={referralCode}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase().replace(/\s+/g, "");
                      setReferralCode(next);
                      try {
                        if (next) {
                          window.sessionStorage.setItem("ht_referral_code", next);
                        } else {
                          window.sessionStorage.removeItem("ht_referral_code");
                        }
                      } catch {
                        // ignore storage errors
                      }
                    }}
                    maxLength={32}
                    placeholder="e.g. HTC-2027-001"
                    autoComplete="off"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Enter a student or ambassador referral code if someone invited you.
                  </p>
                </div>
              </div>
            </div>

            {/* Declaration & Submit */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#d92332] hover:bg-[#b81d2a] text-white py-3.5 rounded-xl font-bold text-sm tracking-wide transition shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <span>Processing Application &amp; Assigning Reg ID...</span>
                ) : (
                  <>
                    <span>Submit Application for 2026 Intake</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
