import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  Compass,
  Search,
  Users,
  X,
} from 'lucide-react';
import type { CourseProgramme } from '../../types';
import { publicEventsApi, type PublicEventSummary } from '../events/eventsApi';
import { websiteApi } from '../../modules/website/website-api';
import type {
  PublicDepartmentSummary,
  PublicStaffSummary,
} from '../../modules/website/website-types';

interface PublicSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses: CourseProgramme[];
  onSelectCourse: (course: CourseProgramme) => void;
  onNavigate: (page: string, slug?: string) => void;
}

const QUICK_PAGES = [
  { label: 'Apply Online', subtitle: 'Start your college application', page: 'apply' },
  { label: 'Admissions & Entry Criteria', subtitle: 'How to join HIGHTECH INTERNATIONAL COLLEGE', page: 'admissions' },
  { label: 'Fees Structure', subtitle: 'Tuition & digital payment options', page: 'fees' },
  { label: 'Verify Certificate', subtitle: 'Check academic credential authenticity', page: 'verify' },
  { label: 'Events Calendar', subtitle: 'Upcoming college activities & workshops', page: 'events-calendar' },
  { label: 'Academic Departments', subtitle: 'Explore faculties & laboratories', page: 'departments' },
  { label: 'Our Staff Directory', subtitle: 'Meet leadership & lecturers', page: 'our-staff' },
  { label: 'Contact Campus', subtitle: 'Admissions desk & Nairobi location', page: 'contact' },
];

export default function PublicSearchModal({
  isOpen,
  onClose,
  courses,
  onSelectCourse,
  onNavigate,
}: PublicSearchModalProps) {
  const [query, setQuery] = useState('');
  const [events, setEvents] = useState<PublicEventSummary[]>([]);
  const [departments, setDepartments] = useState<PublicDepartmentSummary[]>([]);
  const [staff, setStaff] = useState<PublicStaffSummary[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setEvents([]);
      setDepartments([]);
      setStaff([]);
      setLoadingRemote(false);
      return;
    }

    let cancelled = false;
    setLoadingRemote(true);
    const timer = window.setTimeout(async () => {
      try {
        const [evRes, deptRes, staffRes] = await Promise.allSettled([
          publicEventsApi.list({ search: trimmed }),
          websiteApi.listPublicDepartments({ q: trimmed, pageSize: 5 }),
          websiteApi.listPublicStaff({ q: trimmed, pageSize: 5 }),
        ]);
        if (cancelled) return;
        setEvents(evRes.status === 'fulfilled' ? evRes.value.slice(0, 5) : []);
        setDepartments(deptRes.status === 'fulfilled' ? deptRes.value.items.slice(0, 5) : []);
        setStaff(staffRes.status === 'fulfilled' ? staffRes.value.items.slice(0, 5) : []);
      } finally {
        if (!cancelled) setLoadingRemote(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, query]);

  const trimmedQuery = query.trim().toLowerCase();

  const matchingCourses = useMemo(() => {
    if (!trimmedQuery) return courses.slice(0, 4);
    return courses
      .filter(
        (c) =>
          c.title.toLowerCase().includes(trimmedQuery) ||
          c.code.toLowerCase().includes(trimmedQuery) ||
          c.department.toLowerCase().includes(trimmedQuery) ||
          c.level.toLowerCase().includes(trimmedQuery)
      )
      .slice(0, 6);
  }, [courses, trimmedQuery]);

  const matchingPages = useMemo(() => {
    if (!trimmedQuery) return QUICK_PAGES.slice(0, 6);
    return QUICK_PAGES.filter(
      (p) =>
        p.label.toLowerCase().includes(trimmedQuery) ||
        p.subtitle.toLowerCase().includes(trimmedQuery)
    );
  }, [trimmedQuery]);

  if (!isOpen) return null;

  const hasAnyResult =
    matchingCourses.length > 0 ||
    events.length > 0 ||
    departments.length > 0 ||
    staff.length > 0 ||
    matchingPages.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/65 p-4 pt-[10vh] backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Search HIGHTECH INTERNATIONAL COLLEGE"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[#153b70] dark:text-blue-400" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search programmes, events, departments, staff..."
            aria-label="Search programmes, events, departments, and staff"
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {loadingRemote && (
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2">
              Searching live college directory...
            </div>
          )}

          {matchingCourses.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Programmes &amp; Courses</span>
              </div>
              {matchingCourses.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => {
                    onSelectCourse(course);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <div>
                    <div className="text-sm font-bold text-[#102D50] dark:text-white">
                      {course.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {course.code} &middot; {course.level} &middot; {course.department}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#d92332]" />
                </button>
              ))}
            </div>
          )}

          {events.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Events &amp; Workshops</span>
              </div>
              {events.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    onNavigate('event-details', ev.slug);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <div>
                    <div className="text-sm font-bold text-[#102D50] dark:text-white">
                      {ev.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {ev.eventDate} &middot; {ev.venue || ev.campus || ev.category}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#d92332]" />
                </button>
              ))}
            </div>
          )}

          {departments.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Building2 className="h-3.5 w-3.5" />
                <span>Academic Departments</span>
              </div>
              {departments.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => {
                    onNavigate('department-details', dept.slug);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <div>
                    <div className="text-sm font-bold text-[#102D50] dark:text-white">
                      {dept.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {dept.code} &middot; {dept.campusName}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#d92332]" />
                </button>
              ))}
            </div>
          )}

          {staff.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Users className="h-3.5 w-3.5" />
                <span>Staff &amp; Faculty</span>
              </div>
              {staff.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    onNavigate('staff-details', member.slug);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <div>
                    <div className="text-sm font-bold text-[#102D50] dark:text-white">
                      {member.fullName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {member.officialTitle}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#d92332]" />
                </button>
              ))}
            </div>
          )}

          {matchingPages.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Compass className="h-3.5 w-3.5" />
                <span>Quick Pages</span>
              </div>
              <div className="grid gap-1 sm:grid-cols-2">
                {matchingPages.map((item) => (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => {
                      onNavigate(item.page);
                      onClose();
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#102D50] dark:text-white">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {!loadingRemote && !hasAnyResult && (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No results for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try searching for a programme name, department, event, or faculty member.
              </p>
            </div>
          )}
        </div>

        {/* Footer Hint */}
        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Search covers live programmes, events, departments, and staff.</span>
          <span className="font-mono font-semibold">ESC to close</span>
        </div>
      </div>
    </div>
  );
}
