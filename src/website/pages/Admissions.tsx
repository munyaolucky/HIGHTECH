import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  FileText,
  ArrowRight,
  Search,
  ShieldCheck,
} from "lucide-react";

interface AdmissionsProps {
  onNavigate: (page: string) => void;
  onOpenPortalModal: () => void;
}

interface TrackedApplication {
  applicationNumber: string;
  applicantName: string;
  programmeName: string;
  campusName: string;
  intakeName: string;
  category: string;
  status: string;
  missingDocumentsNote?: string | null;
  offerLetterRef?: string | null;
  offerExpiresAt?: string | null;
  generatedStudentRegNo?: string | null;
  timeline: Array<{ status: string; note?: string | null; timestamp: string }>;
}

interface VerifiedOfferResult {
  valid: boolean;
  expired: boolean;
  offerLetterRef: string;
  applicationNumber: string;
  applicantName: string;
  programmeName: string;
  campusName: string;
  intakeName: string;
  status: string;
  offerExpiresAt?: string | null;
}

export default function Admissions({ onNavigate }: AdmissionsProps) {
  const [trackRef, setTrackRef] = useState("");
  const [trackId, setTrackId] = useState("");
  const [trackResult, setTrackResult] = useState<TrackedApplication | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  const [offerRefQuery, setOfferRefQuery] = useState("");
  const [offerResult, setOfferResult] = useState<VerifiedOfferResult | null>(null);
  const [offerError, setOfferError] = useState<string | null>(null);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);
    try {
      const qs = new URLSearchParams({ ref: trackRef.trim(), identifier: trackId.trim() });
      const res = await fetch(`/api/admissions/public/track?${qs.toString()}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Application record not found.");
      }
      setTrackResult(json.data);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : "Unable to look up application.");
    }
  };

  const handleVerifyOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfferError(null);
    setOfferResult(null);
    try {
      const res = await fetch(
        `/api/admissions/public/verify-offer/${encodeURIComponent(offerRefQuery.trim())}`
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Offer letter reference could not be verified.");
      }
      setOfferResult(json.data);
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : "Verification failed.");
    }
  };

  const steps = [
    {
      num: "01",
      title: "Select Category & Programme",
      description: "Choose from 8 pathways (Regular, Mature Entry, Transfer, Part-Time, Short Course, International, Scholarship, KUCCPS).",
    },
    {
      num: "02",
      title: "Complete 5-Section Application",
      description: "Submit online or save a draft anytime using your email and draft reference number.",
    },
    {
      num: "03",
      title: "Receive QR-Verified Offer Letter",
      description: "Admissions reviews your KCSE credentials and issues an official downloadable offer letter with verification QR.",
    },
    {
      num: "04",
      title: "Enrol & Activate Student Portal",
      description: "Accept your offer to receive your HCA/STU/2026/... student ID and access online courses and exams.",
    },
  ];

  const requirementsList = [
    {
      level: "Diploma Programmes (TVET CDACC / KNEC)",
      grades: "KCSE Mean Grade C- (Minus) or relevant Level 5 Certificate",
      duration: "2 - 2.5 Years",
      examBody: "TVET CDACC / KNEC",
    },
    {
      level: "Certificate Programmes (TVET CDACC / KNEC)",
      grades: "KCSE Mean Grade D (Plain) or D- (Minus)",
      duration: "1 Year",
      examBody: "TVET CDACC / KNEC",
    },
    {
      level: "Professional Accounting (KASNEB CPA / ATD)",
      grades: "KCSE Mean Grade C+ with C+ in Maths & English (or ATD for CPA)",
      duration: "Flexible Modular",
      examBody: "KASNEB",
    },
    {
      level: "Short & Digital Literacy Courses",
      grades: "Open to all students, professionals and form four leavers",
      duration: "4 - 8 Weeks",
      examBody: "NITA / HI-TECH",
    },
  ];

  return (
    <div className="space-y-16 pb-16">
      <div className="bg-[#0f274a] text-white py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-red-600/30 text-red-200 border border-red-500/40 text-xs font-bold px-3 py-1 rounded uppercase tracking-wider">
            <span>2026 Academic Year Admissions</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Admissions &amp; Enrolment Process
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Explore entry qualifications, track an active application, verify an issued admission offer letter, or start your 5-section online application.
          </p>
        </div>
      </div>

      {/* PUBLIC APPLICATION TRACKER & OFFER VERIFIER */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Search className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Track Your Application Status
            </h2>
          </div>
          <form onSubmit={handleTrackSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <input
              type="text"
              required
              value={trackRef}
              onChange={(e) => setTrackRef(e.target.value)}
              placeholder="Ref (e.g. APP-2026-0101)"
              className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              type="text"
              required
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
              placeholder="Email or National ID"
              className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-[#153b70] hover:bg-[#0f274a] text-white font-bold whitespace-nowrap shrink-0"
            >
              Check Status
            </button>
          </form>
          {trackError && (
            <div role="alert" className="text-xs font-semibold text-[#B83232] bg-red-50 border border-red-200 rounded-lg p-3">
              {trackError}
            </div>
          )}
          {trackResult && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <strong className="text-slate-900">{trackResult.applicantName}</strong>
                <span className="font-mono font-bold text-blue-900">{trackResult.status}</span>
              </div>
              <div className="text-slate-600">{trackResult.programmeName} · {trackResult.campusName}</div>
              {trackResult.offerLetterRef && (
                <div className="text-emerald-800 font-semibold">
                  Offer Ref: {trackResult.offerLetterRef}
                </div>
              )}
              {trackResult.generatedStudentRegNo && (
                <div className="font-mono font-bold text-emerald-700">
                  Student Reg No: {trackResult.generatedStudentRegNo}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Verify Admission Offer Letter
            </h2>
          </div>
          <form onSubmit={handleVerifyOffer} className="flex flex-col sm:flex-row gap-2.5 text-xs">
            <input
              type="text"
              required
              value={offerRefQuery}
              onChange={(e) => setOfferRefQuery(e.target.value)}
              placeholder="Offer Reference (e.g. HCA/OFR/2026/0024)"
              className="flex-1 px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold whitespace-nowrap shrink-0"
            >
              Verify Offer
            </button>
          </form>
          {offerError && (
            <div role="alert" className="text-xs font-semibold text-[#B83232] bg-red-50 border border-red-200 rounded-lg p-3">
              {offerError}
            </div>
          )}
          {offerResult && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs space-y-1">
              <strong className="text-emerald-900 block">
                {offerResult.valid ? "Authentic Offer Verified" : offerResult.expired ? "Offer Expired" : "Inactive Offer"}
              </strong>
              <div className="text-slate-800">{offerResult.applicantName} · {offerResult.programmeName}</div>
              <div className="text-slate-600">{offerResult.campusName} · {offerResult.intakeName}</div>
            </div>
          )}
        </div>
      </div>

      {/* Step by Step Walkthrough */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
            Simple 4-Step Pathway
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
            How to Apply &amp; Join HI-TECH College
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step) => (
            <div
              key={step.num}
              className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
            >
              <div className="text-3xl font-black text-slate-200 dark:text-slate-700">{step.num}</div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">{step.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Entry Requirements Matrix */}
      <div className="bg-slate-50 dark:bg-slate-950/60 py-12 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
              Eligibility Criteria
            </span>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Minimum Academic Entry Requirements
            </h2>
          </div>

          <div className="overflow-x-auto bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200">
              <thead className="bg-[#153b70] text-white font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Qualification Level</th>
                  <th className="py-3 px-4">KCSE Entry Grade</th>
                  <th className="py-3 px-4">Standard Duration</th>
                  <th className="py-3 px-4">Examining Board</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {requirementsList.map((req, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-slate-100">{req.level}</td>
                    <td className="py-3.5 px-4 font-semibold text-blue-900 dark:text-blue-300">{req.grades}</td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{req.duration}</td>
                    <td className="py-3.5 px-4">
                      <span className="bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 font-semibold px-2 py-0.5 rounded text-[10px]">
                        {req.examBody}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Intake Calendar & Required Documents */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <Calendar className="w-6 h-6 text-red-600 dark:text-red-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">2026 Intake Schedule</h3>
          </div>
          <div className="space-y-3 pt-2 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 dark:text-slate-100 block">May 2026 Intake</span>
                <span className="text-slate-500 dark:text-slate-400 text-[11px]">Reporting: First week of May</span>
              </div>
              <span className="bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold px-2 py-0.5 rounded text-[10px]">
                OPEN FOR APPLICATION
              </span>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 dark:text-slate-100 block">September 2026 Intake</span>
                <span className="text-slate-500 dark:text-slate-400 text-[11px]">Reporting: First week of September</span>
              </div>
              <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold px-2 py-0.5 rounded text-[10px]">
                OPEN FOR APPLICATION
              </span>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 dark:text-slate-100 block">January 2027 Intake</span>
                <span className="text-slate-500 dark:text-slate-400 text-[11px]">Reporting: First week of January</span>
              </div>
              <span className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 font-bold px-2 py-0.5 rounded text-[10px]">
                EARLY REGISTRATION
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <FileText className="w-6 h-6 text-blue-700 dark:text-blue-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Required Documents Checklist</h3>
          </div>
          <ul className="space-y-2.5 pt-2 text-xs text-slate-700 dark:text-slate-200">
            {[
              "Copy of KCSE Result Slip / Certificate",
              "Copy of National ID Card or Birth Certificate",
              "Two (2) recent passport-sized color photographs",
              "Copy of School Leaving Certificate from secondary school",
              "Any prior certificates / transcripts for credit transfer",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* CTA Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-r from-[#153b70] to-[#0f274a] text-white p-8 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-xl font-bold">Ready to Start Your Application?</h3>
            <p className="text-xs text-slate-300">
              Apply online in less than 5 minutes and receive an immediate reference number.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("apply")}
            className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-6 py-3 rounded-lg font-bold text-xs tracking-wide transition shadow-md flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <span>Proceed to Online Application</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
