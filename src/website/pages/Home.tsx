import React, { useMemo, useState } from "react";
import Hero from "../components/Hero";
import CourseCard from "../components/CourseCard";
import SeasonalBannerBar from "../components/SeasonalBannerBar";
import CelebrationBanner from "../components/CelebrationBanner";
import CollegeWelcomeGreeting from "../components/CollegeWelcomeGreeting";
import HomepageMoments from "../components/HomepageMoments";
import ScrollView from "../../components/ScrollView";
import { useCollegeCelebration } from "../lib/useCollegeCelebration";
import { COLLEGE_INFO, FAQS_LIST } from "../../data/college";
import { usePublicHomepage, usePublicNews, usePublicProgrammes } from "../lib/publicData";
import type { CourseProgramme } from "../../types";
import campusBannerImg from "../../assets/images/campus_hero_banner_1794587290452.jpg";
import computingLabImg from "../../assets/images/hitech_computing_lab_1794981896260.jpg";
import innovationCampusImg from "../../assets/images/hitech_innovation_campus_1794981896251.jpg";
import libraryPromoImg from "../../assets/images/student_library_promo_1794587291004.jpg";
import businessFinanceImg from "../../assets/images/dept_business_finance_1795068915149.jpg";
import engineeringLabImg from "../../assets/images/dept_engineering_lab_1795068915130.jpg";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Cpu,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  Laptop,
  Library,
  Lightbulb,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquareQuote,
  MonitorSmartphone,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";

interface HomeProps {
  onNavigate: (page: string, slug?: string) => void;
  onSelectCourse: (course: CourseProgramme) => void;
  onOpenPortalModal: () => void;
}

const TRUST_HIGHLIGHTS = [
  {
    icon: BadgeCheck,
    title: "TVETA Registered",
    subtitle: "Institutional recognition",
    iconColor: "text-[#153b70] dark:text-blue-300",
    bg: "bg-blue-50 dark:bg-blue-950/70",
  },
  {
    icon: GraduationCap,
    title: "Career Focused",
    subtitle: "Practical education",
    iconColor: "text-[#d92332] dark:text-red-300",
    bg: "bg-red-50 dark:bg-red-950/60",
  },
  {
    icon: MonitorSmartphone,
    title: "Digital Learning",
    subtitle: "Connected campus",
    iconColor: "text-emerald-700 dark:text-emerald-300",
    bg: "bg-emerald-50 dark:bg-emerald-950/60",
  },
  {
    icon: HeartHandshake,
    title: "Student Support",
    subtitle: "Academic assistance",
    iconColor: "text-purple-700 dark:text-purple-300",
    bg: "bg-purple-50 dark:bg-purple-950/60",
  },
];

const WHY_CHOOSE = [
  {
    icon: ShieldCheck,
    title: "Recognised Qualifications",
    description:
      "Programmes aligned with recognised examination and awarding bodies, subject to applicable programme approvals.",
  },
  {
    icon: Cpu,
    title: "Practical Technology",
    description:
      "Build hands-on skills in computing, networking, programming, digital systems and emerging technologies.",
  },
  {
    icon: MonitorSmartphone,
    title: "Digital Learning",
    description:
      "Access digital academic services, online learning resources and campus-wide student communication.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Career Development",
    description:
      "Develop professional, technical and entrepreneurial skills ready for the modern workplace.",
  },
  {
    icon: Users,
    title: "Student Support",
    description:
      "Benefit from academic guidance, responsive communication and dedicated student welfare services.",
  },
  {
    icon: Lightbulb,
    title: "Innovation",
    description:
      "Grow creativity, problem-solving ability and confidence through applied projects and practical training.",
  },
  {
    icon: Network,
    title: "Connected Campus",
    description:
      "Use integrated digital services spanning admissions, units, finance, assessments and records.",
  },
  {
    icon: HeartHandshake,
    title: "Community",
    description:
      "Join a collaborative learning community built around mentorship, respect and shared achievement.",
  },
];

const CAMPUS_SERVICES = [
  {
    icon: Laptop,
    title: "Computer Laboratories",
    description:
      "Practical computing, programming, networking and ICT training labs.",
    image: computingLabImg,
    alt: "HI-TECH College students working in the computer laboratory",
  },
  {
    icon: Library,
    title: "Digital Library",
    description:
      "Academic resources, research materials and digital study commons.",
    image: libraryPromoImg,
    alt: "Students studying with laptops in the HI-TECH College digital library",
  },
  {
    icon: Users,
    title: "Student Support",
    description:
      "Academic guidance, career coaching, student welfare and advisory desks.",
    image: businessFinanceImg,
    alt: "HI-TECH College students and faculty in a business and advisory session",
  },
  {
    icon: Network,
    title: "Digital Campus",
    description:
      "Connected academic, administrative and communication infrastructure.",
    image: campusBannerImg,
    alt: "Panoramic view of the HI-TECH College main campus complex",
  },
];

const ADMISSION_STEPS = [
  {
    number: "01",
    icon: Search,
    title: "Explore Programmes",
    description:
      "Browse available courses, entry requirements and programme details.",
  },
  {
    number: "02",
    icon: BookOpen,
    title: "Apply Online",
    description:
      "Complete your admission application and provide the requested details.",
  },
  {
    number: "03",
    icon: ShieldCheck,
    title: "Admission Review",
    description:
      "The admissions office reviews your application and supporting documents.",
  },
  {
    number: "04",
    icon: GraduationCap,
    title: "Join HI-TECH",
    description:
      "Receive your registration number, activate your portal and begin learning.",
  },
];

const QUICK_PORTAL_SERVICES = [
  {
    icon: BookOpen,
    title: "Academic Information",
    description: "Courses, units and academic progress.",
  },
  {
    icon: CalendarDays,
    title: "Timetables",
    description: "Class schedules and examination dates.",
  },
  {
    icon: Wallet,
    title: "Student Finance",
    description: "Fees, statements and payment records.",
  },
  {
    icon: Award,
    title: "Examination Results",
    description: "Results, transcripts and academic records.",
  },
  {
    icon: Laptop,
    title: "E-Learning",
    description: "Digital learning and online resources.",
  },
  {
    icon: MessageCircle,
    title: "Communication",
    description: "Notices and institutional messages.",
  },
];

function SectionHeading({
  eyebrow,
  title,
  description,
  centered = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  centered?: boolean;
}) {
  return (
    <div className={`${centered ? "text-center mx-auto" : ""} max-w-3xl`}>
      <div
        className={`flex items-center gap-2 text-[#d92332] dark:text-red-400 text-xs font-bold uppercase tracking-[0.18em] mb-3 ${
          centered ? "justify-center" : ""
        }`}
      >
        <span className="w-7 h-0.5 bg-[#d92332] dark:bg-red-400" aria-hidden="true" />
        <span>{eyebrow}</span>
      </div>

      <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight text-balance">
        {title}
      </h2>

      {description && (
        <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-7">
          {description}
        </p>
      )}
    </div>
  );
}

function PrimaryButton({
  children,
  onClick,
  className = "",
}: {
  children: React.ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#d92332] hover:bg-[#b81d2a] text-white px-6 py-3.5 font-bold text-sm transition-all duration-200 hover:-translate-y-0.5 shadow-lg shadow-red-950/15 cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export default function Home({
  onNavigate,
  onSelectCourse,
  onOpenPortalModal,
}: HomeProps) {
  const [courseLayout, setCourseLayout] = useState<"scroll" | "grid">("scroll");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [courseSearch, setCourseSearch] = useState("");

  const {
    courses,
    loading: coursesLoading,
    error: coursesError,
  } = usePublicProgrammes();
  const { news, loading: newsLoading } = usePublicNews();
  const { celebration, greeting, todayEvents } = useCollegeCelebration();
  const { homepage } = usePublicHomepage();

  const featuredCourses = useMemo(() => {
    const featured = courses.filter((course) => course.featured);
    return (featured.length > 0 ? featured : courses).slice(0, 6);
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const query = courseSearch.trim().toLowerCase();
    if (!query) return featuredCourses;

    return courses.filter(
      (course) =>
        course.title.toLowerCase().includes(query) ||
        course.department.toLowerCase().includes(query) ||
        course.code.toLowerCase().includes(query) ||
        course.level.toLowerCase().includes(query)
    );
  }, [courseSearch, courses, featuredCourses]);

  const latestNews = useMemo(() => news.slice(0, 3), [news]);

  const handleApply = (course?: CourseProgramme) => {
    if (course) onSelectCourse(course);
    onNavigate("apply");
  };

  return (
    <div className="bg-white dark:bg-[#081321] text-slate-900 dark:text-white overflow-x-clip">
      {/* 00. Scheduled Intake & Seasonal Celebration Banners */}
      <SeasonalBannerBar
        intakeBanner={homepage.activeIntakeBanner}
        seasonalBanners={homepage.activeSeasonalBanners}
        onNavigate={onNavigate}
        onOpenPortalModal={onOpenPortalModal}
      />

      {/* 01. Hero / Campus Showcase */}
      <Hero
        onNavigate={onNavigate}
        onOpenPortalModal={onOpenPortalModal}
        heroConfig={homepage.hero}
        statsConfig={homepage.stats}
        liveStats={homepage.liveStats}
      />

      {/* Time-based welcome */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <CollegeWelcomeGreeting greeting={greeting} />
        </div>
      </section>

      {/* Automatic national, seasonal and college celebrations */}
      {celebration && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <CelebrationBanner celebration={celebration} />
        </section>
      )}

      {/* Today's published college events */}
      {todayEvents.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="mb-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
              Happening Today
            </p>

            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              College Events
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {todayEvents.map((event) => (
              <article
                key={event.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      {event.title}
                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {event.shortDescription}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    Today
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {event.startTime} · {event.venue || event.campus}
                  </span>

                  <button
                    type="button"
                    onClick={() => onNavigate('events')}
                    className="text-xs font-bold text-[#1769AA] hover:underline dark:text-blue-300"
                  >
                    View event details →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 01b. Seasonal Greetings, Graduation Countdown & Live Upcoming Events */}
      <HomepageMoments
        greetingConfig={homepage.greeting}
        eventHighlights={homepage.eventHighlights}
        graduationDate={
          homepage.graduation?.ceremonyDate
            ? homepage.graduation.ceremonyDate.slice(0, 10)
            : null
        }
        graduationTitle={homepage.graduation?.title}
        graduationVenue={homepage.graduation?.venue}
        graduationSubtitle={homepage.graduation?.subtitle}
        graduationCtaLabel={homepage.graduation?.ctaLabel}
        onOpenGraduation={() =>
          onNavigate(homepage.graduation?.ctaTarget || "graduation")
        }
        onViewEvents={() => onNavigate("events")}
        onOpenEvent={(slug) => onNavigate("event-details", slug)}
      />

      {/* 02. Institutional Information Strip */}
      <section className="relative z-20 px-4 sm:px-6 pt-2">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {TRUST_HIGHLIGHTS.map((item, index) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`p-4 sm:p-5 flex items-center gap-3 ${
                    index % 2 === 0
                      ? "border-r border-slate-200 dark:border-slate-800"
                      : ""
                  } ${
                    index < 2
                      ? "border-b lg:border-b-0 border-slate-200 dark:border-slate-800"
                      : ""
                  } ${
                    index === 1
                      ? "lg:border-r border-slate-200 dark:border-slate-800"
                      : ""
                  }`}
                >
                  <div
                    className={`w-11 h-11 shrink-0 rounded-xl ${item.bg} flex items-center justify-center`}
                  >
                    <Icon className={`w-6 h-6 ${item.iconColor}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-xs sm:text-sm truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 03. About HI-TECH College */}
      <section className="py-20 sm:py-24 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
          <div className="space-y-6">
            <SectionHeading
              eyebrow="Welcome to HI-TECH College"
              title="Learn Today. Innovate Tomorrow. Succeed Always."
              description="HI-TECH College is committed to delivering quality technical, vocational, business and professional education. Our learning environment emphasises practical competence, digital innovation and career readiness."
            />

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-8">
              Through structured academic programmes, modern practical
              laboratories, digital learning systems and responsive student
              support, we prepare learners across Kenya for evolving industry
              demands.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="flex gap-3 items-start">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm">Practical Learning</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Hands-on skills and competence.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 items-start">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm">Digital Innovation</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Integrated modern learning systems.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-3">
              <PrimaryButton onClick={() => onNavigate("about")}>
                <span>Discover Our College</span>
                <ArrowRight className="w-4 h-4" />
              </PrimaryButton>

              <button
                type="button"
                onClick={() => onNavigate("contact")}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-6 py-3.5 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Contact Us
              </button>
            </div>
          </div>

          <div className="relative">
            <div
              className="hidden sm:block absolute -top-5 -left-5 w-28 h-28 bg-red-100 dark:bg-red-950/60 rounded-2xl -z-10"
              aria-hidden="true"
            />

            <div className="relative aspect-[5/4] rounded-3xl overflow-hidden bg-slate-100 dark:bg-slate-800 shadow-2xl">
              <img
                src={innovationCampusImg}
                alt="HI-TECH College innovation campus courtyard"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#07162c]/85 via-[#07162c]/15 to-transparent pointer-events-none" />
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <p className="text-[11px] uppercase tracking-widest font-bold text-blue-200">
                  {COLLEGE_INFO.shortName}
                </p>
                <h3 className="text-2xl sm:text-3xl font-extrabold mt-1">
                  Learn &bull; Innovate &bull; Succeed
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 mt-2 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>
                    {COLLEGE_INFO.campuses[0]?.name ?? `${COLLEGE_INFO.headquarters.city}, ${COLLEGE_INFO.headquarters.country}`}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-4 sm:mt-0 sm:absolute sm:-bottom-5 sm:-right-4 max-w-[260px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl rounded-2xl p-5">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span className="font-bold text-xs">
                  Education &amp; Innovation
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Building technical knowledge, practical skills and professional
                confidence since {COLLEGE_INFO.established}.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 04. Admissions Promotion */}
      <section className="px-4 sm:px-6">
        <div className="max-w-7xl mx-auto rounded-3xl overflow-hidden bg-gradient-to-r from-[#153b70] via-[#102b55] to-[#07162c] text-white relative">
          <div
            className="hidden sm:block absolute -right-20 -top-24 w-80 h-80 rounded-full border-[35px] border-white/5 pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="hidden lg:block absolute right-40 -bottom-32 w-80 h-80 rounded-full border-[35px] border-white/5 pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-4">
              <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-widest">
                <Sparkles className="w-4 h-4" />
                <span>Admissions Office</span>
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
                Your Future Starts Here.
              </h2>

              <p className="text-sm sm:text-base text-blue-100 leading-7">
                Explore our accredited academic programmes and submit your
                application directly through the HI-TECH College admissions
                system.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <PrimaryButton onClick={() => handleApply()}>
                <span>Apply Online</span>
                <ArrowRight className="w-4 h-4" />
              </PrimaryButton>

              <button
                type="button"
                onClick={() => onNavigate("admissions")}
                className="rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 px-6 py-3.5 text-sm font-bold transition cursor-pointer"
              >
                Admission Information
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 05. Academic Programmes */}
      <section className="py-20 sm:py-24 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-9">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <SectionHeading
              eyebrow="Academic Excellence"
              title="Explore Our Programmes"
              description="Discover academic and professional programmes loaded directly from the college catalogue, designed for practical competence and career readiness."
            />

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div
                className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700"
                role="group"
                aria-label="Programme layout"
              >
                <button
                  type="button"
                  onClick={() => setCourseLayout("scroll")}
                  aria-pressed={courseLayout === "scroll"}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    courseLayout === "scroll"
                      ? "bg-white dark:bg-slate-700 shadow text-[#153b70] dark:text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Carousel
                </button>

                <button
                  type="button"
                  onClick={() => setCourseLayout("grid")}
                  aria-pressed={courseLayout === "grid"}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    courseLayout === "grid"
                      ? "bg-white dark:bg-slate-700 shadow text-[#153b70] dark:text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Grid
                </button>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="inline-flex items-center gap-2 text-sm font-bold text-[#153b70] dark:text-blue-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>All Programmes</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative max-w-md">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={courseSearch}
              onChange={(event) => setCourseSearch(event.target.value)}
              placeholder="Search programmes by title, code or department..."
              aria-label="Search academic programmes"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-3 pl-11 pr-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#153b70] dark:focus:ring-blue-500"
            />
          </div>

          {coursesLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="h-4 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-6 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
                  </div>
                  <div className="h-9 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          ) : coursesError ? (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-8 text-center">
              <BookOpen className="w-9 h-9 mx-auto text-amber-600 dark:text-amber-400" />
              <h3 className="font-bold mt-3 text-slate-900 dark:text-white">
                Unable to load programmes right now
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                Visit the Academics page to view the full programme directory.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="mt-5 font-bold text-sm text-[#153b70] dark:text-blue-300 hover:underline cursor-pointer"
              >
                Explore Academics &rarr;
              </button>
            </div>
          ) : filteredCourses.length > 0 ? (
            courseLayout === "scroll" ? (
              <ScrollView
                direction="horizontal"
                snap
                showArrows
                fadeColor="from-white dark:from-[#081321]"
                ariaLabel="Featured academic programmes"
              >
                <div className="flex gap-5 pb-4 px-1">
                  {filteredCourses.map((course) => (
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
                {filteredCourses.map((course) => (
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
              <BookOpen className="w-10 h-10 mx-auto text-slate-400" />
              <h3 className="font-bold mt-3">
                {courseSearch.trim()
                  ? "No matching programmes found"
                  : "Programmes are being updated"}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                {courseSearch.trim()
                  ? "Try a different keyword or browse the full academic catalogue."
                  : "Published programmes from the college registry will appear here automatically."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCourseSearch("");
                  onNavigate("academics");
                }}
                className="mt-5 font-bold text-sm text-[#153b70] dark:text-blue-300 hover:underline cursor-pointer"
              >
                View Full Catalogue
              </button>
            </div>
          )}

          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => onNavigate("academics")}
              className="inline-flex items-center gap-2 border border-slate-300 dark:border-slate-700 rounded-xl px-7 py-3 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <span>
                {courses.length > 0
                  ? `Explore All ${courses.length} Programmes`
                  : "Explore Academic Programmes"}
              </span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 06. Why Choose HI-TECH College */}
      <section className="py-20 bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            eyebrow="The HI-TECH Difference"
            title="Why Choose HI-TECH College?"
            description="An educational environment designed to combine academic learning, practical skills, technology and professional growth."
            centered
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-12">
            {WHY_CHOOSE.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-7 hover:-translate-y-1 hover:shadow-xl transition-all duration-300"
                >
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-[#153b70] dark:text-blue-300 flex items-center justify-center group-hover:bg-[#153b70] group-hover:text-white transition-colors">
                    <Icon className="w-7 h-7" />
                  </div>

                  <h3 className="text-base font-extrabold mt-6">{item.title}</h3>

                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                    {item.description}
                  </p>

                  <div
                    className="mt-6 w-10 h-1 rounded-full bg-[#d92332] group-hover:w-16 transition-all"
                    aria-hidden="true"
                  />
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 07. Campus Facilities */}
      <section className="py-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <SectionHeading
              eyebrow="Campus Experience"
              title="Learn Beyond the Classroom"
              description="Explore learning spaces and services that support academic achievement, collaboration and personal development."
            />

            <button
              type="button"
              onClick={() => onNavigate("campus-life")}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#153b70] dark:text-blue-300 hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>Explore Campus Life</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CAMPUS_SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <article
                  key={service.title}
                  className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:shadow-xl transition"
                >
                  <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={service.image}
                      alt={service.alt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                    />
                  </div>

                  <div className="p-6">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/70 text-[#153b70] dark:text-blue-300 flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>

                    <h3 className="font-extrabold mt-5">{service.title}</h3>

                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                      {service.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 08. Student Portal */}
      <section className="px-4 sm:px-6 pb-20">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-[#0c2345] text-white">
            <div className="lg:col-span-7 p-7 sm:p-12 space-y-6">
              <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-widest">
                <Lock className="w-4 h-4" />
                <span>Secure Digital Access</span>
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
                Your College.
                <span className="block text-blue-300">Your Portal.</span>
                Your Future.
              </h2>

              <p className="text-sm text-blue-100 leading-relaxed max-w-xl">
                The HI-TECH College Smart Portal brings academic services,
                timetables, fee records, transcripts and institutional notices
                together in one secure digital environment.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {QUICK_PORTAL_SERVICES.map((service) => {
                  const Icon = service.icon;
                  return (
                    <div key={service.title} className="flex items-start gap-3">
                      <div className="w-9 h-9 shrink-0 rounded-lg bg-white/10 flex items-center justify-center">
                        <Icon className="w-5 h-5 text-blue-200" />
                      </div>
                      <div>
                        <p className="text-sm font-bold">{service.title}</p>
                        <p className="text-xs text-blue-200 mt-1">
                          {service.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-1">
                <PrimaryButton onClick={onOpenPortalModal}>
                  <Lock className="w-4 h-4" />
                  <span>Access Student Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </PrimaryButton>
              </div>

              <p className="text-xs text-slate-300">
                Portal access requires an activated HI-TECH College account and
                authorised credentials.
              </p>
            </div>

            <div className="lg:col-span-5 bg-gradient-to-br from-[#153b70] to-[#07162c] p-8 sm:p-10 flex items-center justify-center">
              <div className="w-full max-w-sm bg-white rounded-3xl p-6 text-slate-900 shadow-2xl">
                <div className="flex justify-between items-center border-b border-slate-100 pb-5">
                  <div>
                    <p className="text-xs font-bold text-[#153b70]">
                      HI-TECH COLLEGE
                    </p>
                    <h3 className="text-lg font-extrabold mt-1">Smart Portal</h3>
                  </div>

                  <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center">
                    <GraduationCap className="w-7 h-7 text-[#153b70]" />
                  </div>
                </div>

                <div className="space-y-3 mt-6">
                  {QUICK_PORTAL_SERVICES.slice(0, 4).map((service) => {
                    const Icon = service.icon;
                    return (
                      <div
                        key={service.title}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50"
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-5 h-5 text-[#153b70]" />
                          <span className="text-xs font-bold">
                            {service.title}
                          </span>
                        </div>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 p-4 rounded-xl bg-blue-50">
                  <div className="flex gap-2 items-center text-[#153b70]">
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                    <span className="text-xs font-bold">
                      Secure Student Services
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-2">
                    Sign in using your registration number and password after
                    account activation.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenPortalModal}
                  className="w-full mt-5 rounded-xl bg-[#153b70] text-white py-3 text-xs font-bold hover:bg-[#102b55] transition cursor-pointer"
                >
                  Open Portal
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 09. Admission Process */}
      <section className="py-20 bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHeading
            eyebrow="Start Your Journey"
            title="How to Join HI-TECH College"
            description="Follow our four-step admissions process to begin your academic journey."
            centered
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
            {ADMISSION_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 hover:shadow-lg transition"
                >
                  <div className="flex justify-between items-center">
                    <span className="text-4xl font-black text-blue-100 dark:text-blue-950 tabular-nums">
                      {step.number}
                    </span>
                    <Icon className="w-6 h-6 text-[#153b70] dark:text-blue-300" />
                  </div>

                  <h3 className="font-extrabold text-base mt-6">{step.title}</h3>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="text-center mt-10">
            <PrimaryButton onClick={() => handleApply()}>
              <span>Begin Application</span>
              <ArrowRight className="w-4 h-4" />
            </PrimaryButton>
          </div>
        </div>
      </section>

      {/* 10. News, Events & Announcements */}
      <section className="py-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-9">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <SectionHeading
              eyebrow="College Updates"
              title="News, Events & Announcements"
              description="Stay informed about upcoming events, graduation notices and announcements published by HI-TECH College."
            />

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate("events")}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-[#153b70] dark:hover:text-blue-300 cursor-pointer whitespace-nowrap"
              >
                <CalendarDays className="w-4 h-4" />
                <span>Events Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("news")}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#153b70] dark:text-blue-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>All Updates</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {newsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5" aria-busy="true">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-52 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="h-4 w-20 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-5 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
                  </div>
                  <div className="h-4 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          ) : latestNews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {latestNews.map((article) => (
                <article
                  key={article.id}
                  className="group relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 hover:shadow-xl hover:-translate-y-1 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex justify-between items-center gap-3">
                      <span className="bg-blue-50 dark:bg-blue-950/70 text-[#153b70] dark:text-blue-300 rounded-lg px-3 py-1 text-xs font-bold">
                        {article.category}
                      </span>

                      <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 tabular-nums">
                        <CalendarDays className="w-3.5 h-3.5" />
                        <span>{article.publishedDate}</span>
                      </span>
                    </div>

                    <h3 className="font-extrabold text-lg mt-5 leading-snug group-hover:text-[#153b70] dark:group-hover:text-blue-300 transition">
                      {article.title}
                    </h3>

                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-3 leading-relaxed line-clamp-3">
                      {article.summary}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                    <span className="text-xs font-bold text-[#153b70] dark:text-blue-300">
                      Read Announcement
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#153b70] dark:text-blue-300 group-hover:translate-x-1 transition-transform" />
                  </div>

                  <button
                    type="button"
                    aria-label={`Read ${article.title}`}
                    onClick={() => onNavigate("news")}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer focus-visible:opacity-100 focus-visible:bg-transparent focus-visible:ring-2 focus-visible:ring-[#153b70] rounded-2xl"
                  />
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
              <CalendarDays className="w-10 h-10 mx-auto text-slate-400" />
              <h3 className="font-bold mt-3">No published updates yet</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                New announcements, academic notices and events will appear here
                once published by the college.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("graduation")}
                className="mt-5 font-bold text-sm text-[#153b70] dark:text-blue-300 hover:underline cursor-pointer"
              >
                View Graduation Information &rarr;
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 11. Student Experience */}
      <section className="py-20 bg-[#0c2345] text-white px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="text-amber-300 text-xs font-bold uppercase tracking-widest">
              Student Experience
            </span>

            <h2 className="text-3xl sm:text-4xl font-extrabold mt-4 leading-tight">
              More Than Education.
              <span className="block text-blue-300">
                A Community for Growth.
              </span>
            </h2>

            <p className="text-sm text-blue-100 leading-8 mt-5">
              Education goes beyond attending lectures. Our campus fosters an
              environment that encourages participation, innovation,
              collaboration and personal development.
            </p>

            <div className="grid grid-cols-2 gap-5 mt-8">
              {[
                { icon: Users, title: "Student Community" },
                { icon: Trophy, title: "Achievement" },
                { icon: Lightbulb, title: "Innovation" },
                { icon: HeartHandshake, title: "Student Welfare" },
              ].map((item) => {
                const ItemIcon = item.icon;
                return (
                  <div key={item.title} className="flex gap-3 items-center">
                    <ItemIcon className="w-6 h-6 text-amber-300 shrink-0" />
                    <span className="text-sm font-bold">{item.title}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-3 mt-9">
              <button
                type="button"
                onClick={() => onNavigate("campus-life")}
                className="inline-flex items-center gap-2 bg-white text-[#153b70] px-6 py-3.5 rounded-xl font-bold text-sm hover:bg-blue-50 transition cursor-pointer"
              >
                <span>Discover Student Life</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("graduation")}
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/25 text-white px-6 py-3.5 rounded-xl font-bold text-sm transition cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 text-amber-300" />
                <span>Graduation</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <img
              src={libraryPromoImg}
              alt="Students studying in the digital library at HI-TECH College"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="rounded-2xl aspect-[4/5] w-full object-cover shadow-xl"
            />
            <img
              src={engineeringLabImg}
              alt="Students collaborating on practical projects in the engineering laboratory"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="rounded-2xl aspect-[4/5] w-full object-cover mt-8 shadow-xl"
            />
          </div>
        </div>
      </section>

      {/* 11b. Approved Student Testimonials (shown only when admin approves entries) */}
      {homepage.approvedTestimonials.length > 0 && (
        <section className="py-20 px-4 sm:px-6 bg-white dark:bg-[#081321]">
          <div className="max-w-7xl mx-auto">
            <SectionHeading
              eyebrow="Student Voices"
              title="Stories From Our Community"
              description="Verified reflections shared by HI-TECH College students and graduates."
              centered
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
              {homepage.approvedTestimonials.slice(0, 6).map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-7 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <MessageSquareQuote className="w-7 h-7 text-[#d92332] dark:text-red-400" aria-hidden="true" />
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-7">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                    <p className="text-sm font-extrabold text-[#153b70] dark:text-blue-300">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.roleOrProgramme}
                      {item.cohort ? ` · ${item.cohort}` : ""}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 12. Frequently Asked Questions */}
      <section className="py-20 bg-slate-50 dark:bg-slate-900/60 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <SectionHeading
            eyebrow="Student Information"
            title="Frequently Asked Questions"
            description="Find answers to common questions about admissions, registration numbers, fees and studying at HI-TECH College."
            centered
          />

          <div className="space-y-3 mt-10">
            {FAQS_LIST.slice(0, 10).map((faq, index) => {
              const isOpen = openFaq === index;
              const panelId = `home-faq-panel-${index}`;
              return (
                <div
                  key={faq.question}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="w-full flex items-center justify-between gap-4 text-left p-5 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <span className="flex items-center gap-3 font-bold text-sm text-slate-900 dark:text-white">
                      <span className="w-8 h-8 shrink-0 rounded-lg bg-blue-50 dark:bg-blue-950/70 flex items-center justify-center">
                        <HelpCircle className="w-4 h-4 text-[#153b70] dark:text-blue-300" />
                      </span>
                      <span>{faq.question}</span>
                    </span>

                    <ChevronDown
                      className={`w-5 h-5 shrink-0 text-slate-500 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div id={panelId} className="px-5 pb-5 pl-16">
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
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
              className="inline-flex items-center gap-2 text-sm font-bold text-[#153b70] dark:text-blue-300 hover:underline cursor-pointer"
            >
              <span>Visit Student Resources</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 13. Final Admissions Banner */}
      <section className="px-4 sm:px-6 py-20">
        <div className="max-w-7xl mx-auto rounded-3xl bg-gradient-to-br from-[#102b55] via-[#153b70] to-[#07162c] text-white p-8 sm:p-14 text-center relative overflow-hidden">
          <div
            className="hidden sm:block absolute -left-24 -top-24 w-72 h-72 rounded-full border-[40px] border-white/5 pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="hidden sm:block absolute -right-24 -bottom-24 w-72 h-72 rounded-full border-[40px] border-white/5 pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-3xl mx-auto">
            <div className="flex justify-center mb-5">
              <div className="w-16 h-16 bg-white/10 border border-white/20 rounded-2xl flex items-center justify-center">
                <GraduationCap className="w-9 h-9 text-amber-300" />
              </div>
            </div>

            <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
              {COLLEGE_INFO.shortName.toUpperCase()}
            </p>

            <h2 className="text-3xl sm:text-5xl font-black mt-4 leading-tight text-balance">
              Take the Next Step Towards Your Future.
            </h2>

            <p className="text-sm sm:text-base text-blue-100 mt-5 leading-relaxed">
              Discover your potential, develop practical skills and prepare for
              tomorrow&apos;s opportunities. Start your journey with HI-TECH
              College.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-9">
              <PrimaryButton
                onClick={() => handleApply()}
                className="w-full sm:w-auto px-8 py-4"
              >
                <span>Apply to HI-TECH</span>
                <ArrowRight className="w-4 h-4" />
              </PrimaryButton>

              <button
                type="button"
                onClick={() => onNavigate("contact")}
                className="w-full sm:w-auto bg-white/10 hover:bg-white/20 border border-white/25 px-8 py-4 rounded-xl font-bold text-sm transition cursor-pointer"
              >
                Talk to Admissions
              </button>
            </div>

            <p className="text-xs text-blue-200 mt-7 tracking-widest">
              LEARN &bull; INNOVATE &bull; SUCCEED
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
