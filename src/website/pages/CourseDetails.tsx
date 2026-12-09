import React from "react";
import { CourseProgramme } from "../../types";
import {
  Clock,
  Award,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Calendar,
  DollarSign,
  ChevronLeft,
  Briefcase,
  Layers,
  Download,
  Share2,
} from "lucide-react";

interface CourseDetailsProps {
  course: CourseProgramme;
  onBack: () => void;
  onApply: (course: CourseProgramme) => void;
}

export default function CourseDetails({ course, onBack, onApply }: CourseDetailsProps) {
  return (
    <div className="space-y-12 pb-16">
      {/* Top Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs text-blue-200 hover:text-white transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Academics &amp; Course Catalog</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-red-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              {course.level}
            </span>
            <span className="bg-blue-800 text-blue-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
              {course.examiningBody}
            </span>
            <span className="text-xs font-mono text-slate-300">Code: {course.code}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight max-w-4xl">
            {course.title}
          </h1>

          <p className="text-slate-300 text-xs sm:text-sm font-medium">
            {course.department}
          </p>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Programme Information */}
          <div className="lg:col-span-8 space-y-8">
            {/* Overview Section */}
            <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
                Programme Overview
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {course.overview}
              </p>
            </div>

            {/* Key Curriculum Modules */}
            <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
                <span>Key Curriculum Units &amp; Modules</span>
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {course.keyModules.length} Core Units
                </span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {course.keyModules.map((module, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{module}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Career Opportunities */}
            <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
                Career Pathways &amp; Employment Opportunities
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {course.careerOpportunities.map((career, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-blue-50/60 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-800 rounded-lg text-xs font-medium text-blue-900 dark:text-blue-200 flex items-center gap-2.5"
                  >
                    <Briefcase className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                    <span>{career}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Admission Summary & Tuition Card */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg space-y-6 sticky top-24">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Tuition Fee Structure
                </span>
                <div className="text-3xl font-black text-[#153b70] dark:text-blue-300 mt-1 tabular-nums">
                  {course.tuitionPerTerm ? (
                    <>
                      KES {course.tuitionPerTerm.toLocaleString()}{" "}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/ Trimester</span>
                    </>
                  ) : (
                    <span className="text-base font-bold">Contact Admissions for current fees</span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Payable in flexible monthly instalments or via M-Pesa STK push.
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Minimum Requirement:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{course.minimumRequirements}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Course Duration:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{course.duration}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Available Intakes:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{course.intake.join(", ")}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Study Modes:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{course.mode.join(", ")}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Examining Body:</span>
                  <span className="font-bold text-blue-800 dark:text-blue-300">{course.examiningBody}</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => onApply(course)}
                  className="w-full bg-[#d92332] hover:bg-[#b81d2a] text-white py-3 rounded-xl font-bold text-xs tracking-wide transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Apply for this Programme</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onBack}
                  className="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 py-2.5 rounded-xl font-semibold text-xs transition text-center cursor-pointer"
                >
                  Back to All Courses
                </button>
              </div>

              <div className="p-3 bg-amber-50 dark:bg-amber-950/60 rounded-lg border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                <strong>Portal Activation Note:</strong> Admitted students in this course will receive their official registration number within 24 hours of offer acceptance.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
