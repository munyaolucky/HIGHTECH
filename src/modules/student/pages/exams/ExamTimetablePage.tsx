import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Download,
  ExternalLink,
  List,
  MapPin,
  Monitor,
  Printer,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { AuthContext } from '../../../../auth/AuthProvider';
import { PortalCard, PortalEmptyState, PortalPageHeader } from '../../../../components/ui/PortalUI';
import { downloadStudentDocument } from '../../../../lib/download';
import { ExamWorkspaceProps, examWorkspaceFetch } from './examWorkspaceUtils';
import ExamVenueDirections from '../../../../components/campus/ExamVenueDirections';

type TimetableViewMode = 'list' | 'calendar';

interface TimetableEntry {
  id: string;
  examDate: string;
  sortKey: number;
  timeLabel: string;
  paperCode: string;
  unitName: string;
  examTitle: string;
  examBody: string;
  mode: 'HALL' | 'ONLINE';
  venueLabel: string;
  seatLabel?: string;
  onlineRoute?: 'exams-online';
  durationMinutes: number;
}

function formatCalendarHeader(dateStr: string): {
  monthDay: string;
  weekday: string;
  isoDate: string;
} {
  const parsed = new Date(`${dateStr}T09:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { monthDay: dateStr, weekday: 'Scheduled', isoDate: dateStr };
  }
  return {
    monthDay: parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    weekday: parsed.toLocaleDateString('en-US', { weekday: 'long' }),
    isoDate: dateStr,
  };
}

export function ExamTimetablePage({ onNavigate, onNotify }: ExamWorkspaceProps) {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const regNo = user?.registrationNumber || 'STUDENT';

  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<TimetableViewMode>('list');
  const [bodyFilter, setBodyFilter] = useState<string>('ALL');
  const [publishedScheduleMeta, setPublishedScheduleMeta] = useState<{
    reference: string;
    title: string;
  } | null>(null);
  const [publishedPapers, setPublishedPapers] = useState<
    Array<{
      id: string;
      unitCode: string;
      unitTitle: string;
      examBody: string;
      deliveryMode: 'WRITTEN_HALL' | 'CBT_LAB';
      campusName: string;
      examDate: string;
      slotLabel: string;
      startTime: string;
      endTime: string;
      durationMinutes: number;
      venueName: string;
      invigilatorName: string;
    }>
  >([]);
  const [academicEntries, setAcademicEntries] = useState<
    Array<{
      id: string;
      reference: string;
      title: string;
      moduleCode: string;
      examBody: string;
      kind: 'INVIGILATED_SITTING' | 'SECURE_CBT_WINDOW';
      scheduledDate: string;
      startTime: string;
      durationMinutes: number;
      room: string;
      campusName: string;
      status: string;
      workstation: string | null;
    }>
  >([]);
  const [notices, setNotices] = useState<
    Array<{
      id: string;
      category: string;
      title: string;
      message: string;
      createdAt: string;
    }>
  >([]);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const [mySchedule, academicTt, notifData] = await Promise.all([
        examWorkspaceFetch<{
          publishedRun?: { reference: string; title: string };
          papers?: typeof publishedPapers;
        }>('/api/exams/timetable/my-schedule'),
        examWorkspaceFetch<{ entries?: typeof academicEntries }>(
          '/api/student/academic/exam-timetable'
        ),
        examWorkspaceFetch<{ items?: typeof notices }>(
          '/api/notifications?category=ACADEMIC&unreadOnly=true'
        ),
      ]);

      if (mySchedule?.publishedRun) {
        setPublishedScheduleMeta({
          reference: mySchedule.publishedRun.reference,
          title: mySchedule.publishedRun.title,
        });
      }
      setPublishedPapers(Array.isArray(mySchedule?.papers) ? mySchedule!.papers! : []);
      setAcademicEntries(Array.isArray(academicTt?.entries) ? academicTt!.entries! : []);
      setNotices(Array.isArray(notifData?.items) ? notifData!.items! : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const allEntries = useMemo<TimetableEntry[]>(() => {
    const automatedEntries: TimetableEntry[] = publishedPapers.map((p) => {
      const parsedTime = new Date(`${p.examDate}T${p.startTime}:00`).getTime();
      return {
        id: `auto-${p.id}`,
        examDate: p.examDate,
        sortKey: Number.isNaN(parsedTime) ? 0 : parsedTime,
        timeLabel: `${p.startTime}–${p.endTime} · ${p.slotLabel}`,
        paperCode: p.unitCode,
        unitName: p.unitTitle,
        examTitle: publishedScheduleMeta
          ? `${publishedScheduleMeta.title} (${publishedScheduleMeta.reference})`
          : 'Published Official Examination Timetable',
        examBody: p.examBody,
        mode: p.deliveryMode === 'CBT_LAB' ? 'ONLINE' : 'HALL',
        venueLabel: `${p.campusName} · ${p.venueName}`,
        seatLabel: `Invigilator: ${p.invigilatorName}`,
        onlineRoute: p.deliveryMode === 'CBT_LAB' ? 'exams-online' : undefined,
        durationMinutes: p.durationMinutes,
      };
    });

    const sittingEntries: TimetableEntry[] = academicEntries.map((entry) => {
      const parsedTime = new Date(`${entry.scheduledDate}T${entry.startTime}:00`).getTime();
      const isOnline = entry.kind === 'SECURE_CBT_WINDOW';
      return {
        id: `tt-${entry.id}`,
        examDate: entry.scheduledDate,
        sortKey: Number.isNaN(parsedTime) ? 0 : parsedTime,
        timeLabel: `${entry.startTime} · ${entry.status}`,
        paperCode: entry.moduleCode,
        unitName: entry.title,
        examTitle: `${entry.reference} (${entry.campusName})`,
        examBody: entry.examBody.replace(/_/g, ' '),
        mode: isOnline ? 'ONLINE' : 'HALL',
        venueLabel: isOnline ? 'Online CBT Portal (/portal/student/exams/online)' : `${entry.campusName} · ${entry.room}`,
        seatLabel: entry.workstation ? `Workstation ${entry.workstation}` : undefined,
        onlineRoute: isOnline ? 'exams-online' : undefined,
        durationMinutes: entry.durationMinutes,
      };
    });

    return [...automatedEntries, ...sittingEntries].sort((a, b) => a.sortKey - b.sortKey);
  }, [academicEntries, publishedPapers, publishedScheduleMeta]);

  const scheduledExams = useMemo(
    () =>
      allEntries.filter((entry) => {
        if (bodyFilter === 'ALL') return true;
        if (bodyFilter === 'ONLINE') return entry.mode === 'ONLINE';
        return entry.examBody.toUpperCase().includes(bodyFilter);
      }),
    [allEntries, bodyFilter]
  );

  const calendarGroups = useMemo(() => {
    const groups = new Map<string, TimetableEntry[]>();
    for (const entry of scheduledExams) {
      const existing = groups.get(entry.examDate) ?? [];
      existing.push(entry);
      groups.set(entry.examDate, existing);
    }
    return Array.from(groups.entries());
  }, [scheduledExams]);

  const handleDownloadTimetable = () => {
    const lines = scheduledExams.map(
      (ex) =>
        `${ex.examDate}\t${ex.timeLabel}\t${ex.paperCode}\t${ex.unitName}\t${ex.examTitle}\t${ex.examBody}\t${ex.venueLabel}${
          ex.seatLabel ? `\t${ex.seatLabel}` : ''
        }`
    );
    downloadStudentDocument(
      `Exam_Timetable_${regNo.replace(/\//g, '_')}.txt`,
      `HI-TECH COLLEGE EXAMINATION TIMETABLE\nStudent: ${user?.fullName ?? 'Student'} (${regNo})\n\n` +
        (lines.length > 0 ? lines.join('\n') : 'No published examination sittings yet.')
    );
    onNotify('ok', 'Examination timetable downloaded.');
  };

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · Exam Timetable"
        title="Examination Timetable"
        description="Official CAT, KNEC, TVET CDACC, Online CBT Portal, and end-term examination sittings, venues, and access links."
      >
        <button
          type="button"
          onClick={() =>
            void loadSchedule().then(() => onNotify('ok', 'Examination schedule synchronized.'))
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => onNavigate('exams-online')}
          className="px-3.5 py-2 rounded-lg bg-[#1769AA] hover:bg-[#12568E] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Monitor size={14} /> Open Online Exam
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Printer size={14} /> Print Timetable
        </button>
        <button
          type="button"
          onClick={handleDownloadTimetable}
          className="px-3.5 py-2 rounded-lg bg-[#102D50] hover:bg-[#0b203a] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download size={14} /> Download Timetable
        </button>
      </PortalPageHeader>

      {notices.length > 0 && (
        <div className="bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/70 rounded-xl px-5 py-4 space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
            <AlertCircle size={15} />
            <span>Examination Schedule &amp; Venue Notices</span>
          </div>
          {notices.map((n) => (
            <div key={n.id} className="text-amber-900 dark:text-amber-100">
              <strong className="font-mono">{n.category}:</strong> {n.title} — {n.message}
            </div>
          ))}
        </div>
      )}

      <PortalCard
        title="Scheduled Examination Sittings"
        description="Switch between structured List View and chronological Calendar View. Access hall assignments or launch the Online CBT Portal."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Timetable view mode"
              className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-lg"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List size={13} aria-hidden="true" />
                <span>List View</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'calendar'}
                onClick={() => setViewMode('calendar')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'calendar'
                    ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarDays size={13} aria-hidden="true" />
                <span>Calendar View</span>
              </button>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-lg">
              {['ALL', 'ONLINE', 'HI-TECH', 'TVET CDACC', 'KNEC'].map((body) => (
                <button
                  key={body}
                  type="button"
                  onClick={() => setBodyFilter(body)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    bodyFilter === body
                      ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {body === 'ALL' ? 'All Sittings' : body === 'ONLINE' ? 'Online CBT' : body}
                </button>
              ))}
            </div>
          </div>
        }
      >
        {scheduledExams.length === 0 ? (
          <PortalEmptyState
            title="No scheduled examinations match this filter"
            description="Published invigilated hall sittings and Online CBT Portal sessions appear here once released by the Examinations Office."
            actionLabel="Show All Sittings"
            onAction={() => setBodyFilter('ALL')}
          />
        ) : viewMode === 'calendar' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {calendarGroups.map(([dateStr, items]) => {
              const header = formatCalendarHeader(dateStr);
              return (
                <div
                  key={dateStr}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/40 dark:bg-slate-900/60 flex flex-col"
                >
                  <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm font-bold text-[#102D50] dark:text-white block">
                        {header.monthDay}
                      </strong>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {header.weekday}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                      {header.isoDate}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200/75 dark:divide-slate-800 p-4 space-y-3 text-xs">
                    {items.map((ex) => (
                      <div key={ex.id} className="pt-3 first:pt-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-semibold text-[#102D50] dark:text-blue-400">
                            {ex.paperCode} · {ex.examBody}
                          </span>
                          <span className="tabular-nums text-slate-500 dark:text-slate-400">
                            {ex.durationMinutes} mins
                          </span>
                        </div>
                        <strong className="block font-semibold text-slate-900 dark:text-white">
                          {ex.unitName}
                        </strong>
                        <p className="text-slate-600 dark:text-slate-300">{ex.examTitle}</p>
                        <p className="font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-200">
                          {ex.timeLabel}
                        </p>
                        {ex.mode === 'ONLINE' && ex.onlineRoute ? (
                          <div className="pt-1 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[#1769AA] dark:text-blue-400 font-medium">
                              <Monitor size={13} aria-hidden="true" />
                              <span>Online CBT Portal</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigate(ex.onlineRoute!)}
                              className="px-2.5 py-1 rounded-lg bg-[#1769AA] hover:bg-[#12568E] text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                            >
                              <span>Open Online Exam</span>
                              <ExternalLink size={11} aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div className="pt-0.5 text-slate-600 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={13} className="text-[#1769AA] shrink-0" aria-hidden="true" />
                              <span>{ex.venueLabel}</span>
                            </span>
                            {ex.seatLabel && (
                              <span className="block font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                                {ex.seatLabel}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Date &amp; Time</th>
                  <th className="py-2.5 px-3 font-medium">Paper Code</th>
                  <th className="py-2.5 px-3 font-medium">Unit &amp; Examination</th>
                  <th className="py-2.5 px-3 font-medium">Exam Body</th>
                  <th className="py-2.5 px-3 font-medium">Venue / Online Link</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {scheduledExams.map((ex) => (
                  <tr
                    key={ex.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pr-3 font-mono tabular-nums whitespace-nowrap">
                      <strong className="font-semibold text-slate-900 dark:text-white block">
                        {ex.examDate}
                      </strong>
                      <span className="text-slate-500 dark:text-slate-400">{ex.timeLabel}</span>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-[#102D50] dark:text-blue-400 whitespace-nowrap">
                      {ex.paperCode}
                    </td>
                    <td className="py-3 px-3">
                      <strong className="font-semibold text-slate-900 dark:text-slate-100 block">
                        {ex.unitName}
                      </strong>
                      {ex.examTitle !== ex.unitName && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                          {ex.examTitle}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <span>{ex.examBody}</span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {ex.mode === 'ONLINE' ? 'Online CBT' : 'Exam Hall'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {ex.mode === 'ONLINE' && ex.onlineRoute ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-slate-800 dark:text-slate-200">
                            <Monitor size={13} className="text-[#1769AA] shrink-0" aria-hidden="true" />
                            <span>{ex.venueLabel}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onNavigate(ex.onlineRoute!)}
                            className="px-2.5 py-1 rounded-lg bg-[#1769AA] hover:bg-[#12568E] text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <span>Open Online Exam</span>
                            <ExternalLink size={11} aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 text-slate-800 dark:text-slate-200">
                            <MapPin size={13} className="text-[#1769AA] shrink-0" aria-hidden="true" />
                            <span>{ex.venueLabel}</span>
                          </span>
                          {ex.seatLabel && (
                            <span className="block font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                              {ex.seatLabel}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {ex.durationMinutes} mins
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PortalCard>

      <PortalCard
        title="Examination Hall Candidate Instructions"
        description="Mandatory rules enforced by Chief Invigilators & Academic Registry."
        action={
          <button
            type="button"
            onClick={() => onNavigate('exams-clearance')}
            className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <ShieldCheck size={14} /> Verify Permit
          </button>
        }
      >
        <ul className="space-y-3 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4 leading-relaxed">
          <li>
            Present both your HI-TECH Digital/Physical Student ID and verified Examination Card at the hall entrance.
          </li>
          <li>
            No mobile phones, smartwatches, or unauthorized electronic storage devices are allowed inside examination rooms.
          </li>
          <li>
            For Online CBT Portal &amp; Practical sessions, verify workstation login credentials 15 minutes prior to start time.
          </li>
          <li>
            Report timetable clashes or medical emergencies immediately via Appeals &amp; Remarking for Special Sitting consideration.
          </li>
        </ul>
      </PortalCard>

      <ExamVenueDirections
        venueName="Examination Centre & Practical Labs"
        sessionTimeLabel="Arrive 30 minutes before scheduled start time"
      />
    </div>
  );
}

export default ExamTimetablePage;
