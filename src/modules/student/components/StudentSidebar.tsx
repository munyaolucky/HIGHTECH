import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  History,
  Info,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MessageCircle,
  MessageSquare,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  PinOff,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
  Vote,
  Wallet,
  X,
  Download,
} from 'lucide-react';
import {
  STUDENT_SECTION_PATHS,
  StudentPortalSection,
} from '../../../types/studentPortal';
import CollegeLogo from '../../../components/CollegeLogo';
import { MAX_RECENT_PAGES } from '../../../components/navigation/portal-navigation.utils';

type IconType = React.ComponentType<{ size?: number; className?: string }>;

export interface ExamSubmenuItem {
  label: string;
  page: StudentPortalSection;
  matchPages?: StudentPortalSection[];
  path: string;
  icon: IconType;
}

/* ------------------------------------------------------------------ */
/* Information architecture                                            */
/* Seven task-based groups. Every StudentPortalSection stays reachable */
/* and legacy aliases (results, finance, receipts...) still highlight  */
/* the right entry via `matchPages`.                                   */
/* ------------------------------------------------------------------ */

export const STUDENT_EXAM_SUBMENU_ITEMS: ExamSubmenuItem[] = [
  { label: 'Examinations', page: 'examinations', path: '/portal/student/exams', icon: LayoutDashboard },
  { label: 'CATs & Tests', page: 'exams-assessments', path: '/portal/student/exams/assessments', icon: ClipboardList },
  { label: 'Assignments', page: 'exams-assignments', path: '/portal/student/exams/assignments', icon: FileText },
  { label: 'Quizzes & Online', page: 'exams-online', path: '/portal/student/exams/online', icon: Monitor },
  { label: 'Practicals', page: 'exams-practical', path: '/portal/student/exams/practical', icon: ClipboardCheck },
  { label: 'Exam Timetable', page: 'exams-timetable', path: '/portal/student/exams/timetable', icon: CalendarDays },
  { label: 'Results & Progress', page: 'exams-results', matchPages: ['exams-results', 'results'], path: '/portal/student/exams/results', icon: BarChart3 },
  { label: 'Certificates & Progress', page: 'exams-progress', matchPages: ['exams-progress', 'academic-progress'], path: '/portal/student/exams/progress', icon: Award },
  { label: 'Exam Clearance', page: 'exams-clearance', matchPages: ['exams-clearance', 'clearance'], path: '/portal/student/exams/clearance', icon: FileCheck },
  { label: 'Assessment History', page: 'exams-history', path: '/portal/student/exams/history', icon: History },
  { label: 'Appeals & Remarking', page: 'exams-appeals', matchPages: ['exams-appeals', 'appeals'], path: '/portal/student/exams/appeals', icon: MessageSquare },
];

export const STUDENT_FEES_SUBMENU_ITEMS: ExamSubmenuItem[] = [
  { label: 'Fee Overview', page: 'fees-overview', matchPages: ['fees-overview', 'finance'], path: '/portal/student/fees', icon: LayoutDashboard },
  { label: 'Pay Fees', page: 'fees-pay', path: '/portal/student/fees/pay', icon: CreditCard },
  { label: 'Fee Statement', page: 'fees-statement', path: '/portal/student/fees/statement', icon: FileSpreadsheet },
  { label: 'Payment History', page: 'fees-history', path: '/portal/student/fees/history', icon: History },
  { label: 'Receipts', page: 'fees-receipts', matchPages: ['fees-receipts', 'receipts'], path: '/portal/student/fees/receipts', icon: Receipt },
  { label: 'Fee Structure', page: 'fees-structure', path: '/portal/student/fees/structure', icon: Layers },
  { label: 'Payment Plans', page: 'fees-plans', path: '/portal/student/fees/plans', icon: CalendarCheck },
  { label: 'Financial Clearance', page: 'fees-clearance', path: '/portal/student/fees/clearance', icon: ShieldCheck },
  { label: 'Refund Requests', page: 'fees-refunds', path: '/portal/student/fees/refunds', icon: RotateCcw },
];

interface NavLeaf {
  label: string;
  page: StudentPortalSection;
  path: string;
  icon: IconType;
  matchPages?: StudentPortalSection[];
  badgeText?: string;
  keywords?: string;
}

interface NavGroup {
  id: string;
  label: string;
  icon: IconType;
  items: NavLeaf[];
}

const fromSubmenu = (items: ExamSubmenuItem[]): NavLeaf[] =>
  items.map((i) => ({ label: i.label, page: i.page, path: i.path, icon: i.icon, matchPages: i.matchPages }));

const P = STUDENT_SECTION_PATHS;

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'learn',
    label: 'My Learning',
    icon: BookOpen,
    items: [
      { label: 'My Learning', page: 'elearning', path: P.elearning, icon: BookOpen, keywords: 'courses lessons video notes e-learning' },
      { label: 'Digital Classroom', page: 'learning-communication', path: P['learning-communication'], icon: MessageSquare, keywords: 'classroom unit notes lessons discussions attendance' },
      { label: 'Timetable', page: 'timetable', matchPages: ['timetable', 'calendar'], path: P.timetable, icon: CalendarDays, keywords: 'schedule classes calendar' },
      { label: 'Class Attendance', page: 'attendance', path: P.attendance, icon: UserCheck },
      { label: 'Digital Library', page: 'library', path: P.library, icon: BookMarked, keywords: 'books ebooks journals' },
      { label: 'Certification Hub', page: 'certification-hub', path: P['certification-hub'], icon: GraduationCap, badgeText: 'ICDL', keywords: 'icdl cisco certificate' },
    ],
  },
  { id: 'assess', label: 'Assessments', icon: ClipboardCheck, items: fromSubmenu(STUDENT_EXAM_SUBMENU_ITEMS) },
  { id: 'pay', label: 'Fees & Payments', icon: Wallet, items: fromSubmenu(STUDENT_FEES_SUBMENU_ITEMS) },
  {
    id: 'academics',
    label: 'My Academics',
    icon: GraduationCap,
    items: [
      { label: 'My Programme', page: 'programme', path: P.programme, icon: GraduationCap, keywords: 'course department intake' },
      { label: 'Academic Registration', page: 'course-registration', path: P['course-registration'], icon: ClipboardList, keywords: 'units semester register' },
      { label: 'My Profile', page: 'profile', path: P.profile, icon: UserRound },
      { label: 'Digital Student ID', page: 'student-id', path: P['student-id'], icon: CreditCard, keywords: 'id card qr' },
      { label: 'My Documents', page: 'documents', path: P.documents, icon: Download, keywords: 'transcript letter download' },
    ],
  },
  {
    id: 'campus',
    label: 'Campus Life',
    icon: Users,
    items: [
      { label: 'Messages', page: 'college-connect', path: P['college-connect'], icon: MessageCircle, keywords: 'chat groups messages college connect' },
      { label: 'Events & Passes', page: 'events', path: P.events, icon: CalendarCheck, keywords: 'tickets graduation' },
      { label: 'Clubs & SRC Voting', page: 'campus-life', path: P['campus-life'], icon: Vote, keywords: 'elections clubs src' },
      { label: 'Attachment & Careers', page: 'attachment', path: P.attachment, icon: Briefcase, keywords: 'internship placement jobs' },
      { label: 'Mobile Companion', page: 'mobile-companion', path: P['mobile-companion'], icon: Smartphone, badgeText: 'App' },
    ],
  },
  {
    id: 'apply',
    label: 'Apply / Admissions',
    icon: UserPlus,
    items: [
      { label: 'Apply for Admission', page: 'apply-admission', path: P['apply-admission'], icon: UserPlus, keywords: 'apply admission new course' },
      { label: 'My Applications', page: 'apply-applications', path: P['apply-applications'], icon: FileText, keywords: 'applications submitted' },
      { label: 'Application Status', page: 'apply-status', path: P['apply-status'], icon: ClipboardCheck, keywords: 'status offer track' },
      { label: 'Admission Requirements', page: 'apply-requirements', path: P['apply-requirements'], icon: ShieldCheck, keywords: 'requirements kcse entry' },
      { label: 'Course Catalogue', page: 'apply-catalogue', path: P['apply-catalogue'], icon: BookOpen, keywords: 'courses programmes fees' },
      { label: 'Refer a Friend', page: 'apply-refer', path: P['apply-refer'], icon: Share2, keywords: 'refer invite friend link qr' },
      { label: 'My Referrals', page: 'apply-my-referrals', path: P['apply-my-referrals'], icon: Users, keywords: 'referral leads visits enrolled' },
      { label: 'Student Ambassador Programme', page: 'apply-ambassador', path: P['apply-ambassador'], icon: Award, keywords: 'ambassador tier bronze silver gold platinum leaderboard certificate' },
    ],
  },
  {
    id: 'help',
    label: 'Help & Account',
    icon: LifeBuoy,
    items: [
      { label: 'Support Centre', page: 'support', path: P.support, icon: LifeBuoy, keywords: 'help ticket' },
      { label: 'College Information', page: 'college-information', path: P['college-information'], icon: Info },
      { label: 'My Duties & Access', page: 'role-capabilities', path: P['role-capabilities'], icon: ShieldCheck },
      { label: 'Settings & Security', page: 'settings', path: P.settings, icon: Settings, keywords: 'password mfa theme' },
    ],
  },
];

const HOME_LINK: NavLeaf = { label: 'Dashboard', page: 'dashboard', path: P.dashboard, icon: LayoutDashboard };
const ALERTS_LINK: NavLeaf = { label: 'Announcements', page: 'notifications', path: P.notifications, icon: Bell, keywords: 'notifications alerts announcements' };

const ALL_LEAVES: NavLeaf[] = [HOME_LINK, ALERTS_LINK, ...NAV_GROUPS.flatMap((g) => g.items)];
const GROUP_OF = new Map<StudentPortalSection, string>();
NAV_GROUPS.forEach((g) => g.items.forEach((i) => (i.matchPages ?? [i.page]).forEach((p) => GROUP_OF.set(p, g.id))));
if (!GROUP_OF.has('examinations')) GROUP_OF.set('examinations', 'assess');

const isLeafActive = (leaf: NavLeaf, active: StudentPortalSection) =>
  leaf.matchPages ? leaf.matchPages.includes(active) : leaf.page === active;

/* ------------------------------------------------------------------ */
/* Tiny persisted-state helper (never throws if storage is blocked)    */
/* ------------------------------------------------------------------ */
function usePersistentList(key: string, initial: string[]): [string[], (next: string[]) => void] {
  const [value, setValue] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : initial;
    } catch {
      return initial;
    }
  });
  const update = useCallback(
    (next: string[]) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* storage unavailable: keep in-memory state only */
      }
    },
    [key]
  );
  return [value, update];
}

export interface StudentSidebarProps {
  activePage: StudentPortalSection;
  studentName: string;
  registrationNumber: string;
  unreadNotificationsCount?: number;
  pendingAssessmentsCount?: number;
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNavigate: (page: StudentPortalSection) => void;
  onLogoutClick: () => void;
}

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#f2b84b] focus-visible:outline-offset-2';

export default function StudentSidebar({
  activePage,
  studentName,
  registrationNumber,
  unreadNotificationsCount = 0,
  pendingAssessmentsCount = 0,
  sidebarOpen,
  sidebarCollapsed,
  onToggleCollapse,
  onCloseMobile,
  onNavigate,
  onLogoutClick,
}: StudentSidebarProps) {
  const [menuQuery, setMenuQuery] = useState('');
  const [recentOpen, setRecentOpen] = useState(true);
  const [pins, setPins] = usePersistentList('ht.student.nav.pins', []);
  const [recents, setRecents] = usePersistentList('ht.student.nav.recent', []);
  const activeGroupId = GROUP_OF.get(activePage);
  // The group holding the current page is open from the very first render.
  const [openGroups, setOpenGroups] = usePersistentList(
    'ht.student.nav.open',
    activeGroupId && activeGroupId !== 'learn' ? ['learn', activeGroupId] : ['learn']
  );

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen, onCloseMobile]);

  // Auto-open the group that holds the current page.
  useEffect(() => {
    if (activeGroupId && !openGroups.includes(activeGroupId)) {
      setOpenGroups([...openGroups, activeGroupId]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGroupId]);

  // Track recently visited pages (most recent first, max 4).
  useEffect(() => {
    const leaf = ALL_LEAVES.find((l) => isLeafActive(l, activePage));
    if (!leaf || leaf.page === 'dashboard') return;
    if (recents[0] === leaf.page) return;
    setRecents([leaf.page, ...recents.filter((r) => r !== leaf.page)].slice(0, MAX_RECENT_PAGES));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage]);

  const q = menuQuery.trim().toLowerCase();
  const searching = q.length > 0;

  const badgeFor = (leaf: NavLeaf): number => {
    if (leaf.page === 'notifications') return unreadNotificationsCount;
    return 0;
  };
  const groupBadge = (id: string): number => (id === 'assess' ? pendingAssessmentsCount : 0);

  const matches = useMemo(() => {
    if (!searching) return [];
    return NAV_GROUPS.flatMap((g) =>
      g.items
        .filter((i) => `${i.label} ${i.keywords ?? ''} ${g.label}`.toLowerCase().includes(q))
        .map((i) => ({ leaf: i, group: g.label }))
    );
  }, [q, searching]);

  const byPage = useMemo(() => new Map(ALL_LEAVES.map((l) => [l.page, l])), []);
  const pinned = pins.map((p) => byPage.get(p as StudentPortalSection)).filter((l): l is NavLeaf => Boolean(l));
  const recent = recents
    .filter((r) => !pins.includes(r))
    .map((p) => byPage.get(p as StudentPortalSection))
    .filter((l): l is NavLeaf => Boolean(l) && !isLeafActive(l as NavLeaf, activePage))
    .slice(0, MAX_RECENT_PAGES);

  const togglePin = (page: string) =>
    setPins(pins.includes(page) ? pins.filter((p) => p !== page) : [...pins, page].slice(0, 6));

  const toggleGroup = (id: string) =>
    setOpenGroups(openGroups.includes(id) ? openGroups.filter((g) => g !== id) : [...openGroups, id]);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, page: StudentPortalSection) => {
    e.preventDefault();
    onNavigate(page);
    onCloseMobile();
    setMenuQuery('');
  };

  const initials =
    studentName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'ST';

  const tooltip = (label: string, extra?: string) => (
    <div
      role="tooltip"
      className="hidden lg:block pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 scale-95 transition-all duration-150 motion-reduce:transition-none group-hover/tip:opacity-100 group-hover/tip:scale-100 group-focus-within/tip:opacity-100 group-focus-within/tip:scale-100"
    >
      {label}
      {extra ? <span className="ml-1.5 font-mono text-[10px] text-[#f2b84b]">({extra})</span> : null}
    </div>
  );

  /** One navigable row (used in groups, pinned, recent and search results). */
  const renderLeaf = (leaf: NavLeaf, opts?: { sub?: boolean; groupLabel?: string; showPin?: boolean }) => {
    const Icon = leaf.icon;
    const active = isLeafActive(leaf, activePage);
    const unread = badgeFor(leaf);
    const isPinned = pins.includes(leaf.page);
    const sub = opts?.sub;

    return (
      <div key={`${opts?.groupLabel ?? ''}-${leaf.page}`} className="group/row relative flex items-center">
        <a
          href={leaf.path}
          title={leaf.label}
          aria-current={active ? 'page' : undefined}
          onClick={(e) => go(e, leaf.page)}
          className={`flex flex-1 min-w-0 items-center gap-2.5 rounded-lg whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none ${FOCUS} ${
            sub ? 'min-h-[32px] px-2.5 py-1 text-[12px]' : 'min-h-[34px] px-2.5 py-1.5 text-[12.5px]'
          } ${
            active
              ? 'bg-[#047857] text-white font-semibold'
              : 'text-[#d5e1ee] hover:bg-white/10 hover:text-white font-medium'
          }`}
        >
          <Icon size={sub ? 14 : 16} className="shrink-0 opacity-90" />
          <span className="flex-1 truncate">{leaf.label}</span>
          {opts?.groupLabel && <span className="text-[10px] text-[#9ec0e6] shrink-0">{opts.groupLabel}</span>}
          {unread > 0 ? (
            <span
              key={unread}
              className="ht-notif-badge--subtle rounded bg-[#f2b84b]/20 px-1.5 py-0.5 text-[10px] font-mono tabular-nums font-bold text-[#f2b84b] leading-none"
            >
              {unread}
            </span>
          ) : (
            leaf.badgeText && <span className="text-[10px] font-medium text-[#9ec0e6]">{leaf.badgeText}</span>
          )}
        </a>
        {opts?.showPin !== false && (
          <button
            type="button"
            onClick={() => togglePin(leaf.page)}
            aria-label={isPinned ? `Unpin ${leaf.label}` : `Pin ${leaf.label} to top`}
            aria-pressed={isPinned}
            className={`absolute right-1 grid place-items-center w-6 h-6 rounded-md text-[#cbd9e8] hover:text-white hover:bg-white/15 ${FOCUS} ${
              isPinned ? 'opacity-100 text-[#f2b84b]' : 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100'
            } ${unread > 0 || leaf.badgeText ? 'hidden' : ''}`}
          >
            {isPinned ? <PinOff size={12} /> : <Pin size={12} />}
          </button>
        )}
      </div>
    );
  };

  /** Icon-only rail entry (collapsed desktop sidebar). */
  const renderRail = (key: string, label: string, Icon: IconType, page: StudentPortalSection, path: string, active: boolean, count = 0) => (
    <div key={key} className="group/tip relative">
      <a
        href={path}
        title={label}
        aria-current={active ? 'page' : undefined}
        aria-label={label}
        onClick={(e) => go(e, page)}
        className={`relative flex w-full min-h-[36px] items-center justify-center rounded-lg transition-colors motion-reduce:transition-none ${FOCUS} ${
          active ? 'bg-[#047857] text-white' : 'text-[#d5e1ee] hover:bg-white/10 hover:text-white'
        }`}
      >
        <Icon size={17} className="opacity-90" />
        {count > 0 && (
          <span
            key={count}
            className="ht-notif-badge ht-notif-badge--gold absolute top-0.5 right-1.5 min-w-[14px] h-[14px] px-1 rounded-sm bg-[#f2b84b] text-[#102d50] text-[9px] font-bold grid place-items-center tabular-nums"
          >
            {count}
          </span>
        )}
      </a>
      {tooltip(label, count > 0 ? String(count) : undefined)}
    </div>
  );

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={onCloseMobile}
          className="fixed inset-0 top-[64px] bg-slate-950/50 z-20 lg:hidden"
        />
      )}

      <aside
        aria-label="HIGHTECH INTERNATIONAL COLLEGE Student Sidebar"
        className={`fixed lg:sticky top-[64px] left-0 z-30 bg-[#102d50] text-white flex flex-col border-r border-white/10 transition-[width,transform] duration-200 ease-out motion-reduce:transition-none ${
          sidebarCollapsed
            ? 'lg:w-[68px] lg:min-h-[calc(100vh-64px)] lg:h-auto h-[calc(100vh-64px)]'
            : 'w-[240px] min-w-[240px] h-[calc(100vh-64px)]'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand & collapse */}
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-white/10 shrink-0">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <CollegeLogo size="xs" />
              <div className="min-w-0 leading-tight">
                <strong className="block text-xs font-extrabold tracking-tight truncate">HIGHTECH</strong>
                <small className="block text-[10px] text-[#b8cde3] truncate">Student Portal</small>
              </div>
            </div>
          )}
          <div className="group/tip relative hidden lg:block ml-auto">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`grid place-items-center w-8 h-8 rounded-lg hover:bg-white/10 text-[#cbd9e8] hover:text-white transition-colors motion-reduce:transition-none ${FOCUS}`}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
            {sidebarCollapsed && tooltip('Expand sidebar')}
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close student navigation"
            className={`lg:hidden grid place-items-center w-9 h-9 rounded-lg hover:bg-white/10 ${FOCUS}`}
          >
            <X size={18} />
          </button>
        </div>

        {/* Jump-to filter */}
        {!sidebarCollapsed && (
          <div className="px-2.5 pt-2.5 shrink-0">
            <div className="bg-white/10 border border-white/15 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 focus-within:border-[#047857] focus-within:bg-white/15">
              <Search size={13} className="text-[#a9bfd6] shrink-0" aria-hidden="true" />
              <input
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && matches[0]) {
                    onNavigate(matches[0].leaf.page);
                    onCloseMobile();
                    setMenuQuery('');
                  }
                }}
                placeholder="Search menu..."
                aria-label="Filter student sidebar menu"
                className="w-full bg-transparent text-xs text-white placeholder:text-[#a9bfd6] focus:outline-none"
              />
              {menuQuery ? (
                <button type="button" onClick={() => setMenuQuery('')} aria-label="Clear menu filter" className="text-[#cbd9e8] hover:text-white">
                  <X size={12} />
                </button>
              ) : (
                <span className="rounded border border-white/20 bg-white/10 px-1 py-0.5 font-mono text-[9px] text-[#cbd9e8] shrink-0">
                  ⌘K
                </span>
              )}
            </div>
          </div>
        )}

        <nav
          aria-label="Student portal navigation"
          className={`flex-1 scrollview-dark px-3 py-3 space-y-1 ${
            sidebarCollapsed ? 'lg:overflow-visible overflow-y-auto' : 'overflow-y-auto'
          }`}
        >
          {/* ---------- Collapsed rail: Home, Alerts, one icon per group ---------- */}
          {sidebarCollapsed ? (
            <div className="hidden lg:block space-y-1">
              {renderRail('home', 'Dashboard', LayoutDashboard, 'dashboard', HOME_LINK.path, activePage === 'dashboard')}
              {renderRail('alerts', 'Notifications', Bell, 'notifications', ALERTS_LINK.path, activePage === 'notifications', unreadNotificationsCount)}
              <div className="my-2 border-t border-white/10" />
              {NAV_GROUPS.map((g) =>
                renderRail(g.id, g.label, g.icon, g.items[0].page, g.items[0].path, activeGroupId === g.id, groupBadge(g.id))
              )}
            </div>
          ) : searching ? (
            /* ---------- Search results ---------- */
            <div className="space-y-0.5" role="list" aria-label="Search results">
              {matches.length === 0 ? (
                <p className="px-3 py-4 text-xs text-[#b8cde3]">No page matches “{menuQuery}”.</p>
              ) : (
                matches.map(({ leaf, group }) => renderLeaf(leaf, { groupLabel: group, showPin: false }))
              )}
            </div>
          ) : (
            <>
              {/* Always-visible essentials */}
              {renderLeaf(HOME_LINK, { showPin: false })}
              {renderLeaf(ALERTS_LINK, { showPin: false })}

              {/* Pinned */}
              {pinned.length > 0 && (
                <div className="pt-3">
                  <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#f2b84b]/90">Pinned</div>
                  <div className="space-y-0.5">{pinned.map((l) => renderLeaf(l))}</div>
                </div>
              )}

              {/* Recent (collapsible, max 4) */}
              {recent.length > 0 && (
                <div className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setRecentOpen((v) => !v)}
                    aria-expanded={recentOpen}
                    className="w-full px-2.5 py-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#95aec9] hover:text-white rounded-md hover:bg-white/5"
                  >
                    <span className="flex items-center gap-1.5">
                      <Clock size={12} aria-hidden="true" />
                      <span>Recent</span>
                    </span>
                    {recentOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </button>
                  {recentOpen && (
                    <div className="space-y-0.5 mt-0.5">{recent.map((l) => renderLeaf(l, { showPin: false }))}</div>
                  )}
                </div>
              )}

              {/* Task groups */}
              <div className="pt-2 space-y-0.5">
                {NAV_GROUPS.map((g) => {
                  const open = openGroups.includes(g.id);
                  const GIcon = g.icon;
                  const groupActive = activeGroupId === g.id;
                  const count = groupBadge(g.id);
                  const panelId = `student-nav-${g.id}`;
                  return (
                    <div key={g.id}>
                      <button
                        type="button"
                        onClick={() => toggleGroup(g.id)}
                        aria-expanded={open}
                        aria-controls={panelId}
                        className={`flex w-full min-h-[34px] items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] text-left transition-colors motion-reduce:transition-none ${FOCUS} ${
                          groupActive && !open
                            ? 'bg-[#047857] text-white font-semibold'
                            : groupActive
                            ? 'text-white font-semibold'
                            : 'text-[#d5e1ee] hover:bg-white/10 hover:text-white font-medium'
                        }`}
                      >
                        <GIcon size={16} className="shrink-0 opacity-90" />
                        <span className="flex-1 truncate">{g.label}</span>
                        {count > 0 && <span className="text-[10px] font-mono tabular-nums font-bold text-[#f2b84b]">{count}</span>}
                        <span className="text-[10px] text-[#95aec9] tabular-nums">{g.items.length}</span>
                        <ChevronDown size={14} className={`shrink-0 opacity-75 transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
                      </button>
                      {open && (
                        <div id={panelId} className="mt-0.5 mb-1 ml-3 pl-2 border-l border-white/10 space-y-0.5">
                          {g.items.map((l) => renderLeaf(l, { sub: true }))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </nav>

        {/* Account & log out */}
        <div className="p-3 border-t border-white/10 space-y-2">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 px-1.5 py-1">
              <div className="w-8 h-8 rounded-full bg-[#e9f2fc] text-[#102d50] grid place-items-center font-bold text-xs shrink-0">{initials}</div>
              <div className="min-w-0">
                <strong className="block text-xs font-semibold truncate">{studentName}</strong>
                <small className="block text-[11px] font-mono text-[#b8cde3] truncate">{registrationNumber}</small>
              </div>
            </div>
          )}
          <div className="group/tip relative">
            <button
              type="button"
              onClick={onLogoutClick}
              aria-label="Log out"
              className={`w-full min-h-[38px] px-3 rounded-lg hover:bg-red-500/20 text-[#d5e1ee] hover:text-white flex items-center gap-2.5 text-xs font-medium transition-colors motion-reduce:transition-none ${FOCUS} ${
                sidebarCollapsed ? 'justify-center px-0 min-h-[40px]' : ''
              }`}
            >
              <LogOut size={15} />
              {!sidebarCollapsed && <span>Log Out</span>}
            </button>
            {sidebarCollapsed && tooltip('Log Out')}
          </div>
        </div>
      </aside>
    </>
  );
}
