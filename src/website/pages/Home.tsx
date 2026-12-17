import React, { useState } from "react";
import Hero from "../components/Hero";
import { FeaturedCountdownSection } from "../../modules/college-events/countdown/FeaturedCountdownSection";
import CourseCard from "../components/CourseCard";
import ScrollView from "../../components/ScrollView";
import { COLLEGE_INFO, FAQS_LIST } from "../../data/college";
import { usePublicNews, usePublicProgrammes } from "../lib/publicData";
import { CourseProgramme } from "../../types";
import {
  GraduationCap,
  ShieldCheck,
  Cpu,
  BookOpen,
  Award,
  Users,
  CheckCircle2,
  ArrowRight,
  Lock,
  Calendar,
  Building,
  Layers,
  HelpCircle,
} from "lucide-react";

interface HomeProps {
  onNavigate: (page: string) => void;
  onSelectCourse: (course: CourseProgramme) => void;
  onOpenPortalModal: () => void;
}

export default function Home({ onNavigate, onSelectCourse, onOpenPortalModal }: HomeProps) {
  const [courseLayout, setCourseLayout] = useState<"scroll" | "grid">("scroll");
  const { courses: COURSES_CATALOGUE } = usePublicProgrammes();
  const { news: NEWS_AND_EVENTS } = usePublicNews();
  const featuredCourses = COURSES_CATALOGUE.some((c) => c.featured)
    ? COURSES_CATALOGUE.filter((c) => c.featured)
    : COURSES_CATALOGUE.slice(0, 4);
  const latestNews = NEWS_AND_EVENTS.slice(0, 3);

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <Hero
        onNavigate={onNavigate}
        onOpenPortalModal={onOpenPortalModal}
      />

      {/* Featured Live Institutional Countdown */}
      <FeaturedCountdownSection
        surface="website"
        onOpenGraduation={() => onNavigate("graduation")}
        onOpenCalendar={() => onNavigate("events-calendar")}
      />

      {/* Special Banner: "How Can Students Get Portal" Quick Explanation */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-r from-[#153b70] via-[#102b55] to-[#07162c] text-white rounded-2xl p-6 sm:p-8 shadow-xl border border-blue-900/40 relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-semibold text-amber-300">
                Student Portal Access Information
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                How Can a Student Access the HIGHTECH Portal?
              </h2>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                Every admitted student receives an official <strong>Student Registration Number</strong> (e.g., <code>HCA/STU/2026/001</code>). Simply click <strong>"Student Portal"</strong> on the top right of this website to view units, download official transcripts, pay fees via M-Pesa STK push, and take online CBT assessments.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenPortalModal}
                  className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-5 py-2.5 rounded-lg text-xs font-semibold transition flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Lock className="w-4 h-4" />
                  <span>Launch Student Portal Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("apply")}
                  className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-4 py-2.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="w-4 h-4 text-amber-300" />
                  <span>Apply Online Now</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/15 pt-5 lg:pt-0 lg:pl-6 space-y-3 text-xs">
              <div className="font-semibold text-amber-300 text-sm">
                4-Step Portal Journey
              </div>
              <ol className="space-y-2.5 text-slate-200">
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono font-bold text-amber-300 shrink-0">01.</span>
                  <span>Apply online &amp; submit KCSE index</span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono font-bold text-amber-300 shrink-0">02.</span>
                  <span>System issues <strong className="font-mono">HCA/STU/2026/001</strong></span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono font-bold text-amber-300 shrink-0">03.</span>
                  <span>Activate account &amp; sign in securely</span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono font-bold text-emerald-300 shrink-0">04.</span>
                  <span>Manage units, timetable &amp; results</span>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Programmes Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#d92332] dark:text-red-400 mb-1">
              Accredited TVET Qualifications
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
              Featured Academic Programmes
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-sm mt-1 max-w-xl">
              Curricula designed in consultation with industry leaders, examined by TVET CDACC, KNEC, and KASNEB.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setCourseLayout("scroll")}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  courseLayout === "scroll"
                    ? "bg-white dark:bg-slate-900 text-[#153b70] dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                ScrollView Carousel
              </button>
              <button
                type="button"
                onClick={() => setCourseLayout("grid")}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  courseLayout === "grid"
                    ? "bg-white dark:bg-slate-900 text-[#153b70] dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Grid View
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("academics")}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#153b70] dark:text-blue-300 hover:text-[#0f274a] dark:hover:text-white transition whitespace-nowrap shrink-0"
            >
              <span>View All {COURSES_CATALOGUE.length} Programmes</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Courses ScrollView Carousel or Grid */}
        {courseLayout === "scroll" ? (
          <ScrollView
            direction="horizontal"
            snap
            showArrows
            fadeColor="from-slate-50 dark:from-[#0b1424]"
            ariaLabel="Academic programmes horizontal showcase"
          >
            <div className="flex gap-5 pb-3 px-1">
              {COURSES_CATALOGUE.map((course) => (
                <div key={course.id} className="w-[300px] sm:w-[340px] shrink-0 scrollview-snap-item flex">
                  <CourseCard
                    course={course}
                    onSelect={onSelectCourse}
                    onApply={() => {
                      onSelectCourse(course);
                      onNavigate("apply");
                    }}
                  />
                </div>
              ))}
            </div>
          </ScrollView>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredCourses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                onSelect={onSelectCourse}
                onApply={() => {
                  onSelectCourse(course);
                  onNavigate("apply");
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Why Choose HIGHTECH COLLEGE */}
      <section className="bg-slate-100 dark:bg-slate-900/60 py-16 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-semibold text-[#d92332] dark:text-red-400">
              Institutional Advantages
            </span>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
              Why Choose HIGHTECH COLLEGE?
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-sm">
              We bridge the gap between classroom theory and enterprise technology readiness through high-standard TVET training.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#153b70] dark:text-blue-300 flex items-center justify-center font-bold">
                <ShieldCheck className="w-6 h-6 text-blue-700 dark:text-blue-400" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">TVETA &amp; CDACC Accredited</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Fully registered by the Ministry of Education &amp; TVETA. Nationally recognized certifications accepted across public and private sectors.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 flex items-center justify-center font-bold">
                <Cpu className="w-6 h-6 text-[#d92332] dark:text-red-400" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">38+ Modern Computing Labs</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Equipped with high-performance workstations, Cisco networking racks, AI GPU environments, and hardware diagnostics bays.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center font-bold">
                <Lock className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">Integrated Digital ERP</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Real-time Student Portal for online unit registration, M-Pesa STK payments, e-transcripts, CBT exam practice, and library reservations.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center font-bold">
                <Award className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">100% Industry Attachment</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Active partnerships with over 180 leading technology firms, telecom providers, banks, and public corporations for guaranteed attachment.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Latest News & Announcements */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#d92332] dark:text-red-400 mb-1">
              Campus Updates
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              News &amp; Academic Notices
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("news")}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#153b70] dark:text-blue-300 hover:text-[#0f274a] dark:hover:text-white transition self-start"
          >
            <span>Read All News</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {latestNews.map((article) => (
            <button
              type="button"
              key={article.id}
              onClick={() => onNavigate("news")}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
            >
              <div className="space-y-3 w-full">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded">
                    {article.category}
                  </span>
                  <span className="text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {article.publishedDate}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm hover:text-[#153b70] dark:hover:text-blue-300 transition leading-snug">
                  {article.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                  {article.summary}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-[#153b70] dark:text-blue-300 w-full mt-4">
                <span>Read Full Notice</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Frequently Asked Questions Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10 space-y-6">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#d92332] dark:text-red-400">
              Student Enquiries
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-xs">
              Quick answers to the most common questions regarding admissions, registration numbers, and portal access.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
            {FAQS_LIST.slice(0, 4).map((faq, idx) => (
              <div key={idx} className="bg-slate-50 dark:bg-slate-800/70 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <span>{faq.question}</span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 pl-6 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => onNavigate("resources")}
              className="text-xs font-bold text-[#153b70] dark:text-blue-300 hover:underline"
            >
              View More FAQs &amp; Downloadable Resources →
            </button>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#0f274a] text-white rounded-2xl p-8 sm:p-12 text-center space-y-6 relative overflow-hidden">
          <div className="max-w-2xl mx-auto space-y-3">
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
              Ready to Kickstart Your Career at HIGHTECH COLLEGE?
            </h2>
            <p className="text-slate-300 text-sm">
              Applications for the 2026 Academic Year intakes are currently being processed. Secure your admission place and receive your registration number today.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate("apply")}
              className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-7 py-3 rounded-lg font-bold text-sm tracking-wide transition shadow-lg flex items-center gap-2"
            >
              <span>Apply Online Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenPortalModal}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-6 py-3 rounded-lg font-semibold text-sm transition"
            >
              Access Student Portal
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
