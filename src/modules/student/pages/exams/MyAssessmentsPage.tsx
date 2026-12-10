import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, Search, X } from 'lucide-react';
import { PortalPageHeader } from '../../../../components/ui/PortalUI';
import {
  STUDENT_ASSESSMENT_TYPES,
  StudentAssessmentStatus,
} from '../../../../types/studentPortal';
import {
  ExamWorkspaceProps,
  examWorkspaceFetch,
  formatCountdownLabel,
  getStatusTextClasses,
} from './examWorkspaceUtils';

interface LiveAssessmentRow {
  id: string;
  code: string;
  title: string;
  unitCode: string;
  unitTitle: string;
  assessmentType: string;
  totalMarks: number;
  weightPercent: number;
  startDate: string;
  deadline: string;
  deadlineIso: string | null;
  status: StudentAssessmentStatus;
  kind: 'CBT_EXAM' | 'MODULE_ASSESSMENT';
  assessmentMode: string;
  durationMinutes: number | null;
  examEligible: boolean;
}

const STATUS_FILTERS: ('All assessments' | StudentAssessmentStatus)[] = [
  'All assessments',
  'Pending',
  'In progress',
  'Submitted',
  'Marked',
  'Overdue',
  'Upcoming',
];

function mapAssessmentStatus(raw: string): StudentAssessmentStatus {
  const norm = String(raw || '').toUpperCase();
  if (norm === 'RELEASED' || norm === 'COMPLETED' || norm === 'MARKED') return 'Marked';
  if (norm === 'SUBMITTED') return 'Submitted';
  if (norm === 'IN_PROGRESS') return 'In progress';
  if (norm === 'OVERDUE') return 'Overdue';
  if (norm === 'UPCOMING' || norm === 'SCHEDULED') return 'Upcoming';
  return 'Pending';
}

export function MyAssessmentsPage({
  onNavigate,
  onNotify,
}: ExamWorkspaceProps) {
  const [items, setItems] = useState<LiveAssessmentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All assessments' | StudentAssessmentStatus>(
    'All assessments'
  );
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeItem, setActiveItem] = useState<LiveAssessmentRow | null>(null);

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await examWorkspaceFetch<{
        assessments?: Array<{
          id: string;
          code: string;
          title: string;
          unitCode: string;
          subject: string;
          kind: 'CBT_EXAM' | 'MODULE_ASSESSMENT';
          assessmentMode: string;
          durationMinutes: number | null;
          totalMarks: number | null;
          startsAt: string | null;
          endsAt: string | null;
          status: string;
          examEligible: boolean;
        }>;
      }>('/api/student/academic/assessments');

      const mapped: LiveAssessmentRow[] = (data?.assessments ?? []).map((a) => ({
        id: a.id,
        code: a.code,
        title: a.title,
        unitCode: a.unitCode,
        unitTitle: a.subject,
        assessmentType:
          a.kind === 'CBT_EXAM' ? 'Online CBT' : a.assessmentMode || 'Competency assessment',
        totalMarks: a.totalMarks ?? 100,
        weightPercent: a.kind === 'CBT_EXAM' ? 30 : 70,
        startDate: a.startsAt ? new Date(a.startsAt).toLocaleDateString() : 'Open',
        deadline: a.endsAt ? new Date(a.endsAt).toLocaleDateString() : 'Scheduled',
        deadlineIso: a.endsAt,
        status: mapAssessmentStatus(a.status),
        kind: a.kind,
        assessmentMode: a.assessmentMode,
        durationMinutes: a.durationMinutes,
        examEligible: a.examEligible,
      }));
      setItems(mapped);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssessments();
  }, [loadAssessments]);

  const units = Array.from(new Set(items.map((a) => a.unitCode)));

  const filtered = items.filter((item) => {
    if (statusFilter !== 'All assessments' && item.status !== statusFilter) return false;
    if (typeFilter !== 'ALL' && item.assessmentType.toLowerCase() !== typeFilter.toLowerCase()) {
      return false;
    }
    if (unitFilter !== 'ALL' && item.unitCode !== unitFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.unitCode.toLowerCase().includes(q) ||
        item.unitTitle.toLowerCase().includes(q) ||
        item.assessmentType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PortalPageHeader
        breadcrumbSection="Exams & Assessments · My Assessments"
        title="My Assessments"
        description="Live catalog of published CBT exams, module assessments, coursework tasks, and competency evaluations."
      >
        <button
          type="button"
          onClick={() => void loadAssessments().then(() => onNotify('ok', 'Assessments synchronized.'))}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
        </button>
        <button
          type="button"
          onClick={() => onNavigate('examinations')}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
        >
          Overview
        </button>
        <button
          type="button"
          onClick={() => onNavigate('exams-online')}
          className="px-3.5 py-2 rounded-lg bg-[#1769AA] hover:bg-[#12568E] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          Launch Online Exams
        </button>
      </PortalPageHeader>

      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200/80 dark:border-slate-800 space-y-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-lg">
            {STATUS_FILTERS.map((st) => {
              const count =
                st === 'All assessments'
                  ? items.length
                  : items.filter((a) => a.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st} <span className="font-mono tabular-nums opacity-75">({count})</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div className="md:col-span-2 flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus-within:border-[#1769AA]">
              <Search size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search assessment title, unit code, or type..."
                aria-label="Search assessments"
                className="w-full bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by assessment type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="ALL">All Assessment Types</option>
              {STUDENT_ASSESSMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by unit code"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="ALL">All Enrolled Units</option>
              {units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Showing <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{filtered.length}</strong> of{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{items.length}</strong> assessments
            </span>
            {(statusFilter !== 'All assessments' ||
              typeFilter !== 'ALL' ||
              unitFilter !== 'ALL' ||
              searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('All assessments');
                  setTypeFilter('ALL');
                  setUnitFilter('ALL');
                  setSearchQuery('');
                }}
                className="font-semibold text-[#1769AA] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Mobile Stacked Assessment Rows */}
        <div className="md:hidden divide-y divide-slate-200/75 dark:divide-slate-800 px-5 text-xs">
          {filtered.length === 0 ? (
            <div className="py-6 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <p>
                {loading
                  ? 'Loading assessments from academic registry...'
                  : 'No published assessments found for your current filters.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('exams-online')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold"
              >
                Open
              </button>
            </div>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className="py-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-[#102D50] dark:text-blue-400 block">
                      {item.unitCode} · {item.assessmentType}
                    </span>
                    <strong className="font-semibold text-slate-900 dark:text-slate-100 block">
                      {item.title}
                    </strong>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      {item.unitTitle}
                    </span>
                  </div>
                  <span className={`font-semibold shrink-0 ${getStatusTextClasses(item.status)}`}>
                    {item.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                    <div>
                      Total Marks: <strong className="text-slate-900 dark:text-slate-100">{item.totalMarks}</strong>
                    </div>
                    <div>
                      Deadline: <strong className="text-slate-900 dark:text-slate-100">{item.deadline}</strong> ·{' '}
                      {formatCountdownLabel(item.deadlineIso)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveItem(item)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold"
                  >
                    Open
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Filterable Assessment Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">Assessment Name</th>
                <th className="py-3 px-4 font-medium">Unit</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium text-right">Total Marks</th>
                <th className="py-3 px-4 font-medium text-right">Weight</th>
                <th className="py-3 px-4 font-medium">Start Date</th>
                <th className="py-3 px-4 font-medium">Deadline</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                    <div className="flex flex-col items-center gap-3">
                      <span>
                        {loading
                          ? 'Loading assessments from academic registry...'
                          : 'No scheduled assessments match your current filters.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('exams-online')}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#1769AA] text-slate-800 dark:text-slate-200 font-semibold whitespace-nowrap transition-colors"
                      >
                        Open
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 min-w-[220px]">
                      <strong className="font-semibold text-slate-900 dark:text-slate-100 block">
                        {item.title}
                      </strong>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {item.code}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono font-semibold text-[#102D50] dark:text-blue-400 block">
                        {item.unitCode}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.unitTitle}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700 dark:text-slate-200">
                      {item.assessmentType}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {item.totalMarks}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.weightPercent}%
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.startDate}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      <span className="text-slate-900 dark:text-slate-100 font-medium block">
                        {item.deadline}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatCountdownLabel(item.deadlineIso)}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`font-semibold ${getStatusTextClasses(item.status)}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {item.kind === 'CBT_EXAM' && item.status !== 'Marked' && (
                          <button
                            type="button"
                            onClick={() => onNavigate('exams-online')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <span>Start</span>
                            <ExternalLink size={12} aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveItem(item)}
                          aria-label={`Open ${item.title}`}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#1769AA] hover:text-[#1769AA] dark:hover:text-blue-400 text-slate-800 dark:text-slate-200 font-semibold whitespace-nowrap shrink-0 transition-colors"
                        >
                          Open
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assessment-detail-title"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-xl w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono font-semibold text-[#1769AA] dark:text-blue-400">
                  {activeItem.unitCode} · {activeItem.assessmentType}
                </span>
                <h3
                  id="assessment-detail-title"
                  className="text-lg font-bold text-[#102D50] dark:text-white mt-0.5"
                >
                  {activeItem.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close assessment details"
                onClick={() => setActiveItem(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-200/80 dark:border-slate-800 font-mono tabular-nums">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Status</span>
                <strong className={`font-semibold ${getStatusTextClasses(activeItem.status)}`}>
                  {activeItem.status}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Total Marks</span>
                <strong className="text-slate-900 dark:text-white">{activeItem.totalMarks}</strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Duration</span>
                <strong className="text-slate-900 dark:text-white">
                  {activeItem.durationMinutes ? `${activeItem.durationMinutes} min` : 'Flexible'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Deadline</span>
                <strong className="text-slate-900 dark:text-white">{activeItem.deadline}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {activeItem.kind === 'CBT_EXAM' ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveItem(null);
                    onNavigate('exams-online');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Open in Online Exams</span>
                  <ExternalLink size={13} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActiveItem(null);
                    onNavigate('exams-practical');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold"
                >
                  Open Practical &amp; Evidence Vault
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyAssessmentsPage;
