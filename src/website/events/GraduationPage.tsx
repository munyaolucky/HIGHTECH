import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Ticket,
  Users,
  Video,
} from "lucide-react";
import {
  publicEventsApi,
  type EventScheduleItemRecord,
  type EventSpeakerRecord,
  type PublicEventSummary,
} from "./eventsApi";
import { mapEventBannerPath } from "./eventBannerKeys";
import { graduationApi } from "../../modules/college-events/graduation/graduation.api";
import type { GraduationEvent } from "../../modules/college-events/graduation/graduation.types";
import { GraduationCountdown } from "../../modules/college-events/graduation/GraduationCountdown";
import {
  formatNairobiDateTime,
  parseCountdownTimestamp,
} from "../../modules/college-events/countdown/countdown.engine";
const capsCelebrationImg = new URL(
  "../../assets/images/graduation_caps_celebration_1797409182363.jpg",
  import.meta.url
).href;
const certificateConferralImg = new URL(
  "../../assets/images/graduation_certificate_conferral_1797409182718.jpg",
  import.meta.url
).href;

export interface GraduationPageProps {
  onBackToEvents: () => void;
  onRegisterEvent: (eventId: string) => void;
  onOpenCalendar: () => void;
  onOpenVerifyTicket: () => void;
  onOpenNews: () => void;
  onOpenStudentGraduation?: () => void;
  onOpenCredentialVerify?: (kind?: "certificate" | "transcript") => void;
  resolveBannerUrl?: (url?: string | null, category?: string) => string | null;
}

const CLEARANCE_STEPS = [
  {
    step: "01",
    department: "Academic",
    title: "Academic Registry Clearance",
    detail:
      "Confirm all required units, approved examinations, and industrial attachment records are verified by your department and the Registrar.",
  },
  {
    step: "02",
    department: "Finance",
    title: "Finance & Accounts Clearance",
    detail:
      "Settle any outstanding tuition, examination, or graduation fee balances and obtain electronic clearance from Finance.",
  },
  {
    step: "03",
    department: "Library",
    title: "Library & Resource Sign-Off",
    detail:
      "Return borrowed textbooks, workshop equipment, and college access resources before the rehearsal deadline.",
  },
  {
    step: "04",
    department: "Administration",
    title: "Administration & RSVP Confirmation",
    detail:
      "Complete administrative sign-off and submit your attendance, guest count, and gown size inside the Student Graduation Hub.",
  },
];

function formatCeremonyStatus(status: string): string {
  return status.replace(/_/g, " ");
}

export default function GraduationPage({
  onBackToEvents,
  onRegisterEvent,
  onOpenCalendar,
  onOpenVerifyTicket,
  onOpenNews,
  onOpenStudentGraduation,
  onOpenCredentialVerify,
  resolveBannerUrl,
}: GraduationPageProps) {
  const [gradEvent, setGradEvent] = useState<GraduationEvent | null>(null);
  const [cmsEvent, setCmsEvent] = useState<PublicEventSummary | null>(null);
  const [schedules, setSchedules] = useState<EventScheduleItemRecord[]>([]);
  const [speakers, setSpeakers] = useState<EventSpeakerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [capsImgError, setCapsImgError] = useState(false);
  const [conferralImgError, setConferralImgError] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      setLoading(false);
      return;
    }
    let active = true;

    const loadGraduation = graduationApi.getPublicGraduation().catch(() => null);
    const loadCms = publicEventsApi
      .getDetail("annual-graduation-ceremony-2026")
      .then((detail) => ({
        event: detail as PublicEventSummary,
        schedules: detail.schedules ?? [],
        speakers: detail.speakers ?? [],
      }))
      .catch(() =>
        publicEventsApi
          .list({ category: "Graduation" })
          .then((rows) => ({
            event: rows[0] ?? null,
            schedules: [] as EventScheduleItemRecord[],
            speakers: [] as EventSpeakerRecord[],
          }))
          .catch(() => ({
            event: null as PublicEventSummary | null,
            schedules: [] as EventScheduleItemRecord[],
            speakers: [] as EventSpeakerRecord[],
          }))
      );

    Promise.all([loadGraduation, loadCms])
      .then(([grad, cms]) => {
        if (!active) return;
        setGradEvent(grad);
        setCmsEvent(cms.event);
        setSchedules(cms.schedules);
        setSpeakers(cms.speakers);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const resolvedCountdownIso = useMemo(() => {
    if (gradEvent?.ceremonyDate && parseCountdownTimestamp(gradEvent.ceremonyDate) !== null) {
      return gradEvent.ceremonyDate;
    }
    if (cmsEvent?.eventDate) {
      const candidate = cmsEvent.eventDate.includes("T")
        ? cmsEvent.eventDate
        : `${cmsEvent.eventDate}T08:30:00+03:00`;
      if (parseCountdownTimestamp(candidate) !== null) {
        return candidate;
      }
    }
    return null;
  }, [gradEvent?.ceremonyDate, cmsEvent?.eventDate]);

  const sortedProgrammeItems = useMemo(() => {
    const items = gradEvent?.programmeItems ?? [];
    return [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [gradEvent?.programmeItems]);

  const heroBanner = resolveBannerUrl
    ? resolveBannerUrl(cmsEvent?.bannerImageUrl || "local:graduation", "Graduation")
    : mapEventBannerPath(cmsEvent?.bannerImageUrl || "local:graduation", "Graduation");

  const ceremonyTitle =
    gradEvent?.title ||
    cmsEvent?.title ||
    "HIGHTECH COLLEGE Graduation Congregation";
  const ceremonyDescription =
    gradEvent?.description ||
    cmsEvent?.fullDescription ||
    "Celebrating graduating cohorts across Computing, Engineering, Business, and Technical Programmes. Check eligibility, track departmental clearance, and confirm ceremony attendance through the Student Portal.";
  const ceremonyVenue =
    gradEvent?.venue ||
    cmsEvent?.venue ||
    "Nairobi Main Campus — Convocation Pavilion";

  const handleOpenCertVerify = () => {
    if (onOpenCredentialVerify) {
      onOpenCredentialVerify("certificate");
    } else {
      onOpenVerifyTicket();
    }
  };

  const handleOpenTranscriptVerify = () => {
    if (onOpenCredentialVerify) {
      onOpenCredentialVerify("transcript");
    } else {
      onOpenVerifyTicket();
    }
  };

  const heroActions = (
    <>
      {onOpenStudentGraduation && (
        <button
          type="button"
          onClick={onOpenStudentGraduation}
          className="inline-flex items-center gap-2 rounded-lg bg-[#E8B44A] hover:bg-[#f2c361] text-[#0B1F38] px-4 py-2.5 text-xs sm:text-sm font-extrabold transition cursor-pointer"
        >
          <GraduationCap size={16} aria-hidden="true" />
          <span>Student Graduation Hub</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      )}
      {cmsEvent && (
        <>
          <button
            type="button"
            onClick={() => onRegisterEvent(cmsEvent.id)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#B83232] hover:bg-[#9c2828] text-white px-4 py-2.5 text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <Ticket size={15} aria-hidden="true" />
            <span>Guest RSVP &amp; Pass</span>
          </button>
          <a
            href={`/api/public/events/${encodeURIComponent(cmsEvent.slug)}/ics`}
            className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-white px-3.5 py-2.5 text-xs font-bold transition"
          >
            <Download size={14} aria-hidden="true" />
            <span>Add to Calendar (.ICS)</span>
          </a>
          {cmsEvent.meetingUrl && (
            <a
              href={cmsEvent.meetingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 hover:bg-white/10 text-white px-3.5 py-2.5 text-xs font-bold transition"
            >
              <Video size={14} aria-hidden="true" />
              <span>Livestream</span>
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          )}
        </>
      )}
      <button
        type="button"
        onClick={handleOpenCertVerify}
        className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/5 hover:bg-white/15 text-white px-3.5 py-2.5 text-xs font-bold transition cursor-pointer"
      >
        <ShieldCheck size={14} aria-hidden="true" />
        <span>Verify Certificate</span>
      </button>
    </>
  );

  return (
    <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0d1628] text-[#102D50] dark:text-slate-100 pb-16 transition-colors">
      {/* Slim Utility Navigation Bar */}
      <div className="bg-[#0B1F38] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBackToEvents}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>All News &amp; Events</span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenNews}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-white/10 transition cursor-pointer"
            >
              <span>News &amp; Bulletins</span>
            </button>
            <button
              type="button"
              onClick={onOpenCalendar}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-white/10 transition cursor-pointer"
            >
              <Calendar size={13} aria-hidden="true" />
              <span>Events Calendar</span>
            </button>
            <button
              type="button"
              onClick={onOpenVerifyTicket}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-white/10 transition cursor-pointer"
            >
              <Ticket size={13} aria-hidden="true" />
              <span>Verify Gate Pass</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCertVerify}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8B44A] hover:bg-[#f2c361] text-[#0B1F38] px-3 py-1.5 text-xs font-extrabold transition cursor-pointer"
            >
              <ShieldCheck size={13} aria-hidden="true" />
              <span>Verify Credential</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Hero — Live Graduation Countdown when a published date is available */}
      {resolvedCountdownIso ? (
        <GraduationCountdown
          flush
          title={ceremonyTitle}
          academicYear={gradEvent?.academicYear}
          description={ceremonyDescription}
          ceremonyDate={resolvedCountdownIso}
          venue={ceremonyVenue}
          registrationClosingDate={gradEvent?.registrationClosingDate}
          actions={heroActions}
        />
      ) : (
        <section
          className="grad-hero grad-hero--flush"
          aria-label="Graduation congregation overview"
        >
          {heroBanner && (
            <img
              src={heroBanner}
              alt="HIGHTECH COLLEGE convocation and graduation grounds"
              referrerPolicy="no-referrer"
              className="grad-hero-media"
            />
          )}
          <div className="grad-hero-scrim" aria-hidden="true" />
          <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-5">
            <p className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#E8B44A]">
              <GraduationCap size={15} aria-hidden="true" />
              <span>Official Academic Congregation</span>
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.08] max-w-3xl">
              {ceremonyTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
              {ceremonyDescription}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-blue-100">
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={15} className="text-[#E8B44A]" aria-hidden="true" />
                <span>
                  {loading
                    ? "Checking published congregation schedule..."
                    : "Ceremony date to be announced by the Academic Registrar"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} className="text-[#E8B44A]" aria-hidden="true" />
                <span>{ceremonyVenue}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">{heroActions}</div>
          </div>
        </section>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-12">
        {/* Ceremony Summary Strip */}
        <section
          aria-label="Convocation logistics"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="rounded-xl bg-white dark:bg-[#111c31] border border-[#dce4ef] dark:border-[#25334d] p-4 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ceremony Status
            </p>
            <p className="text-sm font-extrabold text-[#102D50] dark:text-white">
              {loading
                ? "Loading..."
                : gradEvent
                ? formatCeremonyStatus(gradEvent.status)
                : "Schedule Pending Publication"}
            </p>
            {gradEvent?.registrationOpeningDate && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Opens {formatNairobiDateTime(gradEvent.registrationOpeningDate)}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-white dark:bg-[#111c31] border border-[#dce4ef] dark:border-[#25334d] p-4 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Guest Allowance
            </p>
            <p className="text-sm font-extrabold text-[#102D50] dark:text-white tabular-nums">
              {loading
                ? "Loading..."
                : gradEvent
                ? `Up to ${gradEvent.maximumGuests} invited ${gradEvent.maximumGuests === 1 ? "guest" : "guests"}`
                : "Confirmed upon publication"}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Per approved graduating candidate
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#111c31] border border-[#dce4ef] dark:border-[#25334d] p-4 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Venue &amp; Capacity
            </p>
            <p className="text-sm font-extrabold text-[#102D50] dark:text-white truncate">
              {ceremonyVenue}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
              {cmsEvent
                ? `${cmsEvent.registeredCount} / ${cmsEvent.capacity} RSVPs (${cmsEvent.availableSeats} available)`
                : "Seating allocated to cleared graduands"}
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#111c31] border border-[#dce4ef] dark:border-[#25334d] p-4 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Registry Contact
            </p>
            <p className="text-sm font-extrabold text-[#102D50] dark:text-white">
              {cmsEvent?.contactEmail || "graduation@hitech.ac.ke"}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              {cmsEvent?.contactPhone || "Office of the Academic Registrar"}
            </p>
          </div>
        </section>

        {/* 4-Department Graduation Clearance Checklist */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#B83232] dark:text-red-400">
                Candidate Readiness
              </p>
              <h2 className="text-2xl font-black text-[#102D50] dark:text-white tracking-tight">
                Four-Department Clearance &amp; Registration
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
                Registering in the Student Graduation Hub opens four departmental clearance checks tracked live until final Registrar approval.
              </p>
            </div>
            {onOpenStudentGraduation && (
              <button
                type="button"
                onClick={onOpenStudentGraduation}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white px-4 py-2 text-xs font-bold transition cursor-pointer"
              >
                <span>Open My Clearance Tracker</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CLEARANCE_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl bg-white dark:bg-[#111c31] border border-[#dce4ef] dark:border-[#25334d] p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-black text-[#B83232] dark:text-red-400">
                    {item.step} · {item.department.toUpperCase()}
                  </span>
                  <CheckCircle2
                    size={16}
                    className="text-[#1769AA] dark:text-sky-400"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-sm font-extrabold text-[#102D50] dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Order of Ceremony & Presiding Officers */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 rounded-xl bg-white dark:bg-[#111c31] border border-[#dce4ef] dark:border-[#25334d] p-6 space-y-4">
            <h2 className="text-lg font-black text-[#102D50] dark:text-white flex items-center gap-2">
              <Clock size={18} className="text-[#1769AA] dark:text-sky-400" aria-hidden="true" />
              <span>Order of Ceremony &amp; Academic Procession</span>
            </h2>

            {sortedProgrammeItems.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {sortedProgrammeItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-slate-50/70 dark:bg-[#18253e]/60 p-3.5 flex flex-wrap items-start justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono font-bold text-[#1769AA] dark:text-sky-300">
                        {item.timeLabel}
                      </p>
                      <p className="font-bold text-[#102D50] dark:text-white text-sm">
                        {item.title}
                      </p>
                      {item.speakerOrLead && (
                        <p className="text-slate-600 dark:text-slate-300">{item.speakerOrLead}</p>
                      )}
                      {item.notes && (
                        <p className="text-slate-500 dark:text-slate-400">{item.notes}</p>
                      )}
                    </div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 px-2 py-0.5 rounded">
                      {item.itemType}
                    </span>
                  </div>
                ))}
              </div>
            ) : schedules.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {schedules.map((sc) => (
                  <div
                    key={sc.id}
                    className="bg-slate-50/70 dark:bg-[#18253e]/60 p-3.5 flex flex-wrap items-start justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono font-bold text-[#1769AA] dark:text-sky-300">
                        {sc.timeRange}
                      </p>
                      <p className="font-bold text-[#102D50] dark:text-white text-sm">
                        {sc.title}
                      </p>
                      {sc.speakerName && (
                        <p className="text-slate-600 dark:text-slate-300">{sc.speakerName}</p>
                      )}
                    </div>
                    <span className="text-slate-500 dark:text-slate-400 font-semibold">
                      {sc.location}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#18253e]/40 p-5 text-xs text-slate-600 dark:text-slate-300">
                The official order of ceremony will be published here by the Academic Registrar ahead of congregation.
              </div>
            )}
          </section>

          <section className="lg:col-span-5 rounded-xl bg-white dark:bg-[#111c31] border border-[#dce4ef] dark:border-[#25334d] p-6 space-y-5">
            <div className="space-y-3">
              <h2 className="text-lg font-black text-[#102D50] dark:text-white flex items-center gap-2">
                <Award size={18} className="text-[#B83232] dark:text-red-400" aria-hidden="true" />
                <span>Presiding Officers &amp; Speakers</span>
              </h2>
              {speakers.length > 0 ? (
                <div className="space-y-2.5 text-xs">
                  {speakers.map((sp) => (
                    <div
                      key={sp.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#18253e]/60 p-3.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-sm text-[#102D50] dark:text-white">
                          {sp.name}
                        </p>
                        <span className="font-mono text-[10px] font-bold uppercase text-[#102D50] dark:text-sky-200 border border-slate-300 dark:border-slate-700 px-2 py-0.5 rounded">
                          {sp.speakerRole}
                        </span>
                      </div>
                      <p className="text-[#1769AA] dark:text-sky-300 font-semibold">
                        {sp.roleTitle} · {sp.organization}
                      </p>
                      {sp.bio && (
                        <p className="text-slate-600 dark:text-slate-300">{sp.bio}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#18253e]/40 p-4 text-xs text-slate-600 dark:text-slate-300">
                  To be announced by the Academic Registrar once the congregation programme is finalized.
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[#dce4ef] dark:border-[#25334d] bg-[#f4f7fb] dark:bg-[#18253e] p-4 space-y-3 text-xs">
              <p className="font-extrabold text-[#102D50] dark:text-white flex items-center gap-1.5">
                <Users size={15} className="text-[#1769AA] dark:text-sky-400" aria-hidden="true" />
                <span>Public Credential Verification</span>
              </p>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Employers, licensing bodies, and universities can verify official HIGHTECH COLLEGE certificates and academic transcripts without exposing private student records.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleOpenCertVerify}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white px-3 py-2 text-xs font-bold transition cursor-pointer"
                >
                  <ShieldCheck size={13} aria-hidden="true" />
                  <span>Verify Certificate</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenTranscriptVerify}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#102D50] dark:border-slate-600 text-[#102D50] dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 px-3 py-2 text-xs font-bold transition cursor-pointer"
                >
                  <FileCheck2 size={13} aria-hidden="true" />
                  <span>Verify Transcript</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Institutional Convocation Gallery */}
        <section className="space-y-4" aria-label="Graduation milestones and conferral">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8a5c08] dark:text-[#f2c361]">
              Academic Tradition
            </p>
            <h2 className="text-2xl font-black text-[#102D50] dark:text-white tracking-tight">
              From Conferral to Verified Credentials
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <figure className="space-y-2.5">
              <div className="grad-media-frame grad-media-frame--wide">
                {!capsImgError && (
                  <img
                    src={capsCelebrationImg}
                    alt="HIGHTECH COLLEGE graduates tossing mortarboard caps in celebration outdoors"
                    referrerPolicy="no-referrer"
                    onError={() => setCapsImgError(true)}
                    className="grad-media-img grad-media-crop-right"
                  />
                )}
              </div>
              <figcaption className="text-xs text-slate-600 dark:text-slate-300">
                Graduating cohorts celebrate completion of accredited diploma and certificate programmes across all schools.
              </figcaption>
            </figure>

            <figure className="space-y-2.5">
              <div className="grad-media-frame grad-media-frame--wide">
                {!conferralImgError && (
                  <img
                    src={certificateConferralImg}
                    alt="Official academic certificate folder and embossed seal prepared for graduation conferral"
                    referrerPolicy="no-referrer"
                    onError={() => setConferralImgError(true)}
                    className="grad-media-img"
                  />
                )}
              </div>
              <figcaption className="text-xs text-slate-600 dark:text-slate-300">
                Every issued digital certificate and official transcript includes a QR verification link backed by SHA-256 document hashing.
              </figcaption>
            </figure>
          </div>
        </section>
      </div>
    </div>
  );
}
