import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  CalendarDays,
  Clock3,
  Flag,
  GraduationCap,
  Heart,
  MapPin,
  PartyPopper,
  Sparkles,
  Ticket,
} from "lucide-react";
import {
  publicEventsApi,
  type PublicEventSummary,
} from "../events/eventsApi";
import { mapEventBannerPath } from "../events/eventBannerKeys";
import { resolveWebsiteMediaUrl } from "../../modules/website/website-media";
import type {
  HomepageEventHighlightsConfig,
  HomepageGreetingConfig,
} from "../../../shared/homepageCms";

export interface HomepageMomentsProps {
  /** Optional CMS greeting settings synced with automatic Kenyan holiday greetings. */
  greetingConfig?: HomepageGreetingConfig | null;
  /** Optional CMS event highlights configuration (pinning, titles, max count). */
  eventHighlights?: HomepageEventHighlightsConfig | null;
  /**
   * Approved graduation date in YYYY-MM-DD format.
   * Pass null when the graduation date has not yet been confirmed.
   */
  graduationDate?: string | null;

  /** Optional CMS-provided title and venue shown on the countdown card. */
  graduationTitle?: string;
  graduationVenue?: string;
  graduationSubtitle?: string;
  graduationCtaLabel?: string;
  onOpenGraduation?: () => void;

  /** Called when the visitor wants to see the complete events calendar. */
  onViewEvents: () => void;

  /** Called when the visitor selects a particular event. */
  onOpenEvent?: (slug: string) => void;
}

interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface SeasonalMessage {
  title: string;
  message: string;
  icon: "christmas" | "newyear" | "valentine" | "labour" | "national" | "welcome";
}

export function resolveHomepageGreeting(
  date: Date,
  greetingConfig?: HomepageGreetingConfig | null
): SeasonalMessage | null {
  if (
    greetingConfig?.overrideEnabled &&
    greetingConfig.overrideTitle.trim().length > 0
  ) {
    return {
      title: greetingConfig.overrideTitle.trim(),
      message:
        greetingConfig.overrideMessage.trim() ||
        "Learn new skills, discover opportunities and take the next step towards your future.",
      icon: "newyear",
    };
  }
  if (greetingConfig && greetingConfig.autoHolidayEnabled === false) {
    return null;
  }
  return getSeasonalMessage(date);
}

function getSeasonalMessage(date: Date): SeasonalMessage {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (month === 12 && day >= 20) {
    return {
      title: "Merry Christmas!",
      message:
        "Wishing our students, staff, parents and partners a peaceful Christmas and a joyful festive season.",
      icon: "christmas",
    };
  }

  if (month === 1 && day <= 7) {
    return {
      title: "Happy New Year!",
      message:
        "A new year brings new opportunities to learn, innovate and succeed. Welcome back to HIGHTECH INTERNATIONAL COLLEGE.",
      icon: "newyear",
    };
  }

  if (month === 2 && day === 14) {
    return {
      title: "Happy Valentine's Day!",
      message:
        "Let kindness, friendship and a passion for learning make today special.",
      icon: "valentine",
    };
  }

  if (month === 5 && day === 1) {
    return {
      title: "Happy Labour Day!",
      message:
        "Today we recognise the dedication and hard work of every member of our community.",
      icon: "labour",
    };
  }

  if (month === 6 && day === 1) {
    return {
      title: "Happy Madaraka Day!",
      message:
        "Celebrating Kenya's journey, our shared responsibility and the promise of a brighter future.",
      icon: "national",
    };
  }

  if (month === 10 && day === 10) {
    return {
      title: "Happy Huduma Day!",
      message:
        "Celebrating service, responsibility and the people who help our communities grow.",
      icon: "national",
    };
  }

  if (month === 10 && day === 20) {
    return {
      title: "Happy Mashujaa Day!",
      message:
        "Honouring the courage and contribution of those who have helped shape our nation.",
      icon: "national",
    };
  }

  if (month === 12 && day === 12) {
    return {
      title: "Happy Jamhuri Day!",
      message:
        "Celebrating Kenya's independence and our shared commitment to progress.",
      icon: "national",
    };
  }

  return {
    title: "Welcome to HIGHTECH INTERNATIONAL COLLEGE",
    message:
      "Learn new skills, discover opportunities and take the next step towards your future.",
    icon: "welcome",
  };
}

function renderSeasonalIcon(icon: SeasonalMessage["icon"]) {
  switch (icon) {
    case "christmas":
      return <Sparkles className="h-6 w-6 text-[#d92332] dark:text-red-300" />;
    case "newyear":
      return <PartyPopper className="h-6 w-6 text-amber-600 dark:text-amber-300" />;
    case "valentine":
      return <Heart className="h-6 w-6 text-[#d92332] dark:text-red-300" />;
    case "labour":
      return <Award className="h-6 w-6 text-[#153b70] dark:text-blue-300" />;
    case "national":
      return <Flag className="h-6 w-6 text-emerald-700 dark:text-emerald-300" />;
    default:
      return <GraduationCap className="h-6 w-6 text-[#153b70] dark:text-blue-300" />;
  }
}

export function getGraduationCountdown(targetDate: string, now: Date): Countdown | null {
  const datePart = targetDate.trim().slice(0, 10);
  const parts = datePart.split("-").map(Number);

  if (
    parts.length !== 3 ||
    parts.some((part) => !Number.isFinite(part)) ||
    parts[0] < 2000 ||
    parts[1] < 1 ||
    parts[1] > 12 ||
    parts[2] < 1 ||
    parts[2] > 31
  ) {
    return null;
  }

  const target = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);

  // Reject impossible dates such as 31 February.
  if (
    target.getFullYear() !== parts[0] ||
    target.getMonth() !== parts[1] - 1 ||
    target.getDate() !== parts[2]
  ) {
    return null;
  }

  const difference = target.getTime() - now.getTime();
  if (difference <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const totalSeconds = Math.floor(difference / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

function formatEventDate(dateValue: string): string {
  const datePart = dateValue.trim().slice(0, 10);
  const date = new Date(`${datePart}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }
  return date.toLocaleDateString("en-KE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function CountdownUnit({ value, label }: { value: number | null; label: string }) {
  return (
    <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-4 text-center">
      <div className="text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">
        {value === null ? "--" : String(value).padStart(2, "0")}
      </div>
      <div className="mt-1 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-blue-100">
        {label}
      </div>
    </div>
  );
}

function EventCard({
  event,
  onOpen,
}: {
  event: PublicEventSummary;
  onOpen?: (slug: string) => void;
}) {
  const registrationLabel = !event.isRegistrationOpen
    ? "Registration closed"
    : event.isPaid
      ? `Paid · ${event.feeCurrency} ${event.feeAmount.toLocaleString()}`
      : "Free registration";

  const bannerSrc = event.bannerImageUrl
    ? resolveWebsiteMediaUrl(mapEventBannerPath(event.bannerImageUrl, event.category))
    : null;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg">
      <div className="relative flex min-h-36 items-center justify-center overflow-hidden bg-gradient-to-br from-[#153b70] to-[#07162c] px-5 py-7 text-white">
        {bannerSrc ? (
          <img
            src={bannerSrc}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <CalendarDays className="h-12 w-12 text-white/60" aria-hidden="true" />
        )}

        <div className="absolute inset-0 bg-[#07162c]/55" aria-hidden="true" />

        <div className="relative z-10 w-full">
          <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
            {event.category}
          </span>

          <h3 className="mt-3 line-clamp-2 text-lg font-extrabold leading-snug text-white">
            {event.title}
          </h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {event.shortDescription}
        </p>

        <div className="mt-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0 text-[#d92332] dark:text-red-400" />
            <span>{formatEventDate(event.eventDate)}</span>
          </div>

          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 shrink-0 text-[#d92332] dark:text-red-400" />
            <span>
              {event.startTime} &ndash; {event.endTime}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-[#d92332] dark:text-red-400" />
            <span className="line-clamp-1">
              {event.venue || event.campus || "Venue to be confirmed"}
            </span>
          </div>
        </div>

        <div className="mt-auto pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            <span
              className={`text-[11px] font-bold ${
                event.isRegistrationOpen
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {registrationLabel}
            </span>

            <button
              type="button"
              onClick={() => onOpen?.(event.slug)}
              disabled={!onOpen}
              className="inline-flex items-center gap-1 rounded-lg bg-[#153b70] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0f274a] disabled:cursor-default disabled:opacity-60 cursor-pointer"
            >
              <span>View event</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function selectHighlightedEvents(
  allEvents: PublicEventSummary[],
  config?: HomepageEventHighlightsConfig | null
): PublicEventSummary[] {
  const maxEvents = Math.max(1, Math.min(6, config?.maxEvents ?? 3));
  const valid = allEvents.filter((event) => event.status !== "CANCELLED");
  const pinnedIds = config?.featuredEventIds ?? [];
  const pinned: PublicEventSummary[] = [];
  const seen = new Set<string>();

  for (const id of pinnedIds) {
    const match = valid.find((ev) => ev.id === id || ev.slug === id);
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      pinned.push(match);
    }
  }

  const upcomingFallback = valid
    .filter((event) => !event.isPast && !seen.has(event.id))
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

  return [...pinned, ...upcomingFallback].slice(0, maxEvents);
}

export default function HomepageMoments({
  greetingConfig = null,
  eventHighlights = null,
  graduationDate = null,
  graduationTitle = "HIGHTECH INTERNATIONAL COLLEGE Graduation",
  graduationVenue,
  graduationSubtitle,
  graduationCtaLabel = "Graduation Details",
  onOpenGraduation,
  onViewEvents,
  onOpenEvent,
}: HomepageMomentsProps) {
  const [now, setNow] = useState<Date | null>(null);
  const [events, setEvents] = useState<PublicEventSummary[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState("");

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingEvents(true);
    setEventsError("");

    const hasPinned = (eventHighlights?.featuredEventIds?.length ?? 0) > 0;
    publicEventsApi
      .list({ dateFilter: hasPinned ? "ALL" : "UPCOMING" })
      .then((results) => {
        if (cancelled) return;
        setEvents(selectHighlightedEvents(results, eventHighlights));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setEventsError(
          error instanceof Error ? error.message : "Unable to load upcoming events."
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingEvents(false);
      });

    return () => {
      cancelled = true;
    };
  }, [eventHighlights]);

  const seasonalMessage = useMemo(
    () => resolveHomepageGreeting(now ?? new Date(), greetingConfig),
    [now, greetingConfig]
  );

  const graduationCountdown = useMemo(
    () => (graduationDate && now ? getGraduationCountdown(graduationDate, now) : null),
    [graduationDate, now]
  );

  const graduationDateValid = useMemo(
    () => (graduationDate ? getGraduationCountdown(graduationDate, now ?? new Date()) !== null : false),
    [graduationDate, now]
  );

  const graduationHasPassed =
    graduationDate !== null &&
    graduationCountdown !== null &&
    graduationCountdown.days === 0 &&
    graduationCountdown.hours === 0 &&
    graduationCountdown.minutes === 0 &&
    graduationCountdown.seconds === 0;

  return (
    <section className="space-y-12 py-14 sm:py-16">
      {/* Seasonal Greeting */}
      {seasonalMessage && (
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-gradient-to-r from-[#f5ebdd] via-white to-red-50/70 dark:from-slate-900 dark:via-[#0d203c] dark:to-slate-900 p-5 sm:p-7 shadow-sm">
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-sm">
                  {renderSeasonalIcon(seasonalMessage.icon)}
                </div>

                <div>
                  <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#d92332] dark:text-red-400">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>A message from HIGHTECH INTERNATIONAL COLLEGE</span>
                  </div>

                  <h2 className="text-xl font-black text-[#153b70] dark:text-white sm:text-2xl">
                    {seasonalMessage.title}
                  </h2>

                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {seasonalMessage.message}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Learn &bull; Innovate &bull; Succeed
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Graduation Countdown (renders only when an approved graduation date is supplied) */}
      {graduationDate && (
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#153b70] via-[#102b55] to-[#07162c] p-6 text-white shadow-xl sm:p-9 border border-blue-900/50">
            <div
              className="pointer-events-none hidden sm:block absolute -right-12 -top-12 h-56 w-56 rounded-full border-[28px] border-white/5"
              aria-hidden="true"
            />

            <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-amber-200">
                  <GraduationCap className="h-4 w-4" />
                  <span>{graduationTitle}</span>
                </div>

                <h2 className="text-2xl font-black leading-tight sm:text-4xl text-balance">
                  {graduationHasPassed
                    ? "Congratulations to our graduates!"
                    : "The next chapter begins with you."}
                </h2>

                <p className="mt-3 max-w-xl text-sm leading-relaxed text-blue-100">
                  {graduationSubtitle ||
                    (graduationHasPassed
                      ? "We celebrate the hard work, commitment and achievements of our graduating students."
                      : "We look forward to celebrating the achievements of our students, families and academic community.")}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-amber-200">
                  <span className="inline-flex items-center gap-2">
                    <PartyPopper className="h-4 w-4" />
                    <span>
                      {graduationHasPassed
                        ? "Celebrating achievement and new beginnings"
                        : `Graduation date: ${formatEventDate(graduationDate)}`}
                    </span>
                  </span>
                  {graduationVenue && (
                    <span className="inline-flex items-center gap-1.5 text-blue-100">
                      <MapPin className="h-4 w-4 text-amber-300" />
                      <span>{graduationVenue}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                {graduationDateValid ? (
                  graduationHasPassed ? (
                    <div className="rounded-2xl border border-white/15 bg-white/10 p-6 text-center">
                      <GraduationCap className="mx-auto h-9 w-9 text-amber-300" />
                      <p className="mt-3 text-lg font-extrabold">
                        Well done, graduates!
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-2 sm:gap-3" aria-live="off">
                      <CountdownUnit value={graduationCountdown?.days ?? null} label="Days" />
                      <CountdownUnit value={graduationCountdown?.hours ?? null} label="Hours" />
                      <CountdownUnit value={graduationCountdown?.minutes ?? null} label="Minutes" />
                      <CountdownUnit value={graduationCountdown?.seconds ?? null} label="Seconds" />
                    </div>
                  )
                ) : (
                  <div className="rounded-2xl border border-white/15 bg-white/10 p-5 text-sm text-blue-100">
                    The graduation date has not been configured. Once the approved
                    date is supplied, the countdown will appear here.
                  </div>
                )}

                {onOpenGraduation && (
                  <button
                    type="button"
                    onClick={onOpenGraduation}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#d92332] hover:bg-[#b81d2a] px-5 py-3 text-sm font-bold text-white transition cursor-pointer"
                  >
                    <span>{graduationCtaLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Events */}
      {eventHighlights?.enabled !== false && (
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#d92332] dark:text-red-400">
              College calendar
            </p>

            <h2 className="mt-1 text-2xl font-black tracking-tight text-[#153b70] dark:text-white sm:text-3xl">
              {eventHighlights?.sectionTitle || "Upcoming Events & Activities"}
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {eventHighlights?.sectionSubtitle ||
                "Keep up with academic activities, workshops, student events, celebrations and important college dates."}
            </p>
          </div>

          <button
            type="button"
            onClick={onViewEvents}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#153b70] dark:border-blue-400 px-4 py-2.5 text-sm font-bold text-[#153b70] dark:text-blue-300 transition hover:bg-[#153b70] hover:text-white dark:hover:bg-blue-500 dark:hover:text-white cursor-pointer"
          >
            <span>View all events</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {loadingEvents ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-72 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="h-4 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-6 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="h-8 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : events.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onOpen={onOpenEvent} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-6 py-12 text-center">
            <Ticket className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />

            <h3 className="mt-3 font-bold text-slate-800 dark:text-slate-100">
              No upcoming events to display
            </h3>

            <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500 dark:text-slate-400">
              {eventsError ||
                "Please check the college events calendar for announcements and newly published activities."}
            </p>

            <button
              type="button"
              onClick={onViewEvents}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#153b70] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0f274a] cursor-pointer"
            >
              <span>Open events calendar</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      )}
    </section>
  );
}
