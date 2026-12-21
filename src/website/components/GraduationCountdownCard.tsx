import React, { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, GraduationCap, MapPin } from "lucide-react";
import type { HomepageGraduationConfig } from "../../../shared/homepageCms";

interface GraduationCountdownCardProps {
  graduation: HomepageGraduationConfig;
  onNavigate: (page: string) => void;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  reached: boolean;
}

function computeRemaining(targetIso: string): TimeRemaining {
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, reached: true };
  }
  const diff = targetMs - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, reached: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, reached: false };
}

export default function GraduationCountdownCard({
  graduation,
  onNavigate,
}: GraduationCountdownCardProps) {
  const [remaining, setRemaining] = useState<TimeRemaining | null>(null);

  useEffect(() => {
    setRemaining(computeRemaining(graduation.ceremonyDate));
    const id = window.setInterval(() => {
      setRemaining(computeRemaining(graduation.ceremonyDate));
    }, 1000);
    return () => window.clearInterval(id);
  }, [graduation.ceremonyDate]);

  const parsedDate = new Date(graduation.ceremonyDate);
  const formattedDate = Number.isNaN(parsedDate.getTime())
    ? graduation.ceremonyDate
    : parsedDate.toLocaleDateString("en-KE", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });

  const units = [
    { label: "Days", value: remaining ? String(remaining.days).padStart(2, "0") : "--" },
    { label: "Hours", value: remaining ? String(remaining.hours).padStart(2, "0") : "--" },
    { label: "Minutes", value: remaining ? String(remaining.minutes).padStart(2, "0") : "--" },
    { label: "Seconds", value: remaining ? String(remaining.seconds).padStart(2, "0") : "--" },
  ];

  return (
    <section className="px-4 sm:px-6 pt-12">
      <div className="max-w-7xl mx-auto rounded-3xl bg-gradient-to-br from-[#07162c] via-[#153b70] to-[#0c2345] text-white p-7 sm:p-10 shadow-xl border border-blue-900/50 relative overflow-hidden">
        <div
          className="hidden sm:block absolute -right-16 -top-16 w-64 h-64 rounded-full border-[28px] border-amber-300/10 pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-widest">
              <GraduationCap className="w-4 h-4" />
              <span>Graduation Countdown</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
              {graduation.title}
            </h2>
            {graduation.subtitle && (
              <p className="text-sm text-blue-100 leading-relaxed max-w-2xl">
                {graduation.subtitle}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-amber-300" />
                <span>{formattedDate}</span>
              </span>
              {graduation.venue && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-amber-300" />
                  <span>{graduation.venue}</span>
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            {remaining?.reached ? (
              <div className="rounded-2xl bg-white/10 border border-white/20 p-5 text-center">
                <p className="text-sm font-bold text-amber-300">Ceremony Day</p>
                <p className="text-xs text-blue-100 mt-1">
                  Visit the Graduation page for ceremony updates and schedules.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2.5 sm:gap-3" aria-live="off">
                {units.map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-2xl bg-white/10 border border-white/15 py-3.5 px-2 text-center"
                  >
                    <div className="text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">
                      {unit.value}
                    </div>
                    <div className="text-[10px] sm:text-xs font-semibold text-blue-100 uppercase tracking-wider mt-1">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate(graduation.ctaTarget || "graduation")}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#d92332] hover:bg-[#b81d2a] text-white px-5 py-3 text-sm font-bold transition cursor-pointer"
            >
              <span>{graduation.ctaLabel || "Graduation Details"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
