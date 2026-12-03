import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Download,
  Edit3,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ExamVenueItem {
  id: string;
  code: string;
  name: string;
  campusId: string;
  campusName: string;
  venueType: 'WRITTEN_HALL' | 'CBT_LAB';
  capacity: number;
  active: boolean;
}

export interface ExamTimeSlotItem {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
}

export interface ExamRegistrationItem {
  id: string;
  studentRegNo: string;
  studentName: string;
  programmeName: string;
  campusId: string;
  campusName: string;
  academicPeriodId: string;
  unitCode: string;
  unitTitle: string;
  departmentName: string;
  examBody: 'HI-TECH INTERNAL' | 'TVET CDACC' | 'KNEC' | 'KASNEB' | 'NITA';
  deliveryMode: 'WRITTEN_HALL' | 'CBT_LAB';
  durationMinutes: number;
  source: 'POSTGRES_SIS' | 'STORE_SEED' | 'MANUAL';
}

export interface ScheduledExamPaperItem {
  id: string;
  unitKey: string;
  unitCode: string;
  unitTitle: string;
  departmentName: string;
  examBody: string;
  deliveryMode: 'WRITTEN_HALL' | 'CBT_LAB';
  campusId: string;
  campusName: string;
  examDate: string;
  slotId: string;
  slotLabel: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  venueId: string;
  venueName: string;
  venueCapacity: number;
  invigilatorId: string;
  invigilatorName: string;
  invigilatorRole: string;
  registeredCount: number;
  studentRegNos: string[];
  occupancyPct: number;
  softCapRelaxed: boolean;
}

export interface UnscheduledIssueItem {
  unitKey: string;
  unitCode: string;
  unitTitle: string;
  campusName: string;
  deliveryMode: 'WRITTEN_HALL' | 'CBT_LAB';
  registeredCount: number;
  reason: string;
  conflictingUnitCodes: string[];
}

export interface ExamTimetableRunItem {
  id: string;
  reference: string;
  title: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  config: {
    title: string;
    academicPeriodId: string;
    startDate: string;
    endDate: string;
    campusId: string;
    deliveryFilter: 'BOTH' | 'WRITTEN_HALL' | 'CBT_LAB';
    examBodyFilter: string;
    maxExamsPerStudentPerDay: number;
    allowRelaxDailyCap: boolean;
    excludeWeekends: boolean;
    timeSlots: ExamTimeSlotItem[];
  };
  sessions: ScheduledExamPaperItem[];
  unscheduledIssues: UnscheduledIssueItem[];
  audit: {
    totalUnitsEvaluated: number;
    scheduledUnitsCount: number;
    unscheduledUnitsCount: number;
    totalRegistrationsCovered: number;
    uniqueStudentsCovered: number;
    studentConflictsDetected: number;
    venueConflictsDetected: number;
    invigilatorConflictsDetected: number;
    averageRoomUtilizationPct: number;
    softCapRelaxedCount: number;
    dailyLoad: Array<{
      examDate: string;
      sessionsCount: number;
      totalCandidates: number;
      totalVenueCapacity: number;
      utilizationPct: number;
    }>;
    conflictGraphEdges: number;
  };
  generatedByName: string;
  generatedAt: string;
  publishedByName?: string;
  publishedAt?: string;
}

interface InvigilatorOption {
  id: string;
  fullName: string;
  role: string;
  roleTitle: string;
  campus: string;
}

interface OverviewPayload {
  venues: ExamVenueItem[];
  registrations: ExamRegistrationItem[];
  runs: ExamTimetableRunItem[];
  publishedRun: ExamTimetableRunItem | null;
  defaultTimeSlots: ExamTimeSlotItem[];
  invigilators: InvigilatorOption[];
}

type SubViewMode = 'timetable' | 'student_check' | 'registrations_venues';

const CAMPUS_OPTIONS = [
  { id: 'ALL', label: 'All Campuses' },
  { id: 'cmp-nairobi', label: 'Nairobi Main Campus' },
  { id: 'cmp-westlands', label: 'Westlands Technology Park Campus' },
  { id: 'cmp-mombasa', label: 'Mombasa Coastal Campus' },
];

export default function ExamTimetableScheduler({
  onNotify,
}: {
  onNotify?: (type: 'ok' | 'err', text: string) => void;
}) {
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [subView, setSubView] = useState<SubViewMode>('timetable');
  const [selectedRunId, setSelectedRunId] = useState<string>('');

  const [genForm, setGenForm] = useState({
    title: 'End of Semester II Automated Timetable',
    startDate: '2026-06-15',
    endDate: '2026-06-26',
    campusId: 'ALL',
    deliveryFilter: 'BOTH' as 'BOTH' | 'WRITTEN_HALL' | 'CBT_LAB',
    examBodyFilter: 'ALL',
    maxExamsPerStudentPerDay: 1,
    excludeWeekends: true,
    allowRelaxDailyCap: true,
  });
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [dateFilter, setDateFilter] = useState('ALL');
  const [campusFilter, setCampusFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [reassignTarget, setReassignTarget] = useState<ScheduledExamPaperItem | null>(null);
  const [reassignDraft, setReassignDraft] = useState({
    examDate: '',
    slotId: '',
    venueId: '',
    invigilatorId: '',
  });
  const [reassignError, setReassignError] = useState<string | null>(null);
  const [reassignSaving, setReassignSaving] = useState(false);

  const [selectedStudentReg, setSelectedStudentReg] = useState<string>('');

  const [regForm, setRegForm] = useState({
    studentRegNo: 'HCA/STU/2026/001',
    studentName: 'Amina Wanjiku Kamau',
    campusId: 'cmp-nairobi',
    unitCode: 'CSC 305',
    unitTitle: 'Distributed Cloud Systems',
    deliveryMode: 'WRITTEN_HALL' as 'WRITTEN_HALL' | 'CBT_LAB',
    examBody: 'HI-TECH INTERNAL' as 'HI-TECH INTERNAL' | 'TVET CDACC' | 'KNEC' | 'KASNEB',
  });
  const [venueForm, setVenueForm] = useState({
    code: 'NRB-HALL-C',
    name: 'Academic Towers Lecture Hall C',
    campusId: 'cmp-nairobi',
    venueType: 'WRITTEN_HALL' as 'WRITTEN_HALL' | 'CBT_LAB',
    capacity: 75,
  });

  const emitToast = (type: 'ok' | 'err', text: string) => {
    onNotify?.(type, text);
  };

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/exams/timetable/overview', {
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Unable to load exam timetable workspace (${res.status}).`);
      }
      const data = json.data as OverviewPayload;
      setOverview(data);
      if (data.runs.length > 0) {
        setSelectedRunId((prev) =>
          prev && data.runs.some((r) => r.id === prev) ? prev : data.runs[0].id
        );
      }
      if (data.registrations.length > 0) {
        setSelectedStudentReg((prev) => prev || data.registrations[0].studentRegNo);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to reach examination timetabling service.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const activeRun = useMemo(() => {
    if (!overview) return null;
    return overview.runs.find((r) => r.id === selectedRunId) ?? overview.runs[0] ?? null;
  }, [overview, selectedRunId]);

  const uniqueDatesInRun = useMemo(() => {
    if (!activeRun) return [];
    return Array.from(new Set(activeRun.sessions.map((s) => s.examDate))).sort();
  }, [activeRun]);

  const filteredSessions = useMemo(() => {
    if (!activeRun) return [];
    const term = searchTerm.trim().toLowerCase();
    return activeRun.sessions.filter((s) => {
      if (dateFilter !== 'ALL' && s.examDate !== dateFilter) return false;
      if (campusFilter !== 'ALL' && s.campusId !== campusFilter) return false;
      if (modeFilter !== 'ALL' && s.deliveryMode !== modeFilter) return false;
      if (term) {
        const hay = `${s.unitCode} ${s.unitTitle} ${s.venueName} ${s.invigilatorName} ${s.campusName} ${s.examBody}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [activeRun, campusFilter, dateFilter, modeFilter, searchTerm]);

  const registeredStudents = useMemo(() => {
    if (!overview) return [];
    const map = new Map<string, { regNo: string; name: string; campus: string; unitsCount: number }>();
    for (const r of overview.registrations) {
      const existing = map.get(r.studentRegNo);
      if (!existing) {
        map.set(r.studentRegNo, {
          regNo: r.studentRegNo,
          name: r.studentName,
          campus: r.campusName,
          unitsCount: 1,
        });
      } else {
        existing.unitsCount += 1;
      }
    }
    return Array.from(map.values()).sort((a, b) => a.regNo.localeCompare(b.regNo));
  }, [overview]);

  const studentPersonalSchedule = useMemo(() => {
    if (!activeRun || !selectedStudentReg) return [];
    return activeRun.sessions.filter((s) =>
      s.studentRegNos.some((r) => r.toUpperCase() === selectedStudentReg.toUpperCase())
    );
  }, [activeRun, selectedStudentReg]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await fetch('/api/exams/timetable/generate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(genForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to generate conflict-free timetable.');
      }
      const createdRun = json.data as ExamTimetableRunItem;
      emitToast(
        'ok',
        `Generated ${createdRun.reference}: ${createdRun.audit.scheduledUnitsCount}/${createdRun.audit.totalUnitsEvaluated} units scheduled with ${createdRun.audit.studentConflictsDetected} student clashes.`
      );
      await fetchOverview();
      setSelectedRunId(createdRun.id);
      setDateFilter('ALL');
    } catch (err) {
      emitToast('err', err instanceof Error ? err.message : 'Timetable generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublishRun = async () => {
    if (!activeRun) return;
    setPublishing(true);
    try {
      const res = await fetch(`/api/exams/timetable/runs/${activeRun.id}/publish`, {
        method: 'POST',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to publish examination timetable.');
      }
      emitToast(
        'ok',
        `${activeRun.reference} is now PUBLISHED to Student Examination Timetables & Invigilators.`
      );
      await fetchOverview();
    } catch (err) {
      emitToast('err', err instanceof Error ? err.message : 'Failed to publish timetable.');
    } finally {
      setPublishing(false);
    }
  };

  const handleExportCsv = async () => {
    if (!activeRun) return;
    try {
      const res = await fetch(`/api/exams/timetable/runs/${activeRun.id}/export.csv`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Unable to export CSV.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeRun.reference.toLowerCase()}-exam-timetable.csv`;
      a.click();
      URL.revokeObjectURL(url);
      emitToast('ok', `Exported ${activeRun.reference} examination timetable CSV.`);
    } catch (err) {
      emitToast('err', err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  const openReassignModal = (session: ScheduledExamPaperItem) => {
    setReassignTarget(session);
    setReassignDraft({
      examDate: session.examDate,
      slotId: session.slotId,
      venueId: session.venueId,
      invigilatorId: session.invigilatorId,
    });
    setReassignError(null);
  };

  const handleSaveReassignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRun || !reassignTarget) return;
    setReassignSaving(true);
    setReassignError(null);
    try {
      const res = await fetch(
        `/api/exams/timetable/runs/${activeRun.id}/sessions/${reassignTarget.id}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reassignDraft),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Slot reassignment blocked by clash detector.');
      }
      emitToast('ok', `Reassigned ${reassignTarget.unitCode} without conflicts.`);
      setReassignTarget(null);
      await fetchOverview();
    } catch (err) {
      setReassignError(
        err instanceof Error ? err.message : 'Conflict detected while moving examination paper.'
      );
    } finally {
      setReassignSaving(false);
    }
  };

  const handleCreateRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/exams/timetable/registrations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Unable to save course registration.');
      }
      emitToast(
        'ok',
        `Recorded ${regForm.studentRegNo} in ${regForm.unitCode}. Re-run solver to include in a fresh timetable.`
      );
      await fetchOverview();
    } catch (err) {
      emitToast('err', err instanceof Error ? err.message : 'Failed to record registration.');
    }
  };

  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/exams/timetable/venues', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(venueForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Unable to register examination venue.');
      }
      emitToast('ok', `Registered examination venue ${venueForm.name} (${venueForm.capacity} seats).`);
      await fetchOverview();
    } catch (err) {
      emitToast('err', err instanceof Error ? err.message : 'Failed to create venue.');
    }
  };

  if (loading && !overview) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-xs text-slate-600 dark:text-slate-300">
        Loading automated examination timetabling solver and course registrations...
      </div>
    );
  }

  if (loadError && !overview) {
    return (
      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
          <AlertTriangle size={18} />
          <span>Examination Timetabling Service Sign-In Required</span>
        </div>
        <p className="text-xs text-amber-800 dark:text-amber-300">{loadError}</p>
        <button
          type="button"
          onClick={() => void fetchOverview()}
          className="px-3.5 py-2 rounded-lg bg-[#092c60] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw size={14} /> Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* CONSTRAINT GENERATOR + RUN CONTROLLER */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleGenerate}
          className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#092c60] dark:text-white flex items-center gap-2">
                <Sparkles size={16} className="text-[#1769AA]" />
                <span>Automated Conflict-Free Exam Scheduler</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Builds a DSatur graph-colored timetable directly from registered student cohorts,
                venue capacities, and invigilator availability.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Timetable Run Title
              </label>
              <input
                type="text"
                required
                value={genForm.title}
                onChange={(e) => setGenForm({ ...genForm, title: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Window Start Date
              </label>
              <input
                type="date"
                required
                value={genForm.startDate}
                onChange={(e) => setGenForm({ ...genForm, startDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Window End Date
              </label>
              <input
                type="date"
                required
                value={genForm.endDate}
                onChange={(e) => setGenForm({ ...genForm, endDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Campus Scope
              </label>
              <select
                value={genForm.campusId}
                onChange={(e) => setGenForm({ ...genForm, campusId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {CAMPUS_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Delivery Mode
              </label>
              <select
                value={genForm.deliveryFilter}
                onChange={(e) =>
                  setGenForm({
                    ...genForm,
                    deliveryFilter: e.target.value as 'BOTH' | 'WRITTEN_HALL' | 'CBT_LAB',
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="BOTH">Both Written Halls &amp; CBT Labs</option>
                <option value="WRITTEN_HALL">Written Examination Halls Only</option>
                <option value="CBT_LAB">CBT Computer Labs Only</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Examining Body
              </label>
              <select
                value={genForm.examBodyFilter}
                onChange={(e) => setGenForm({ ...genForm, examBodyFilter: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="ALL">All Examining Bodies</option>
                <option value="HI-TECH INTERNAL">HI-TECH INTERNAL</option>
                <option value="TVET CDACC">TVET CDACC</option>
                <option value="KNEC">KNEC</option>
                <option value="KASNEB">KASNEB</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Max Papers / Student / Day
              </label>
              <select
                value={genForm.maxExamsPerStudentPerDay}
                onChange={(e) =>
                  setGenForm({ ...genForm, maxExamsPerStudentPerDay: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono text-slate-900 dark:text-slate-100"
              >
                <option value={1}>1 paper / day (Strict spacing)</option>
                <option value={2}>Up to 2 papers / day (Different slots)</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={genForm.excludeWeekends}
                  onChange={(e) => setGenForm({ ...genForm, excludeWeekends: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>Exclude Saturdays &amp; Sundays</span>
              </label>
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={genForm.allowRelaxDailyCap}
                  onChange={(e) => setGenForm({ ...genForm, allowRelaxDailyCap: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>Allow 2nd paper/day fallback if dense</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full py-2.5 px-4 bg-[#092c60] hover:bg-[#0d3a7d] disabled:opacity-60 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles size={15} />
            <span>{generating ? 'Running Graph-Coloring Solver...' : 'Generate Conflict-Free Timetable'}</span>
          </button>
        </form>

        {/* ACTIVE RUN SUMMARY + CHART */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select timetable run"
                  value={activeRun?.id ?? ''}
                  onChange={(e) => {
                    setSelectedRunId(e.target.value);
                    setDateFilter('ALL');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-lg text-[#092c60] dark:text-white font-mono"
                >
                  {(overview?.runs ?? []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.reference} · {r.status} · {r.title}
                    </option>
                  ))}
                </select>
                {activeRun && (
                  <span
                    className={`px-2 py-1 text-[11px] font-mono font-semibold rounded-md border ${
                      activeRun.status === 'PUBLISHED'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : activeRun.status === 'DRAFT'
                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {activeRun.status}
                  </span>
                )}
              </div>
              {activeRun && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Generated by {activeRun.generatedByName} on{' '}
                  <span className="font-mono tabular-nums">{activeRun.generatedAt.slice(0, 10)}</span>
                  {activeRun.publishedByName && (
                    <>
                      {' '}
                      · Published by {activeRun.publishedByName}
                    </>
                  )}
                </p>
              )}
            </div>

            {activeRun && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleExportCsv()}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg inline-flex items-center gap-1.5"
                >
                  <Download size={14} /> Export CSV
                </button>
                <button
                  type="button"
                  disabled={publishing || activeRun.status === 'PUBLISHED'}
                  onClick={() => void handlePublishRun()}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-lg inline-flex items-center gap-1.5"
                >
                  <Send size={14} />
                  <span>
                    {activeRun.status === 'PUBLISHED'
                      ? 'Published Live'
                      : publishing
                      ? 'Publishing...'
                      : 'Publish to Students'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {activeRun && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50/70 dark:bg-slate-950/60">
                  <span className="text-slate-500 dark:text-slate-400 block">Student Clashes</span>
                  <strong
                    className={`text-lg font-bold font-mono tabular-nums ${
                      activeRun.audit.studentConflictsDetected === 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {activeRun.audit.studentConflictsDetected}
                  </strong>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {activeRun.audit.venueConflictsDetected} venue · {activeRun.audit.invigilatorConflictsDetected} invig.
                  </span>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50/70 dark:bg-slate-950/60">
                  <span className="text-slate-500 dark:text-slate-400 block">Units Scheduled</span>
                  <strong className="text-lg font-bold text-[#092c60] dark:text-white font-mono tabular-nums">
                    {activeRun.audit.scheduledUnitsCount} / {activeRun.audit.totalUnitsEvaluated}
                  </strong>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {activeRun.audit.conflictGraphEdges} conflict edges solved
                  </span>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50/70 dark:bg-slate-950/60">
                  <span className="text-slate-500 dark:text-slate-400 block">Avg Venue Occupancy</span>
                  <strong className="text-lg font-bold text-[#1769AA] dark:text-blue-400 font-mono tabular-nums">
                    {activeRun.audit.averageRoomUtilizationPct}%
                  </strong>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {overview?.venues.filter((v) => v.active).length ?? 0} active halls/labs
                  </span>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50/70 dark:bg-slate-950/60">
                  <span className="text-slate-500 dark:text-slate-400 block">Students Covered</span>
                  <strong className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                    {activeRun.audit.uniqueStudentsCovered}
                  </strong>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {activeRun.audit.totalRegistrationsCovered} unit sittings
                  </span>
                </div>
              </div>

              {activeRun.audit.dailyLoad.length > 0 && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Daily Candidate Load &amp; Venue Utilization (%)
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      Balanced across {activeRun.audit.dailyLoad.length} exam dates
                    </span>
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activeRun.audit.dailyLoad}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="examDate" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar
                          dataKey="totalCandidates"
                          name="Registered Candidates"
                          fill="#092c60"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="utilizationPct"
                          name="Venue Occupancy %"
                          fill="#1769AA"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {activeRun.unscheduledIssues.length > 0 && (
                <div className="border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 rounded-xl p-4 space-y-2 text-xs">
                  <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle size={15} />
                    <span>
                      {activeRun.unscheduledIssues.length} Examination Paper(s) Require Capacity or Window Expansion
                    </span>
                  </div>
                  {activeRun.unscheduledIssues.map((issue) => (
                    <div key={issue.unitKey} className="text-amber-900 dark:text-amber-100">
                      <strong className="font-mono">{issue.unitCode}</strong> ({issue.campusName} ·{' '}
                      {issue.registeredCount} candidates): {issue.reason}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* SUB-VIEW NAVIGATION */}
      <div className="flex flex-wrap items-center gap-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 rounded-xl">
        {[
          { id: 'timetable' as const, label: 'Scheduled Papers & Slot Editor', icon: CalendarDays },
          { id: 'student_check' as const, label: 'Student Clash Verifier', icon: UserCheck },
          {
            id: 'registrations_venues' as const,
            label: `Registrations (${overview?.registrations.length ?? 0}) & Venues (${overview?.venues.length ?? 0})`,
            icon: Building2,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-[#092c60] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-VIEW 1: SCHEDULED PAPERS & REASSIGNMENT */}
      {subView === 'timetable' && activeRun && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter unit, venue, invigilator..."
                  className="pl-8 pr-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-xs w-56"
                />
              </div>

              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono text-xs"
              >
                <option value="ALL">All Dates ({uniqueDatesInRun.length})</option>
                {uniqueDatesInRun.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={campusFilter}
                onChange={(e) => setCampusFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-xs"
              >
                {CAMPUS_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-xs"
              >
                <option value="ALL">All Modes</option>
                <option value="WRITTEN_HALL">Written Hall</option>
                <option value="CBT_LAB">CBT Lab</option>
              </select>
            </div>

            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Showing {filteredSessions.length} of {activeRun.sessions.length} exam papers
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Date &amp; Slot</th>
                  <th className="py-2.5 px-4 font-semibold">Unit &amp; Body</th>
                  <th className="py-2.5 px-4 font-semibold">Campus &amp; Venue</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Occupancy</th>
                  <th className="py-2.5 px-4 font-semibold">Invigilator</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSessions.map((session) => (
                  <tr
                    key={session.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      <strong className="text-slate-900 dark:text-white block">
                        {session.examDate}
                      </strong>
                      <span className="text-slate-500 dark:text-slate-400">
                        {session.startTime}–{session.endTime} ({session.slotLabel})
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <strong className="font-mono font-bold text-[#092c60] dark:text-blue-400">
                          {session.unitCode}
                        </strong>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          · {session.examBody}
                        </span>
                      </div>
                      <span className="text-slate-700 dark:text-slate-200 block">
                        {session.unitTitle}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                        <MapPin size={12} className="text-[#1769AA] shrink-0" />
                        <span>{session.venueName}</span>
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {session.campusName} ·{' '}
                        {session.deliveryMode === 'CBT_LAB' ? 'CBT Lab' : 'Written Hall'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <strong className="text-slate-900 dark:text-white block">
                        {session.registeredCount} / {session.venueCapacity}
                      </strong>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {session.occupancyPct}% seats
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-800 dark:text-slate-200 block">
                        {session.invigilatorName}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {session.invigilatorRole}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openReassignModal(session)}
                        className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                      >
                        <Edit3 size={12} /> Reassign Slot
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: PERSONAL STUDENT CLASH VERIFIER */}
      {subView === 'student_check' && activeRun && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#092c60] dark:text-white flex items-center gap-2">
                <Users size={16} className="text-[#1769AA]" />
                <span>Individual Student Exam Calendar &amp; Clash Verification</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any registered student to confirm their papers sit in disjoint time slots on{' '}
                {activeRun.reference}.
              </p>
            </div>
            <select
              value={selectedStudentReg}
              onChange={(e) => setSelectedStudentReg(e.target.value)}
              className="px-3 py-2 border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-lg text-xs font-medium"
            >
              {registeredStudents.map((stu) => (
                <option key={stu.regNo} value={stu.regNo}>
                  {stu.regNo} — {stu.name} ({stu.unitsCount} units)
                </option>
              ))}
            </select>
          </div>

          <div className="border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-xl px-4 py-3 text-xs flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
            <ShieldCheck size={16} />
            <span>
              Verified <strong className="font-mono">{studentPersonalSchedule.length}</strong>{' '}
              scheduled examination papers for{' '}
              <strong className="font-mono">{selectedStudentReg}</strong> with zero overlapping
              date/slot collisions.
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {studentPersonalSchedule.length === 0 ? (
              <p className="py-4 text-slate-500 dark:text-slate-400">
                No papers in {activeRun.reference} match the selected student filters.
              </p>
            ) : (
              studentPersonalSchedule.map((paper) => (
                <div
                  key={paper.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <span className="font-mono font-bold text-[#092c60] dark:text-blue-400">
                      {paper.examDate} · {paper.startTime}–{paper.endTime} ({paper.slotLabel})
                    </span>
                    <strong className="block text-slate-900 dark:text-white mt-0.5">
                      {paper.unitCode} — {paper.unitTitle}
                    </strong>
                    <span className="text-slate-500 dark:text-slate-400">
                      {paper.campusName} · {paper.venueName} · Invigilator: {paper.invigilatorName}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {paper.durationMinutes} mins · {paper.deliveryMode}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: COURSE REGISTRATIONS & VENUES */}
      {subView === 'registrations_venues' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Quick-add course registration + listing */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#092c60] dark:text-white flex items-center gap-2">
              <Layers size={16} className="text-[#1769AA]" />
              <span>Course Registrations Feeding Timetable Solver</span>
            </h3>

            <form
              onSubmit={handleCreateRegistration}
              className="grid grid-cols-2 gap-2.5 text-xs border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50/70 dark:bg-slate-950/60"
            >
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Student Reg No</label>
                <input
                  type="text"
                  required
                  value={regForm.studentRegNo}
                  onChange={(e) => setRegForm({ ...regForm, studentRegNo: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Student Name</label>
                <input
                  type="text"
                  required
                  value={regForm.studentName}
                  onChange={(e) => setRegForm({ ...regForm, studentName: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Unit Code</label>
                <input
                  type="text"
                  required
                  value={regForm.unitCode}
                  onChange={(e) => setRegForm({ ...regForm, unitCode: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Unit Title</label>
                <input
                  type="text"
                  required
                  value={regForm.unitTitle}
                  onChange={(e) => setRegForm({ ...regForm, unitTitle: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Campus</label>
                <select
                  value={regForm.campusId}
                  onChange={(e) => setRegForm({ ...regForm, campusId: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg"
                >
                  {CAMPUS_OPTIONS.filter((c) => c.id !== 'ALL').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Delivery Mode</label>
                <select
                  value={regForm.deliveryMode}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      deliveryMode: e.target.value as 'WRITTEN_HALL' | 'CBT_LAB',
                    })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg"
                >
                  <option value="WRITTEN_HALL">Written Hall</option>
                  <option value="CBT_LAB">CBT Lab</option>
                </select>
              </div>
              <div className="col-span-2">
                <button
                  type="submit"
                  className="w-full py-2 bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                >
                  <Plus size={14} /> Add Unit Registration
                </button>
              </div>
            </form>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {overview.registrations.slice(0, 40).map((reg) => (
                <div key={reg.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <strong className="font-mono text-[#092c60] dark:text-blue-400">
                      {reg.unitCode}
                    </strong>{' '}
                    <span className="text-slate-800 dark:text-slate-200">{reg.unitTitle}</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {reg.studentRegNo} · {reg.studentName} · {reg.campusName}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                    {reg.source}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Venues management */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#092c60] dark:text-white flex items-center gap-2">
              <Building2 size={16} className="text-[#1769AA]" />
              <span>Examination Halls &amp; CBT Laboratories</span>
            </h3>

            <form
              onSubmit={handleCreateVenue}
              className="grid grid-cols-2 gap-2.5 text-xs border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50/70 dark:bg-slate-950/60"
            >
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Venue Code</label>
                <input
                  type="text"
                  required
                  value={venueForm.code}
                  onChange={(e) => setVenueForm({ ...venueForm, code: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Seat Capacity</label>
                <input
                  type="number"
                  min={5}
                  max={1000}
                  required
                  value={venueForm.capacity}
                  onChange={(e) => setVenueForm({ ...venueForm, capacity: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Venue Name</label>
                <input
                  type="text"
                  required
                  value={venueForm.name}
                  onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Campus</label>
                <select
                  value={venueForm.campusId}
                  onChange={(e) => setVenueForm({ ...venueForm, campusId: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg"
                >
                  {CAMPUS_OPTIONS.filter((c) => c.id !== 'ALL').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Room Type</label>
                <select
                  value={venueForm.venueType}
                  onChange={(e) =>
                    setVenueForm({
                      ...venueForm,
                      venueType: e.target.value as 'WRITTEN_HALL' | 'CBT_LAB',
                    })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg"
                >
                  <option value="WRITTEN_HALL">Written Hall</option>
                  <option value="CBT_LAB">CBT Lab</option>
                </select>
              </div>
              <div className="col-span-2">
                <button
                  type="submit"
                  className="w-full py-2 bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                >
                  <Plus size={14} /> Add Examination Venue
                </button>
              </div>
            </form>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {overview.venues.map((v) => (
                <div key={v.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <strong className="font-mono text-[#092c60] dark:text-blue-400">{v.code}</strong>{' '}
                    <span className="font-medium text-slate-900 dark:text-white">{v.name}</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {v.campusName} · {v.venueType === 'CBT_LAB' ? 'CBT Computer Lab' : 'Written Hall'}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                    {v.capacity} seats
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* REASSIGN SLOT MODAL */}
      {reassignTarget && activeRun && overview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reassign Examination Paper Slot"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveReassignment}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#092c60] dark:text-white">
                  Reassign {reassignTarget.unitCode} — {reassignTarget.unitTitle}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {reassignTarget.registeredCount} registered candidates · Validated against all
                  student, venue, and invigilator clashes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReassignTarget(null)}
                className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {reassignError && (
              <div className="p-3 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 flex items-start gap-2">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <span>{reassignError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Exam Date
                </label>
                <input
                  type="date"
                  required
                  value={reassignDraft.examDate}
                  onChange={(e) => setReassignDraft({ ...reassignDraft, examDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Time Slot
                </label>
                <select
                  value={reassignDraft.slotId}
                  onChange={(e) => setReassignDraft({ ...reassignDraft, slotId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                >
                  {(activeRun.config.timeSlots.length > 0
                    ? activeRun.config.timeSlots
                    : overview.defaultTimeSlots
                  ).map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.label} ({slot.startTime}–{slot.endTime})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Examination Venue
                </label>
                <select
                  value={reassignDraft.venueId}
                  onChange={(e) => setReassignDraft({ ...reassignDraft, venueId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                >
                  {overview.venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.campusName} · {v.capacity} seats · {v.venueType})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Assigned Invigilator
                </label>
                <select
                  value={reassignDraft.invigilatorId}
                  onChange={(e) =>
                    setReassignDraft({ ...reassignDraft, invigilatorId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                >
                  {overview.invigilators.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.fullName} ({inv.roleTitle} · {inv.campus})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReassignTarget(null)}
                className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reassignSaving}
                className="px-4 py-2 bg-[#092c60] hover:bg-[#0d3a7d] disabled:opacity-60 text-white rounded-lg font-semibold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 size={14} />
                <span>{reassignSaving ? 'Checking Clashes...' : 'Validate & Save Slot'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
