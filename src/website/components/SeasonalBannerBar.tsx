import React, { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Flag,
  GraduationCap,
  Megaphone,
  PartyPopper,
  Sparkles,
  X,
} from "lucide-react";
import type {
  HomepageCtaTarget,
  HomepageIntakeBanner,
  HomepageSeasonalBanner,
  HomepageThemeKey,
} from "../../../shared/homepageCms";

interface SeasonalBannerBarProps {
  intakeBanner: HomepageIntakeBanner | null;
  seasonalBanners: HomepageSeasonalBanner[];
  onNavigate: (page: string) => void;
  onOpenPortalModal: () => void;
}

const THEME_STYLES: Record<
  HomepageThemeKey,
  { wrapper: string; iconBg: string; cta: string; Icon: React.ElementType }
> = {
  default: {
    wrapper: "bg-[#153b70] text-white border-b border-blue-900/50",
    iconBg: "bg-white/15 text-amber-300",
    cta: "bg-white text-[#153b70] hover:bg-blue-50",
    Icon: Megaphone,
  },
  intake: {
    wrapper: "bg-gradient-to-r from-[#d92332] via-[#b81d2a] to-[#153b70] text-white border-b border-red-900/40",
    iconBg: "bg-white/15 text-white",
    cta: "bg-white text-[#153b70] hover:bg-blue-50",
    Icon: CalendarClock,
  },
  graduation: {
    wrapper: "bg-gradient-to-r from-[#07162c] via-[#153b70] to-[#0c2345] text-white border-b border-amber-400/30",
    iconBg: "bg-amber-400/20 text-amber-300",
    cta: "bg-amber-400 text-[#07162c] hover:bg-amber-300",
    Icon: GraduationCap,
  },
  christmas: {
    wrapper: "bg-gradient-to-r from-[#114b37] via-[#153b70] to-[#8f1d28] text-white border-b border-amber-300/30",
    iconBg: "bg-white/15 text-amber-200",
    cta: "bg-[#f5ebdd] text-[#07162c] hover:bg-white",
    Icon: Sparkles,
  },
  easter: {
    wrapper: "bg-gradient-to-r from-[#153b70] via-[#2b4c80] to-[#153b70] text-white border-b border-sky-300/30",
    iconBg: "bg-white/15 text-amber-200",
    cta: "bg-[#f5ebdd] text-[#153b70] hover:bg-white",
    Icon: PartyPopper,
  },
  national: {
    wrapper: "bg-gradient-to-r from-[#121212] via-[#8f1d28] to-[#0e4d32] text-white border-b border-white/20",
    iconBg: "bg-white/15 text-amber-300",
    cta: "bg-white text-[#07162c] hover:bg-slate-100",
    Icon: Flag,
  },
};

export default function SeasonalBannerBar({
  intakeBanner,
  seasonalBanners,
  onNavigate,
  onOpenPortalModal,
}: SeasonalBannerBarProps) {
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});

  const triggerTarget = (target: HomepageCtaTarget) => {
    if (target === "portal") {
      onOpenPortalModal();
      return;
    }
    onNavigate(target);
  };

  const visibleSeasonal = seasonalBanners.filter((b) => !dismissedIds[b.id]);
  const showIntake = Boolean(intakeBanner && !dismissedIds["intake-banner"]);

  if (!showIntake && visibleSeasonal.length === 0) return null;

  return (
    <div className="relative z-30" role="region" aria-label="College announcements">
      {showIntake && intakeBanner && (() => {
        const theme = THEME_STYLES.intake;
        const Icon = theme.Icon;
        return (
          <div className={theme.wrapper}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-3 min-w-0">
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <p className="leading-snug">
                  <strong className="font-extrabold mr-2">{intakeBanner.label}</strong>
                  <span className="text-white/95">{intakeBanner.message}</span>
                  {intakeBanner.deadlineDate && (
                    <span className="ml-2 font-semibold text-amber-200 whitespace-nowrap">
                      Deadline: {intakeBanner.deadlineDate}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => triggerTarget(intakeBanner.ctaTarget)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${theme.cta}`}
                >
                  <span>{intakeBanner.ctaLabel || "Apply Online"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Dismiss intake announcement"
                  onClick={() => setDismissedIds((prev) => ({ ...prev, "intake-banner": true }))}
                  className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {visibleSeasonal.map((banner) => {
        const theme = THEME_STYLES[banner.theme] ?? THEME_STYLES.default;
        const Icon = theme.Icon;
        return (
          <div key={banner.id} className={theme.wrapper}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-3 min-w-0">
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <p className="leading-snug">
                  <strong className="font-extrabold mr-2">{banner.title}</strong>
                  <span className="text-white/95">{banner.message}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {banner.ctaLabel && (
                  <button
                    type="button"
                    onClick={() => triggerTarget(banner.ctaTarget)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${theme.cta}`}
                  >
                    <span>{banner.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Dismiss ${banner.title}`}
                  onClick={() => setDismissedIds((prev) => ({ ...prev, [banner.id]: true }))}
                  className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
