import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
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
    <div className="relative">
      {/* Full-Bleed Cinematic Campus Hero */}
      <div className="relative min-h-[480px] sm:min-h-[540px] lg:min-h-[600px] flex items-center bg-[#071830] text-white overflow-hidden">
        {/* Background Slideshow */}
        {slides.map((slide, idx) => (
          <img
            key={slide.id}
            src={slide.image}
            alt={slide.alt}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ease-out ${
              idx === safeIndex ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          />
        ))}

        {/* Editorial Contrast Scrim (keeps right side bright and crisp) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#071830]/92 via-[#071830]/68 to-[#071830]/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#071830]/75 to-transparent"
        />

        {/* Foreground Content */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="w-8 h-[2px] bg-[#d92332]" />
              <p className="text-xs sm:text-sm font-medium tracking-wide text-slate-100/95">
                {hero.kicker}
              </p>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-tight leading-[1.06] text-white text-balance">
              {hero.headlineLine1} {hero.headlineHighlight}
            </h1>

            <p className="text-base sm:text-lg text-slate-100/90 max-w-xl leading-relaxed">
              {hero.subheading}
            </p>

            {/* Focused Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => triggerCta(hero.primaryCtaTarget)}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#d92332] hover:bg-[#b81d2a] text-white px-6 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>{hero.primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => triggerCta(hero.secondaryCtaTarget)}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-white/12 hover:bg-white/22 border border-white/35 text-white px-5 py-3.5 text-sm font-semibold backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{hero.secondaryCtaLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="px-2 py-3 text-sm font-medium text-white/90 hover:text-white underline underline-offset-4 decoration-white/40 hover:decoration-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Programmes
              </button>
            </div>
          </div>
        </div>

        {/* Minimal Slide Caption & Controls */}
        <div className="absolute bottom-5 inset-x-0 z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-200/90">
              {hero.trustPoints.slice(0, 3).map((point, idx) => (
                <React.Fragment key={point}>
                  {idx > 0 && <span aria-hidden="true" className="text-white/35">·</span>}
                  <span>{point}</span>
                </React.Fragment>
              ))}
              <span aria-hidden="true" className="hidden sm:inline text-white/35">·</span>
              <button
                type="button"
                onClick={() => onNavigate("verify")}
                className="hidden sm:inline text-white hover:text-sky-200 underline underline-offset-4 decoration-white/35 transition-colors cursor-pointer"
              >
                Verify Certificate
              </button>
            </div>

            {slides.length > 1 && (
              <div className="flex items-center gap-3 shrink-0">
                <span className="hidden md:inline text-xs font-medium text-white/85 truncate max-w-[200px]">
                  {currentSlide.title}
                </span>
                <div className="flex items-center gap-1">
                  {slides.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                      className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                        idx === safeIndex ? "w-5 bg-white" : "w-1.5 bg-white/45 hover:bg-white/80"
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    aria-label={isPaused ? "Resume campus slideshow" : "Pause campus slideshow"}
                    className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={handlePrevSlide}
                    aria-label="Previous campus photo"
                    className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSlide}
                    aria-label="Next campus photo"
                    className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Crisp Architectural Statistics Band */}
      <div className="bg-white dark:bg-[#0c1a30] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4">
          {statItems.map((item, idx) => (
            <div
              key={item.label}
              className={`py-6 px-4 sm:px-6 space-y-1 ${
                idx % 2 === 1 ? "border-l border-slate-200 dark:border-slate-800" : "pl-0 sm:pl-0 md:pl-6"
              } ${
                idx === 0 ? "md:pl-0" : ""
              } ${
                idx >= 2 ? "border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800" : ""
              }`}
            >
              <div className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-[#0b2140] dark:text-white">
                {item.value}
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
