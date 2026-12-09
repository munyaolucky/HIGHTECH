import React from "react";
import {
  Clock,
  Award,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { CourseProgramme } from "../../types";

interface CourseCardProps {
  course: CourseProgramme;
  onSelect: (course: CourseProgramme) => void;
  onApply: (course: CourseProgramme) => void;
}

export default function CourseCard({ course, onSelect, onApply }: CourseCardProps) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 transition-all duration-200 hover:shadow-lg flex flex-col justify-between overflow-hidden group">
      {/* Top Banner & Badges */}
      <div className="p-6 pb-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
            {course.examiningBody}
          </span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800">
            {course.level}
          </span>
        </div>

        {/* Course Code & Title */}
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mb-1">{course.code}</div>
        <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100 group-hover:text-[#153b70] dark:group-hover:text-blue-300 transition-colors line-clamp-2">
          <button
            type="button"
            onClick={() => onSelect(course)}
            className="text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded cursor-pointer"
          >
            {course.title}
          </button>
        </h3>

        {/* Overview snippet */}
        <p className="text-slate-600 dark:text-slate-300 text-xs mt-2.5 line-clamp-2 leading-relaxed">
          {course.overview}
        </p>

        {/* Metadata Details */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Duration: <strong className="text-slate-900 dark:text-slate-100">{course.duration}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-red-500 dark:text-red-400 shrink-0" />
            <span>Intake: <strong className="text-slate-900 dark:text-slate-100">{course.intake.join(", ")}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="truncate">Min Entry: <strong className="text-slate-900 dark:text-slate-100">{course.minimumRequirements}</strong></span>
          </div>
        </div>
      </div>

      {/* Footer Pricing & CTA */}
      <div className="p-5 pt-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Tuition</div>
          <div className="text-sm font-extrabold text-[#153b70] dark:text-blue-300 tabular-nums">
            {course.tuitionPerTerm ? (
              <>
                KES {course.tuitionPerTerm.toLocaleString()}{" "}
                <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">/ term</span>
              </>
            ) : (
              <span className="text-xs font-semibold">Contact Admissions</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelect(course)}
            className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#153b70] dark:hover:text-blue-300 px-2.5 py-1.5 transition cursor-pointer"
          >
            Details
          </button>
          <button
            type="button"
            onClick={() => onApply(course)}
            className="bg-[#153b70] hover:bg-[#0f274a] text-white text-xs font-bold px-3.5 py-2 rounded-lg transition flex items-center gap-1 shadow-sm cursor-pointer"
          >
            <span>Apply</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
