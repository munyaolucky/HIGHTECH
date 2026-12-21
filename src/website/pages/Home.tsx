import React, { useMemo, useState } from "react";

import Hero from "../components/Hero";
import CourseCard from "../components/CourseCard";
import ScrollView from "../../components/ScrollView";

import { FAQS_LIST } from "../../data/college";
import {
  usePublicNews,
  usePublicProgrammes,
} from "../lib/publicData";

import type { CourseProgramme } from "../../types";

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
  CalendarDays,
  Laptop,
  Library,
  BriefcaseBusiness,
  Sparkles,
  ChevronDown,
  MonitorSmartphone,
  Wallet,
  MapPin,
  BadgeCheck,
  Network,
} from "lucide-react";

interface HomeProps {
  onNavigate: (page: string) => void;
  onSelectCourse: (course: CourseProgramme) => void;
  onOpenPortalModal: () => void;
}

const BLUE = "#153b70";
const RED = "#d92332";

const WHY_CHOOSE_US = [
  {
    icon: ShieldCheck,
    title: "Recognised Qualifications",
    description:
      "Study career-focused programmes aligned with the requirements of recognised examining and awarding bodies.",
    color: "blue",
  },
  {
    icon: Cpu,
    title: "Practical Technology Training",
    description:
      "Develop practical skills through computing, networking, software development and digital learning.",
    color: "red",
  },
  {
    icon: MonitorSmartphone,
    title: "Modern Digital Learning",
    description:
      "Access digital academic services, learning resources, communication and student support.",
    color: "green",
  },
  {
    icon: BriefcaseBusiness,
    title: "Career Development",
    description:
      "Build technical, professional and entrepreneurial skills for the modern employment environment.",
    color: "purple",
  },
];

const CAMPUS_SERVICES = [
  {
    icon: Laptop,
    title: "Computer Laboratories",
    description: "Practical computing, programming and ICT training.",
  },
  {
    icon: Library,
    title: "Digital Library",
    description: "Academic resources, learning materials and research.",
  },
  {
    icon: Users,
    title: "Student Support",
    description: "Academic guidance and student welfare services.",
  },
  {
    icon: Network,
    title: "Digital Campus",
    description: "Connected academic and administrative services.",
  },
];

const LEARNING_STEPS = [
  {
    number: "01",
    title: "Explore Programmes",
    description: "Choose a course that matches your career interests.",
  },
  {
    number: "02",
    title: "Apply Online",
    description: "Complete your admission application and submit the required details.",
  },
  {
    number: "03",
    title: "Admission Review",
    description: "The admissions office reviews your application.",
  },
  {
    number: "04",
    title: "Join HI-TECH",
    description: "Complete registration and begin your learning journey.",
  },
];

export default function Home({
  onNavigate,
  onSelectCourse,
  onOpenPortalModal,
}: HomeProps) {
  const [courseLayout, setCourseLayout] = useState<"grid" | "scroll">(
    "scroll"
  );

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const {
    courses,
    loading: coursesLoading,
  } = usePublicProgrammes();

  const {
    news,
    loading: newsLoading,
  } = usePublicNews();

  const featuredCourses = useMemo(() => {
    const featured = courses.filter((course) => course.featured);

    return featured.length > 0
      ? featured.slice(0, 6)
      : courses.slice(0, 6);
  }, [courses]);

  const latestNews = useMemo(() => news.slice(0, 3), [news]);

  const handleApply = (course?: CourseProgramme) => {
    if (course) {
      onSelectCourse(course);
    }

    onNavigate("apply");
  };

  return (
    <main className="bg-white dark:bg-[#081321] text-slate-900 dark:text-white">

      {/* =====================================================
          1. HERO SECTION
      ====================================================== */}

      <Hero
        onNavigate={onNavigate}
        onOpenPortalModal={onOpenPortalModal}
      />

      {/* =====================================================
          2. COLLEGE TRUST AND INFORMATION BAR
      ====================================================== */}

      <section className="relative z-20 -mt-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">

          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden">

            <div className="p-5 flex items-center gap-3 border-r border-b lg:border-b-0 border-slate-200 dark:border-slate-800">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950 flex items-center justify-center">
                <BadgeCheck className="w-6 h-6 text-blue-700 dark:text-blue-300" />
              </div>
              <div>
                <p className="font-bold text-sm">TVETA Registered</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recognised institution
                </p>
              </div>
            </div>

            <div className="p-5 flex items-center gap-3 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
              <div className="w-11 h-11 rounded-xl bg-red-50 dark:bg-red-950 flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <p className="font-bold text-sm">Career Focused</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Practical education
                </p>
              </div>
            </div>

            <div className="p-5 flex items-center gap-3 border-r border-slate-200 dark:border-slate-800">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950 flex items-center justify-center">
                <MonitorSmartphone className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <p className="font-bold text-sm">Digital Learning</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Connected campus
                </p>
              </div>
            </div>

            <div className="p-5 flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-950 flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="font-bold text-sm">Student Support</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Learn with confidence
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* =====================================================
          3. ABOUT HI-TECH COLLEGE
      ====================================================== */}

      <section className="py-20 sm:py-24 px-4 sm:px-6">

        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">

          <div className="space-y-6">

            <div className="inline-flex items-center gap-2 text-red-600 font-bold text-xs uppercase tracking-widest">
              <span className="w-8 h-[2px] bg-red-600" />
              Welcome to HI-TECH College
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight">
              Learn Today.
              <span className="block text-[#153b70] dark:text-blue-400">
                Innovate Tomorrow.
              </span>
              Succeed Always.
            </h2>

            <p className="text-slate-600 dark:text-slate-300 leading-8 text-sm sm:text-base">
              HI-TECH College is committed to providing quality technical,
              vocational, business and professional education. Our learning
              environment focuses on practical knowledge, digital innovation,
              professional development and skills that prepare learners for
              changing industry demands.
            </p>

            <p className="text-slate-600 dark:text-slate-300 leading-8 text-sm">
              Through structured academic programmes, practical training,
              modern learning resources and student support services, we
              empower learners to pursue their educational and career goals.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">

              <button
                type="button"
                onClick={() => onNavigate("about")}
                className="inline-flex items-center gap-2 bg-[#153b70] hover:bg-[#102b55] text-white px-6 py-3 rounded-xl text-sm font-bold transition"
              >
                Discover Our College
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("contact")}
                className="inline-flex items-center gap-2 border border-slate-300 dark:border-slate-700 px-6 py-3 rounded-xl text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                Contact Us
              </button>

            </div>
          </div>

          <div className="relative">

            <div className="absolute -top-5 -left-5 w-28 h-28 bg-red-100 dark:bg-red-950 rounded-2xl -z-10" />

            <div className="rounded-3xl overflow-hidden shadow-2xl aspect-[5/4] bg-slate-100 dark:bg-slate-800">
              <img
                src="/images/hitech-campus.jpg"
                alt="HI-TECH College campus"
                className="w-full h-full object-cover"
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />

              <div className="absolute inset-0 bg-gradient-to-t from-[#07162c]/80 via-transparent to-transparent pointer-events-none" />

              <div className="absolute bottom-7 left-7 right-7 text-white">
                <p className="text-xs uppercase tracking-widest font-bold text-blue-200">
                  HI-TECH College
                </p>
                <h3 className="text-2xl sm:text-3xl font-extrabold mt-2">
                  Learn • Innovate • Succeed
                </h3>
                <p className="text-sm text-slate-200 mt-2 flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Kitengela Campus, Kenya
                </p>
              </div>
            </div>

            <div className="absolute -bottom-5 -right-3 sm:-right-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl rounded-2xl p-5 max-w-[220px]">
              <div className="flex items-center gap-2 text-emerald-600">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-bold text-xs">
                  Education and Innovation
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Building knowledge, practical skills and professional confidence.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* =====================================================
          4. ADMISSIONS CALL TO ACTION
      ====================================================== */}

      <section className="px-4 sm:px-6">

        <div className="max-w-7xl mx-auto rounded-3xl overflow-hidden bg-gradient-to-r from-[#153b70] via-[#102e59] to-[#081a35] text-white relative">

          <div className="absolute -right-20 -top-24 w-80 h-80 rounded-full border-[35px] border-white/5" />
          <div className="absolute right-40 -bottom-32 w-80 h-80 rounded-full border-[35px] border-white/5" />

          <div className="relative z-10 p-7 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">

            <div className="max-w-2xl space-y-4">

              <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-widest">
                <Sparkles className="w-4 h-4" />
                Admissions
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
                Your Future Starts Here.
              </h2>

              <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
                Explore our academic programmes and submit an application
                through the HI-TECH College admissions system.
              </p>

            </div>

            <div className="flex flex-col sm:flex-row gap-3">

              <button
                type="button"
                onClick={() => handleApply()}
                className="inline-flex items-center justify-center gap-2 bg-[#d92332] hover:bg-[#b81d2a] px-7 py-4 rounded-xl font-bold text-sm transition shadow-lg"
              >
                Apply Online
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("admissions")}
                className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 px-7 py-4 rounded-xl font-bold text-sm transition"
              >
                Admission Information
              </button>

            </div>
          </div>
        </div>
      </section>

      {/* =====================================================
          5. ACADEMIC PROGRAMMES
      ====================================================== */}

      <section className="py-20 sm:py-24 px-4 sm:px-6">

        <div className="max-w-7xl mx-auto space-y-9">

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">

            <div className="max-w-2xl">

              <div className="flex items-center gap-2 text-red-600 text-xs font-bold uppercase tracking-widest mb-3">
                <BookOpen className="w-4 h-4" />
                Academic Excellence
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                Explore Our Programmes
              </h2>

              <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                Discover academic and professional programmes designed to
                develop knowledge, practical competence and career readiness.
              </p>

            </div>

            <div className="flex flex-wrap gap-3 items-center">

              <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">

                <button
                  type="button"
                  onClick={() => setCourseLayout("scroll")}
                  aria-pressed={courseLayout === "scroll"}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                    courseLayout === "scroll"
                      ? "bg-white dark:bg-slate-700 shadow text-[#153b70] dark:text-white"
                      : "text-slate-500"
                  }`}
                >
                  Carousel
                </button>

                <button
                  type="button"
                  onClick={() => setCourseLayout("grid")}
                  aria-pressed={courseLayout === "grid"}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                    courseLayout === "grid"
                      ? "bg-white dark:bg-slate-700 shadow text-[#153b70] dark:text-white"
                      : "text-slate-500"
                  }`}
                >
                  Grid
                </button>

              </div>

              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="inline-flex items-center gap-2 text-sm font-bold text-[#153b70] dark:text-blue-400 hover:underline"
              >
                All Programmes
                <ArrowRight className="w-4 h-4" />
              </button>

            </div>
          </div>

          {coursesLoading ? (

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>

          ) : featuredCourses.length > 0 ? (

            courseLayout === "scroll" ? (

              <ScrollView
                direction="horizontal"
                snap
                showArrows
                fadeColor="from-white dark:from-[#081321]"
                ariaLabel="Featured academic programmes"
              >
                <div className="flex gap-5 pb-4 px-1">
                  {featuredCourses.map((course) => (
                    <div
                      key={course.id}
                      className="w-[290px] sm:w-[330px] shrink-0 flex scrollview-snap-item"
                    >
                      <CourseCard
                        course={course}
                        onSelect={onSelectCourse}
                        onApply={() => handleApply(course)}
                      />
                    </div>
                  ))}
                </div>
              </ScrollView>

            ) : (

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    onSelect={onSelectCourse}
                    onApply={() => handleApply(course)}
                  />
                ))}
              </div>

            )

          ) : (

            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
              <BookOpen className="w-10 h-10 mx-auto text-slate-400 mb-3" />
              <h3 className="font-bold text-lg">
                Programmes are being updated
              </h3>
              <p className="text-sm text-slate-500 mt-2">
                Please visit the academic programmes section for available courses.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="mt-5 text-sm font-bold text-[#153b70] dark:text-blue-400"
              >
                Explore Academics →
              </button>
            </div>

          )}

        </div>
      </section>

      {/* =====================================================
          6. WHY CHOOSE HI-TECH
      ====================================================== */}

      <section className="py-20 bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 px-4 sm:px-6">

        <div className="max-w-7xl mx-auto">

          <div className="text-center max-w-2xl mx-auto mb-12">

            <span className="text-red-600 font-bold text-xs uppercase tracking-widest">
              The HI-TECH Difference
            </span>

            <h2 className="text-3xl sm:text-4xl font-extrabold mt-3">
              Why Choose HI-TECH College?
            </h2>

            <p className="text-sm text-slate-600 dark:text-slate-400 mt-4 leading-relaxed">
              An educational environment designed to combine academic
              learning, practical skills, technology and professional growth.
            </p>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

            {WHY_CHOOSE_US.map((item) => {
              const Icon = item.icon;

              return (
                <article
                  key={item.title}
                  className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-7 hover:-translate-y-1 hover:shadow-xl transition-all duration-300"
                >
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center group-hover:bg-[#153b70] group-hover:text-white transition-colors">
                    <Icon className="w-7 h-7" />
                  </div>

                  <h3 className="text-base font-extrabold mt-6">
                    {item.title}
                  </h3>

                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="mt-6 w-10 h-1 rounded-full bg-[#d92332] group-hover:w-16 transition-all" />
                </article>
              );
            })}

          </div>
        </div>
      </section>

      {/* =====================================================
          7. CAMPUS FACILITIES
      ====================================================== */}

      <section className="py-20 px-4 sm:px-6">

        <div className="max-w-7xl mx-auto">

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">

            <div>
              <span className="text-red-600 text-xs font-bold uppercase tracking-widest">
                Campus Experience
              </span>

              <h2 className="text-3xl sm:text-4xl font-extrabold mt-3">
                Learn Beyond the Classroom
              </h2>

              <p className="text-sm text-slate-500 dark:text-slate-400 mt-3 max-w-xl">
                Access learning spaces and services that support academic
                achievement, collaboration and personal development.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("campus-life")}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#153b70] dark:text-blue-400"
            >
              Explore Campus Life
              <ArrowRight className="w-4 h-4" />
            </button>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

            {CAMPUS_SERVICES.map((service) => {
              const Icon = service.icon;

              return (
                <article
                  key={service.title}
                  className="rounded-2xl p-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:shadow-lg transition"
                >
                  <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950 text-[#153b70] dark:text-blue-300 flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>

                  <h3 className="font-bold mt-5">
                    {service.title}
                  </h3>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                    {service.description}
                  </p>

                </article>
              );
            })}

          </div>
        </div>
      </section>

      {/* =====================================================
          8. STUDENT PORTAL
      ====================================================== */}

      <section className="px-4 sm:px-6 pb-20">

        <div className="max-w-7xl mx-auto">

          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-[#0c2345] text-white">

            <div className="lg:col-span-7 p-7 sm:p-12 space-y-6">

              <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-widest">
                <Lock className="w-4 h-4" />
                Secure Digital Access
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
                Your College.
                <span className="block text-blue-300">
                  Your Portal.
                </span>
                Your Future.
              </h2>

              <p className="text-sm text-blue-100 leading-relaxed max-w-xl">
                The HI-TECH College Smart Portal brings student academic
                services and institutional communication together in one
                secure digital environment.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                {[
                  [BookOpen, "Academic information"],
                  [CalendarDays, "Timetables and examinations"],
                  [Wallet, "Fees and payment services"],
                  [Award, "Results and academic progress"],
                ].map(([Icon, label], index) => {
                  const ItemIcon = Icon as React.ElementType;

                  return (
                    <div
                      key={index}
                      className="flex items-center gap-3 text-sm text-slate-200"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{label as string}</span>
                    </div>
                  );
                })}

              </div>

              <button
                type="button"
                onClick={onOpenPortalModal}
                className="inline-flex items-center gap-3 bg-[#d92332] hover:bg-[#b81d2a] px-7 py-4 rounded-xl font-bold text-sm shadow-lg transition"
              >
                <Lock className="w-4 h-4" />
                Access Student Portal
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-xs text-slate-400">
                Portal access is subject to account activation and authorised access.
              </p>

            </div>

            <div className="lg:col-span-5 bg-gradient-to-br from-blue-700 to-[#10284c] p-8 sm:p-10 flex items-center justify-center">

              <div className="w-full max-w-sm bg-white rounded-3xl p-6 text-slate-900 shadow-2xl">

                <div className="flex justify-between items-center border-b border-slate-100 pb-5">

                  <div>
                    <p className="text-xs font-bold text-[#153b70]">
                      HI-TECH COLLEGE
                    </p>
                    <h3 className="text-lg font-extrabold mt-1">
                      Smart Portal
                    </h3>
                  </div>

                  <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center">
                    <GraduationCap className="w-7 h-7 text-[#153b70]" />
                  </div>

                </div>

                <div className="space-y-4 mt-6">

                  {[
                    ["Academic Dashboard", BookOpen],
                    ["Student Finance", Wallet],
                    ["Online Learning", Laptop],
                    ["Examinations", Award],
                  ].map(([label, Icon], index) => {
                    const ItemIcon = Icon as React.ElementType;

                    return (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50"
                      >
                        <div className="flex items-center gap-3">
                          <ItemIcon className="w-5 h-5 text-[#153b70]" />
                          <span className="text-xs font-bold">
                            {label as string}
                          </span>
                        </div>

                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      </div>
                    );
                  })}

                </div>

                <div className="mt-6 p-4 rounded-xl bg-blue-50">
                  <div className="flex gap-2 items-center text-[#153b70]">
                    <ShieldCheck className="w-5 h-5" />
                    <span className="text-xs font-bold">
                      Secure Student Services
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    Access authorised services using your activated college account.
                  </p>
                </div>

              </div>
            </div>

          </div>
        </div>
      </section>

      {/* =====================================================
          9. ADMISSION PROCESS
      ====================================================== */}

      <section className="py-20 bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 px-4 sm:px-6">

        <div className="max-w-7xl mx-auto">

          <div className="text-center max-w-2xl mx-auto mb-14">

            <span className="text-red-600 text-xs font-bold uppercase tracking-widest">
              Start Your Journey
            </span>

            <h2 className="text-3xl sm:text-4xl font-extrabold mt-3">
              How to Join HI-TECH College
            </h2>

            <p className="text-sm text-slate-500 dark:text-slate-400 mt-3">
              Follow the admissions process to begin your academic journey.
            </p>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

            {LEARNING_STEPS.map((step, index) => (

              <div key={step.number} className="relative">

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 h-full">

                  <div className="flex justify-between items-center">

                    <span className="text-4xl font-black text-blue-100 dark:text-blue-950">
                      {step.number}
                    </span>

                    {index === 0 && <BookOpen className="w-6 h-6 text-[#153b70] dark:text-blue-400" />}
                    {index === 1 && <ArrowRight className="w-6 h-6 text-[#153b70] dark:text-blue-400" />}
                    {index === 2 && <ShieldCheck className="w-6 h-6 text-[#153b70] dark:text-blue-400" />}
                    {index === 3 && <GraduationCap className="w-6 h-6 text-[#153b70] dark:text-blue-400" />}

                  </div>

                  <h3 className="font-extrabold text-base mt-6">
                    {step.title}
                  </h3>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                    {step.description}
                  </p>

                </div>

              </div>

            ))}

          </div>

          <div className="text-center mt-10">
            <button
              type="button"
              onClick={() => handleApply()}
              className="inline-flex items-center gap-2 bg-[#d92332] hover:bg-[#b81d2a] text-white rounded-xl px-7 py-3.5 text-sm font-bold transition"
            >
              Begin Application
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </div>
      </section>

      {/* =====================================================
          10. NEWS AND EVENTS
      ====================================================== */}

      <section className="py-20 px-4 sm:px-6">

        <div className="max-w-7xl mx-auto space-y-9">

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">

            <div>
              <span className="text-red-600 text-xs font-bold uppercase tracking-widest">
                College Updates
              </span>

              <h2 className="text-3xl sm:text-4xl font-extrabold mt-3">
                News, Events & Announcements
              </h2>

              <p className="text-sm text-slate-500 dark:text-slate-400 mt-3">
                Stay informed about activities and announcements from HI-TECH College.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("news")}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#153b70] dark:text-blue-400"
            >
              All Updates
              <ArrowRight className="w-4 h-4" />
            </button>

          </div>

          {newsLoading ? (

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-56 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>

          ) : latestNews.length > 0 ? (

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

              {latestNews.map((article) => (

                <article
                  key={article.id}
                  className="relative group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 hover:shadow-xl hover:-translate-y-1 transition-all"
                >

                  <div className="flex justify-between items-center gap-3">

                    <span className="bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-lg px-3 py-1 text-xs font-bold">
                      {article.category}
                    </span>

                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <CalendarDays className="w-3 h-3" />
                      {article.publishedDate}
                    </span>

                  </div>

                  <h3 className="font-extrabold text-lg mt-5 leading-snug group-hover:text-[#153b70] dark:group-hover:text-blue-400 transition">
                    {article.title}
                  </h3>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-3 leading-relaxed line-clamp-3">
                    {article.summary}
                  </p>

                  <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">

                    <span className="text-xs font-bold text-[#153b70] dark:text-blue-400">
                      Read Announcement
                    </span>

                    <ArrowRight className="w-4 h-4 text-[#153b70] dark:text-blue-400 group-hover:translate-x-1 transition-transform" />

                  </div>

                  <button
                    type="button"
                    aria-label={`Read ${article.title}`}
                    onClick={() => onNavigate("news")}
                    className="absolute inset-0 w-full h-full opacity-0"
                  />

                </article>

              ))}

            </div>

          ) : (

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
              <CalendarDays className="w-9 h-9 mx-auto text-slate-400" />
              <h3 className="font-bold mt-3">No published updates</h3>
              <p className="text-sm text-slate-500 mt-2">
                New announcements and events will appear here when published.
              </p>
            </div>

          )}

        </div>
      </section>

      {/* =====================================================
          11. FREQUENTLY ASKED QUESTIONS
      ====================================================== */}

      <section className="py-20 bg-slate-50 dark:bg-slate-900/60 px-4 sm:px-6">

        <div className="max-w-4xl mx-auto">

          <div className="text-center mb-10">

            <span className="text-red-600 text-xs font-bold uppercase tracking-widest">
              Student Information
            </span>

            <h2 className="text-3xl sm:text-4xl font-extrabold mt-3">
              Frequently Asked Questions
            </h2>

            <p className="text-sm text-slate-500 dark:text-slate-400 mt-3">
              Find answers to common questions about studying at HI-TECH College.
            </p>

          </div>

          <div className="space-y-3">

            {FAQS_LIST.slice(0, 8).map((faq, index) => {

              const isOpen = openFaq === index;

              return (

                <div
                  key={index}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                >

                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 text-left p-5"
                  >

                    <span className="flex items-center gap-3 font-bold text-sm">

                      <span className="w-8 h-8 shrink-0 rounded-lg bg-blue-50 dark:bg-blue-950 flex items-center justify-center">
                        <BookOpen className="w-4 h-4 text-[#153b70] dark:text-blue-300" />
                      </span>

                      {faq.question}

                    </span>

                    <ChevronDown
                      className={`w-5 h-5 shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />

                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pl-16">
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  )}

                </div>

              );
            })}

          </div>

          <div className="text-center mt-8">

            <button
              type="button"
              onClick={() => onNavigate("resources")}
              className="text-sm font-bold text-[#153b70] dark:text-blue-400 hover:underline"
            >
              Visit Student Resources
              <ArrowRight className="inline w-4 h-4 ml-2" />
            </button>

          </div>

        </div>
      </section>

      {/* =====================================================
          12. FINAL ADMISSIONS BANNER
      ====================================================== */}

      <section className="px-4 sm:px-6 py-20">

        <div className="max-w-7xl mx-auto rounded-3xl bg-gradient-to-br from-[#102b55] via-[#153b70] to-[#07162c] text-white p-8 sm:p-14 text-center relative overflow-hidden">

          <div className="absolute -left-24 -top-24 w-72 h-72 rounded-full border-[40px] border-white/5" />
          <div className="absolute -right-24 -bottom-24 w-72 h-72 rounded-full border-[40px] border-white/5" />

          <div className="relative z-10 max-w-3xl mx-auto">

            <div className="flex justify-center mb-5">
              <div className="w-16 h-16 bg-white/10 border border-white/20 rounded-2xl flex items-center justify-center">
                <GraduationCap className="w-9 h-9 text-amber-300" />
              </div>
            </div>

            <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
              HI-TECH COLLEGE
            </p>

            <h2 className="text-3xl sm:text-5xl font-black mt-4 leading-tight">
              Take the Next Step Towards Your Future.
            </h2>

            <p className="text-sm sm:text-base text-blue-100 mt-5 leading-relaxed">
              Discover your potential, develop practical skills and prepare
              for tomorrow's opportunities. Start your journey with HI-TECH College.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-9">

              <button
                type="button"
                onClick={() => handleApply()}
                className="w-full sm:w-auto bg-[#d92332] hover:bg-[#b81d2a] px-8 py-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                Apply to HI-TECH
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("contact")}
                className="w-full sm:w-auto bg-white/10 hover:bg-white/20 border border-white/25 px-8 py-4 rounded-xl font-bold text-sm transition"
              >
                Talk to Admissions
              </button>

            </div>

            <p className="text-xs text-blue-200 mt-7">
              LEARN • INNOVATE • SUCCEED
            </p>

          </div>
        </div>
      </section>

    </main>
  );
}
