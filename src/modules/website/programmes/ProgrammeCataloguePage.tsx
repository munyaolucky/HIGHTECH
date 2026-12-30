import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  MessageCircle,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { COLLEGE_INFO } from '../../../data/college';
import {
  programmeCatalogueApi,
  type PublicProgrammeListResponse,
  type PublicProgrammeSummary,
} from './programmeCatalogueApi';

interface ProgrammeCataloguePageProps {
  initialDepartment?: string;
  initialLevel?: string;
  onViewDetails: (slug: string) => void;
  onApplyProgramme: (programme: PublicProgrammeSummary) => void;
  onNavigateDepartments?: () => void;
}

export function ProgrammeCataloguePage({
  initialDepartment,
  initialLevel,
  onViewDetails,
  onApplyProgramme,
  onNavigateDepartments,
}: ProgrammeCataloguePageProps) {
  const [data, setData] = useState<PublicProgrammeListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [level, setLevel] = useState(initialLevel || 'ALL');
  const [department, setDepartment] = useState(initialDepartment || 'ALL');
  const [intake, setIntake] = useState('ALL');
  const [studyMode, setStudyMode] = useState('ALL');
  const [compareCodes, setCompareCodes] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    setDepartment(initialDepartment || 'ALL');
  }, [initialDepartment]);

  useEffect(() => {
    setLevel(initialLevel || 'ALL');
  }, [initialLevel]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await programmeCatalogueApi.listPublic({
        q: search.trim() || undefined,
        level,
        department,
        intake,
        studyMode,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load academic programmes.');
    } finally {
      setLoading(false);
    }
  }, [search, level, department, intake, studyMode]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    document.title = 'Academic Programmes & Courses | HIGHTECH INTERNATIONAL COLLEGE';
  }, []);

  const items = data?.items ?? [];
  const facets = data?.facets ?? { levels: [], departments: [], intakes: [], studyModes: [] };

  const comparedItems = useMemo(
    () => items.filter((p) => compareCodes.includes(p.code)),
    [items, compareCodes]
  );

  const toggleCompare = (code: string) => {
    setCompareCodes((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= 3) return prev;
      return [...prev, code];
    });
  };

  const resetFilters = () => {
    setSearch('');
    setLevel('ALL');
    setDepartment('ALL');
    setIntake('ALL');
    setStudyMode('ALL');
  };

  const hasActiveFilter =
    Boolean(search.trim()) ||
    level !== 'ALL' ||
    department !== 'ALL' ||
    intake !== 'ALL' ||
    studyMode !== 'ALL';

  const whatsappDigits = (COLLEGE_INFO.contacts.admissionsPhone || '').replace(/\D/g, '');
  const whatsappBase = whatsappDigits ? `https://wa.me/${whatsappDigits}` : null;

  return (
    <div className="bg-[#F4F7FB] dark:bg-[#0b1424] pb-20 transition-colors">
      {/* Header Band */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-[#102D50] py-12 px-4 sm:px-6 text-white">
        <div className="mx-auto max-w-7xl flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2.5 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#F5EBDD]">
              Academic Programmes · 2027 Intakes
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-balance">
              Explore Our Competency-Based Programmes
            </h1>
            <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
              Browse individual certificate and diploma profiles with verified intake dates, entry requirements, tuition guidance, and direct online applications.
            </p>
          </div>
          {onNavigateDepartments && (
            <button
              type="button"
              onClick={onNavigateDepartments}
              className="inline-flex min-h-[42px] items-center gap-2 self-start rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 transition-colors"
            >
              <span>Browse 8 Schools &amp; Departments</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 space-y-6">
        {/* Search & Filters */}
        <section
          aria-label="Filter academic programmes"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-1">
              <label
                htmlFor="programme-search"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Search Programmes
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="programme-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Code (CICT-L5, DICT-L6), title, or career..."
                  className="min-h-[40px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-4 text-xs text-[#102D50] dark:text-slate-100 focus:border-[#1769AA] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
                />
              </div>
            </div>

            <div className="lg:col-span-3 space-y-1">
              <label
                htmlFor="programme-department"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Department
              </label>
              <select
                id="programme-department"
                aria-label="Filter by department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-[#102D50] dark:text-slate-100 focus:border-[#1769AA] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              >
                <option value="ALL">All Departments</option>
                {facets.departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label
                htmlFor="programme-study-mode"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Study Mode
              </label>
              <select
                id="programme-study-mode"
                aria-label="Filter by study mode"
                value={studyMode}
                onChange={(e) => setStudyMode(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-[#102D50] dark:text-slate-100 focus:border-[#1769AA] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              >
                <option value="ALL">All Modes</option>
                {facets.studyModes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label
                htmlFor="programme-level"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Level
              </label>
              <select
                id="programme-level"
                aria-label="Filter by qualification level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-[#102D50] dark:text-slate-100 focus:border-[#1769AA] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              >
                <option value="ALL">All Levels</option>
                {facets.levels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-1 space-y-1">
              <label
                htmlFor="programme-intake"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Intake
              </label>
              <select
                id="programme-intake"
                aria-label="Filter by intake month"
                value={intake}
                onChange={(e) => setIntake(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-medium text-[#102D50] dark:text-slate-100 focus:border-[#1769AA] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              >
                <option value="ALL">All</option>
                {facets.intakes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick-Select Study Mode Buttons */}
          {facets.studyModes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1" role="group" aria-label="Quick filter by study mode">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
                Study Mode:
              </span>
              <button
                type="button"
                aria-pressed={studyMode === 'ALL'}
                onClick={() => setStudyMode('ALL')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  studyMode === 'ALL'
                    ? 'bg-[#102D50] dark:bg-[#047857] text-white border-transparent'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-[#1769AA]'
                }`}
              >
                All Modes
              </button>
              {facets.studyModes.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={studyMode === m}
                  onClick={() => setStudyMode(studyMode === m ? 'ALL' : m)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    studyMode === m
                      ? 'bg-[#102D50] dark:bg-[#047857] text-white border-transparent'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-[#1769AA]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          {/* Quick-Select Department Buttons */}
          {facets.departments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick filter by department">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
                Department:
              </span>
              <button
                type="button"
                aria-pressed={department === 'ALL'}
                onClick={() => setDepartment('ALL')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  department === 'ALL'
                    ? 'bg-[#1769AA] text-white border-transparent'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-[#1769AA]'
                }`}
              >
                All Departments
              </button>
              {facets.departments.map((d) => (
                <button
                  key={d.code}
                  type="button"
                  aria-pressed={department === d.code}
                  onClick={() => setDepartment(department === d.code ? 'ALL' : d.code)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    department === d.code
                      ? 'bg-[#1769AA] text-white border-transparent'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-[#1769AA]'
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums">
                Showing <strong className="text-[#102D50] dark:text-white">{items.length}</strong> published programme{items.length === 1 ? '' : 's'}
              </span>
              {department !== 'ALL' && (
                <span className="text-[#1769AA] dark:text-sky-400 font-semibold">
                  · {facets.departments.find((d) => d.code === department)?.name ?? department}
                </span>
              )}
              {studyMode !== 'ALL' && (
                <span className="text-[#047857] dark:text-emerald-400 font-semibold">
                  · {studyMode}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {compareCodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1769AA]/40 bg-sky-50 dark:bg-sky-950/50 px-3 py-1.5 text-xs font-bold text-[#102D50] dark:text-sky-200"
                >
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Compare ({compareCodes.length}/3)</span>
                </button>
              )}
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 font-semibold text-[#B83232] dark:text-red-400 hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
              >
                <div className="h-3.5 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-6 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-12 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
                <div className="h-10 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-8 text-center space-y-3"
          >
            <p className="text-sm font-semibold text-[#B83232] dark:text-red-400">{error}</p>
            <button
              type="button"
              onClick={load}
              className="min-h-[40px] rounded-xl bg-[#102D50] px-5 text-xs font-bold text-white"
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
            <BookOpen className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">
              No programmes matched your filters
            </h2>
            <p className="mx-auto max-w-md text-xs text-slate-600 dark:text-slate-400">
              Clear or broaden your search criteria to view all available certificate and diploma courses.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-bold text-[#1769AA] hover:underline"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((prog) => {
              const openIntakes = prog.intakes.filter((i) => i.isOpen).map((i) => i.month);
              const isCompared = compareCodes.includes(prog.code);
              const pendingVerify = prog.verificationStatus === 'PENDING_REGISTRAR';
              return (
                <article
                  key={prog.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 transition hover:border-[#1769AA]/60 hover:shadow-md"
                >
                  <div className="space-y-4">
                    {/* Top metadata line — clean plain typography, zero pill soup */}
                    <div className="flex items-start justify-between gap-2 text-[11px] font-bold uppercase tracking-wider">
                      <span className="text-[#1769AA] dark:text-sky-400">
                        {prog.awardingBody === 'To be confirmed'
                          ? 'Awarding Body: TBC'
                          : prog.awardingBody}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 text-right">
                        {prog.level} · {prog.nqfLevel}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#B83232] dark:text-red-400">
                          {prog.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleCompare(prog.code)}
                          disabled={!isCompared && compareCodes.length >= 3}
                          className={`text-[11px] font-semibold transition ${
                            isCompared
                              ? 'text-[#1769AA] dark:text-sky-400 underline'
                              : 'text-slate-500 dark:text-slate-400 hover:text-[#102D50] dark:hover:text-white disabled:opacity-40'
                          }`}
                        >
                          {isCompared ? 'Compared' : '+ Compare'}
                        </button>
                      </div>
                      <h2 className="text-lg font-extrabold leading-snug text-[#102D50] dark:text-white">
                        {prog.title}
                      </h2>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
                        {prog.shortDescription}
                      </p>
                    </div>

                    <dl className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-700 dark:text-slate-300">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="font-semibold text-[#102D50] dark:text-white">
                          {prog.duration}
                        </span>
                        {prog.trimesterStructure !== 'To be confirmed' && (
                          <span className="text-slate-500 dark:text-slate-400">
                            · {prog.trimesterStructure}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>
                          {openIntakes.length > 0 ? openIntakes.join(' · ') : 'Intakes closed'}
                        </span>
                      </div>
                      <div className="pt-0.5 text-[11px] leading-relaxed">
                        <span className="font-bold text-[#102D50] dark:text-white">Entry:</span>{' '}
                        {prog.entryRequirements}
                      </div>
                    </dl>

                    {pendingVerify && (
                      <div className="rounded-lg bg-[#F5EBDD]/70 dark:bg-amber-950/40 px-3 py-2 text-[11px] text-[#102D50] dark:text-amber-200">
                        Detailed curriculum pending Registrar confirmation.
                      </div>
                    )}
                  </div>

                  <div className="mt-6 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Tuition
                      </span>
                      <span className="text-sm font-extrabold text-[#102D50] dark:text-white tabular-nums">
                        {prog.tuitionDisplay}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onViewDetails(prog.slug)}
                        className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-bold text-[#102D50] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        disabled={!prog.admissionsOpen}
                        onClick={() => onApplyProgramme(prog)}
                        className="min-h-[40px] rounded-xl bg-[#B83232] px-3 text-xs font-bold text-white hover:bg-[#9c2727] disabled:opacity-40 transition-colors inline-flex items-center justify-center gap-1"
                      >
                        <span>{prog.admissionsOpen ? 'Apply Now' : 'Closed'}</span>
                        {prog.admissionsOpen && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                      </button>
                    </div>

                    {whatsappBase && (
                      <a
                        href={`${whatsappBase}?text=${encodeURIComponent(
                          `Hello HIGHTECH Admissions, I would like details about ${prog.title} (${prog.code}).`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline pt-0.5"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Enquire on WhatsApp</span>
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Compare Modal */}
      {compareOpen && comparedItems.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compare programmes"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
                Compare Selected Programmes
              </h2>
              <button
                type="button"
                aria-label="Close comparison"
                onClick={() => setCompareOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-3 pr-4 font-bold text-slate-500">Attribute</th>
                    {comparedItems.map((p) => (
                      <th key={p.id} className="py-3 pr-4 font-extrabold text-[#102D50] dark:text-white min-w-[200px]">
                        <div className="font-mono text-[11px] text-[#B83232] dark:text-red-400">{p.code}</div>
                        <div>{p.title}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">Awarding Body</td>
                    {comparedItems.map((p) => <td key={p.id} className="py-2.5 pr-4">{p.awardingBody}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">Level</td>
                    {comparedItems.map((p) => <td key={p.id} className="py-2.5 pr-4">{p.level} · {p.nqfLevel}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">Duration</td>
                    {comparedItems.map((p) => <td key={p.id} className="py-2.5 pr-4">{p.duration} ({p.trimesterStructure})</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">Entry Requirements</td>
                    {comparedItems.map((p) => <td key={p.id} className="py-2.5 pr-4">{p.entryRequirements}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">Study Modes</td>
                    {comparedItems.map((p) => <td key={p.id} className="py-2.5 pr-4">{p.studyModes.join(', ')}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">Tuition</td>
                    {comparedItems.map((p) => <td key={p.id} className="py-2.5 pr-4 font-bold">{p.tuitionDisplay}</td>)}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">Verified Status</td>
                    {comparedItems.map((p) => (
                      <td key={p.id} className="py-2.5 pr-4">
                        {p.verificationStatus === 'VERIFIED' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                          </span>
                        ) : (
                          'Pending Registrar'
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold">Action</td>
                    {comparedItems.map((p) => (
                      <td key={p.id} className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => {
                            setCompareOpen(false);
                            onApplyProgramme(p);
                          }}
                          className="rounded-lg bg-[#B83232] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Apply Now
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
