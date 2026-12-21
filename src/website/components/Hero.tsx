import React, { useEffect, useMemo, useState } from "react";
import {
  GraduationCap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Lock,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import {
  createDefaultHomepageCmsConfig,
  sanitizeHomepageUrl,
  type HomepageCtaTarget,
  type HomepageHeroConfig,
  type HomepageImageKey,
  type HomepageLiveStats,
  type HomepageStatsConfig,
} from "../../../shared/homepageCms";
import computingLabImg from "../../assets/images/hitech_computing_lab_1794981896260.jpg";
import innovationHubImg from "../../assets/images/hitech_innovation_campus_1794981896251.jpg";
import campusBannerImg from "../../assets/images/campus_hero_banner_1794587290452.jpg";
import libraryPromoImg from "../../assets/images/student_library_promo_1794587291004.jpg";
import businessFinanceImg from "../../assets/images/dept_business_finance_1795068915149.jpg";
import engineeringLabImg from "../../assets/images/dept_engineering_lab_1795068915130.jpg";

interface HeroProps {
  onNavigate: (page: string) => void;
  onOpenPortalModal: () => void;
  heroConfig?: HomepageHeroConfig;
  statsConfig?: HomepageStatsConfig;
  liveStats?: HomepageLiveStats;
}

const IMAGE_KEY_MAP: Record<HomepageImageKey, string> = {
  "computing-lab": computingLabImg,
  "innovation-campus": innovationHubImg,
  "campus-banner": campusBannerImg,
  "digital-library": libraryPromoImg,
  "business-finance": businessFinanceImg,
  "engineering-lab": engineeringLabImg,
};

export default function Hero({
  onNavigate,
  onOpenPortalModal,
  heroConfig,
  statsConfig,
  liveStats,
}: HeroProps) {
  const { reducedMotion } = useTheme();
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const defaults = useMemo(() => createDefaultHomepageCmsConfig(), []);
  const hero = heroConfig ?? defaults.hero;
  const statsCfg = statsConfig ?? defaults.stats;

  const slides = useMemo(() => {
    const active = (hero.slides ?? []).filter((s) => s.active);
    const source = active.length > 0 ? active : defaults.hero.slides;
    return source.map((slide) => {
      const safeCustomUrl = sanitizeHomepageUrl(slide.imageUrl);
      return {
        id: slide.id,
        image: safeCustomUrl || IMAGE_KEY_MAP[slide.imageKey] || innovationHubImg,
        alt: slide.alt,
        tag: slide.tag,
        title: slide.title,
        caption: slide.caption,
      };
    });
  }, [defaults.hero.slides, hero.slides]);

  const safeIndex = activeSlide >= slides.length ? 0 : activeSlide;
  const currentSlide = slides[safeIndex];
  const autoPlayActive = !isPaused && !reducedMotion && slides.length > 1;

  useEffect(() => {
    if (!autoPlayActive) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [autoPlayActive, slides.length]);

  const handlePrevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % slides.length);
  };

  const triggerCta = (target: HomepageCtaTarget) => {
    if (target === "portal") {
      onOpenPortalModal();
      return;
    }
    onNavigate(target);
  };

  const statItems = [
    {
      value:
        statsCfg.showLiveCounts && liveStats && liveStats.studentsEnrolled > 0
          ? liveStats.studentsEnrolled.toLocaleString()
          : statsCfg.fallbackStudentsLabel || "Active",
      label: "Enrolled Students",
      tone: "text-white",
    },
    {
      value:
        statsCfg.showLiveCounts && liveStats && liveStats.academicProgrammes > 0
          ? String(liveStats.academicProgrammes)
          : statsCfg.fallbackProgrammesLabel || "TVETA",
      label: "Accredited Programmes",
      tone: "text-amber-400",
    },
    {
      value:
        statsCfg.showLiveCounts && liveStats && liveStats.activeCampuses > 0
          ? String(liveStats.activeCampuses)
          : statsCfg.fallbackCampusesLabel || "Multi-Campus",
      label: "Learning Centres",
      tone: "text-white",
    },
    {
      value:
        statsCfg.showLiveCounts && liveStats && liveStats.departmentsCount > 0
          ? String(liveStats.departmentsCount)
          : statsCfg.fallbackDepartmentsLabel || "Core",
      label: "Academic Departments",
      tone: "text-emerald-400",
    },
  ];

  return (
    <div className="relative bg-[#0d2345] text-white overflow-hidden">
      {/* Ambient Campus Backdrop */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        {slides.map((slide, index) => (
          <img
            key={slide.id}
            src={slide.image}
            alt=""
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${
              index === safeIndex ? "opacity-25 hero-ken-burns" : "opacity-0"
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-[#07162c]/95 via-[#0d2345]/88 to-[#0d2345]/75" />
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]" />
      </div>

      {/* Hero Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-14 lg:pb-20 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <div className="hero-fade-up inline-flex items-center gap-2 text-blue-200 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{hero.kicker}</span>
            </div>

            <h1 className="hero-fade-up hero-delay-1 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              {hero.headlineLine1} <br className="hidden sm:inline" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-300 via-sky-200 to-white">
                {hero.headlineHighlight}
              </span>
            </h1>

            <p className="hero-fade-up hero-delay-2 text-base sm:text-lg text-slate-200 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              {hero.subheading}
            </p>

            {/* Action Buttons */}
            <div className="hero-fade-up hero-delay-2 flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => triggerCta(hero.primaryCtaTarget)}
                className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-6 py-3.5 rounded-xl font-bold text-sm tracking-wide transition-all duration-200 hover:-translate-y-0.5 shadow-lg shadow-red-950/40 flex items-center gap-2 group cursor-pointer"
              >
                <span>{hero.primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
              </button>

              <button
                type="button"
                onClick={() => triggerCta(hero.secondaryCtaTarget)}
                className="bg-white/10 hover:bg-white/20 text-white border border-white/25 px-5 py-3.5 rounded-xl font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5 flex items-center gap-2 cursor-pointer backdrop-blur-sm"
              >
                <Lock className="w-4 h-4 text-amber-300" />
                <span>{hero.secondaryCtaLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="text-slate-200 hover:text-white px-3 py-3 text-sm font-semibold transition-colors underline underline-offset-4 cursor-pointer"
              >
                Explore Programmes
              </button>
            </div>

            {/* Trust Points */}
            {hero.trustPoints.length > 0 && (
              <div className="hero-fade-up hero-delay-3 pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-y-2 gap-x-6 text-xs text-slate-200">
                {hero.trustPoints.map((point) => (
                  <div key={point} className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Thumbnail Selector Strip */}
            <div className="hero-fade-up hero-delay-3 pt-3">
              <div className="grid grid-cols-4 gap-2.5 max-w-lg mx-auto lg:mx-0">
                {slides.slice(0, 4).map((slide, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`View campus showcase: ${slide.title}`}
                      aria-pressed={isActive}
                      className={`group relative rounded-xl overflow-hidden aspect-video border transition-all duration-200 cursor-pointer focus-visible:ring-2 focus-visible:ring-sky-300 ${
                        isActive
                          ? "border-sky-300 ring-2 ring-sky-400/50 scale-[1.03] shadow-lg"
                          : "border-white/20 opacity-75 hover:opacity-100 hover:border-white/50"
                      }`}
                    >
                      <img
                        src={slide.image}
                        alt={slide.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 to-transparent px-1.5 py-1 text-[9px] font-bold tracking-wide text-white truncate block text-left">
                        {slide.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Live Carousel & Portal Gateway */}
          <div className="lg:col-span-6 hero-fade-up hero-delay-2">
            <div className="bg-gradient-to-b from-white/12 to-white/5 border border-white/20 rounded-2xl p-4 sm:p-5 backdrop-blur-md shadow-2xl space-y-4">
              <div className="relative rounded-xl overflow-hidden aspect-video bg-slate-950 border border-white/15 group">
                {slides.map((slide, idx) => (
                  <img
                    key={slide.id}
                    src={slide.image}
                    alt={slide.alt}
                    referrerPolicy="no-referrer"
                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out ${
                      idx === safeIndex
                        ? "opacity-100 scale-100"
                        : "opacity-0 scale-105 pointer-events-none"
                    }`}
                  />
                ))}

                <div className="absolute inset-0 bg-gradient-to-t from-[#07162c]/95 via-[#07162c]/25 to-transparent pointer-events-none" />

                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                  <span className="text-sky-200 text-[11px] font-semibold tracking-wide drop-shadow">
                    {currentSlide.tag}
                  </span>

                  {slides.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPaused((p) => !p)}
                        aria-label={isPaused ? "Resume campus slideshow" : "Pause campus slideshow"}
                        className="w-7 h-7 rounded-full bg-[#07162c]/80 hover:bg-[#07162c] border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={handlePrevSlide}
                        aria-label="Previous campus photo"
                        className="w-7 h-7 rounded-full bg-[#07162c]/80 hover:bg-[#07162c] border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextSlide}
                        aria-label="Next campus photo"
                        className="w-7 h-7 rounded-full bg-[#07162c]/80 hover:bg-[#07162c] border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="absolute bottom-3 inset-x-3 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                      {currentSlide.title}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-200 truncate">
                      {currentSlide.caption}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 pb-1">
                    {slides.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setActiveSlide(idx)}
                        aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                        className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                          idx === safeIndex ? "w-5 bg-amber-400" : "w-1.5 bg-white/45 hover:bg-white/75"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {autoPlayActive && (
                  <div className="absolute bottom-0 inset-x-0 h-0.5 bg-white/15">
                    <div
                      key={safeIndex}
                      className="h-full bg-gradient-to-r from-sky-400 to-amber-400 hero-slide-progress"
                    />
                  </div>
                )}
              </div>

              <div className="bg-slate-900/65 p-3 rounded-xl border border-white/10 flex items-center justify-between gap-3 hero-float-slow">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-sky-500/20 border border-sky-300/40 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5 text-sky-300" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">Digital Student Portal</div>
                    <div className="text-[11px] text-slate-300 truncate">Sign in with your registration number</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-700/50 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="text-[10px] text-slate-300">Course Units</div>
                  <div className="font-bold text-white text-xs sm:text-sm mt-0.5">Register online</div>
                </div>
                <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-700/50 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="text-[10px] text-slate-300">Results</div>
                  <div className="font-bold text-amber-300 text-xs sm:text-sm mt-0.5">View every term</div>
                </div>
                <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-700/50 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="text-[10px] text-slate-300">Transcripts</div>
                  <div className="font-bold text-emerald-300 text-xs sm:text-sm mt-0.5">Instant PDF</div>
                </div>
                <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-700/50 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="text-[10px] text-slate-300">M-Pesa STK</div>
                  <div className="font-bold text-sky-300 text-xs sm:text-sm mt-0.5">Direct Push</div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenPortalModal}
                  className="w-full sm:flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white font-bold py-3 px-4 rounded-xl text-xs transition-all duration-200 hover:-translate-y-0.5 shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Enter Student Portal Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("verify")}
                  className="text-[11px] font-semibold text-slate-200 hover:text-white underline underline-offset-2 whitespace-nowrap px-2 py-1.5 cursor-pointer"
                >
                  Verify Certificate &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Institutional Statistics Strip (Live PostgreSQL Counts with Clean Fallback) */}
      <div className="relative z-10 bg-[#08182f]/95 border-t border-b border-blue-900/60 py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {statItems.map((item) => (
            <div key={item.label} className="transition-transform duration-200 hover:-translate-y-0.5">
              <div className={`text-2xl sm:text-3xl font-extrabold tabular-nums ${item.tone}`}>
                {item.value}
              </div>
              <div className="text-xs text-blue-200 mt-0.5">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
