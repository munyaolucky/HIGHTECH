import React, { useEffect, useState } from 'react';
import { PWAInstallButton } from '../../../components/pwa/PWAInstallButton';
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
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  Download,
  FileCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessageSquare,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserRound,
  Vote,
  Wallet,
  X,
} from 'lucide-react';
import {
  STUDENT_SECTION_PATHS,
  StudentPortalSection,
} from '../../../types/studentPortal';
import { FestiveLogo } from '../../college-events/components/FestiveLogo';

export interface ExamSubmenuItem {
  label: string;
  page: StudentPortalSection;
  matchPages?: StudentPortalSection[];
  path: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

export const STUDENT_EXAM_SUBMENU_ITEMS: ExamSubmenuItem[] = [
  {
    label: 'Assessment Overview',
    page: 'examinations',
    path: '/portal/student/exams',
    icon: LayoutDashboard,
  },
  {
    label: 'My Assessments',
    page: 'exams-assessments',
    path: '/portal/student/exams/assessments',
    icon: ClipboardList,
  },
  {
    label: 'Assignments',
    page: 'exams-assignments',
    path: '/portal/student/exams/assignments',
    icon: FileText,
  },
  {
    label: 'Exam Timetable',
    page: 'exams-timetable',
    path: '/portal/student/exams/timetable',
    icon: CalendarDays,
  },
  {
    label: 'Online Exams',
    page: 'exams-online',
    path: '/portal/student/exams/online',
    icon: Monitor,
  },
  {
    label: 'Practical Assessments',
    page: 'exams-practical',
    path: '/portal/student/exams/practical',
    icon: ClipboardCheck,
  },
  {
    label: 'Results & Grades',
    page: 'exams-results',
    matchPages: ['exams-results', 'results'],
    path: '/portal/student/exams/results',
    icon: BarChart3,
  },
  {
    label: 'Exam Clearance',
    page: 'exams-clearance',
    matchPages: ['exams-clearance', 'clearance'],
    path: '/portal/student/exams/clearance',
    icon: FileCheck,
  },
  {
    label: 'Assessment History',
    page: 'exams-history',
    path: '/portal/student/exams/history',
    icon: History,
  },
  {
    label: 'Appeals & Remarking',
    page: 'exams-appeals',
    matchPages: ['exams-appeals', 'appeals'],
    path: '/portal/student/exams/appeals',
    icon: MessageSquare,
  },
  {
    label: 'Certificates & Progress',
    page: 'exams-progress',
    matchPages: ['exams-progress', 'academic-progress'],
    path: '/portal/student/exams/progress',
    icon: Award,
  },
  {
    label: 'Graduation Hub',
    page: 'graduation',
    path: '/portal/student/graduation',
    icon: GraduationCap,
  },
  {
    label: 'My Certificates',
    page: 'certificates',
    path: '/portal/student/certificates',
    icon: Award,
  },
  {
    label: 'My Transcripts',
    page: 'transcripts',
    path: '/portal/student/transcripts',
    icon: FileText,
  },
];

const EXAM_SECTIONS = new Set<StudentPortalSection>([
  'examinations',
  'exams-assessments',
  'exams-assignments',
  'exams-timetable',
  'exams-online',
  'exams-practical',
  'exams-results',
  'exams-clearance',
  'exams-history',
  'exams-appeals',
  'exams-progress',
  'certification-hub',
  'graduation',
  'certificates',
  'transcripts',
  'results',
  'clearance',
  'appeals',
  'academic-progress',
]);

export const STUDENT_FEES_SUBMENU_ITEMS: ExamSubmenuItem[] = [
  {
    label: 'Fee Overview',
    page: 'fees-overview',
    matchPages: ['fees-overview', 'finance'],
    path: '/portal/student/fees',
    icon: LayoutDashboard,
  },
  {
    label: 'Fee Statement',
    page: 'fees-statement',
    path: '/portal/student/fees/statement',
    icon: FileSpreadsheet,
  },
  {
    label: 'Pay Fees',
    page: 'fees-pay',
    path: '/portal/student/fees/pay',
    icon: CreditCard,
  },
  {
    label: 'Payment History',
    page: 'fees-history',
    path: '/portal/student/fees/history',
    icon: History,
  },
  {
    label: 'Receipts',
    page: 'fees-receipts',
    matchPages: ['fees-receipts', 'receipts'],
    path: '/portal/student/fees/receipts',
    icon: Receipt,
  },
  {
    label: 'Fee Structure',
    page: 'fees-structure',
    path: '/portal/student/fees/structure',
    icon: Layers,
  },
  {
    label: 'Payment Plans',
    page: 'fees-plans',
    path: '/portal/student/fees/plans',
    icon: CalendarCheck,
  },
  {
    label: 'Financial Clearance',
    page: 'fees-clearance',
    path: '/portal/student/fees/clearance',
    icon: ShieldCheck,
  },
  {
    label: 'Refund Requests',
    page: 'fees-refunds',
    path: '/portal/student/fees/refunds',
    icon: RotateCcw,
  },
];

const FEES_SECTIONS = new Set<StudentPortalSection>([
  'finance',
  'receipts',
  'fees-overview',
  'fees-statement',
  'fees-pay',
  'fees-history',
  'fees-receipts',
  'fees-structure',
  'fees-plans',
  'fees-clearance',
  'fees-refunds',
]);

interface MainNavLink {
  label: string;
  page: StudentPortalSection;
  path: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badgeText?: string;
}

const PRIMARY_MAIN_LINKS: MainNavLink[] = [
  { label: 'Dashboard', page: 'dashboard', path: '/portal/student', icon: LayoutDashboard },
  { label: 'Learning & Communication', page: 'learning-communication', path: '/portal/student/learning-communication', icon: MessageSquare },
  { label: 'College Connect', page: 'college-connect', path: '/portal/student/connect', icon: MessageSquare },
  { label: 'My Learning', page: 'elearning', path: '/portal/student/learning', icon: BookOpen },
  { label: 'Timetable', page: 'timetable', path: '/portal/student/timetable', icon: CalendarDays },
  { label: 'Certification Hub', page: 'certification-hub', path: '/portal/student/certification', icon: GraduationCap, badgeText: 'ICDL' },
];

const SECONDARY_MAIN_LINKS: MainNavLink[] = [
  { label: 'Digital Library', page: 'library', path: '/portal/student/library', icon: BookMarked },
  { label: 'Support Centre', page: 'support', path: '/portal/student/support', icon: MessageCircle },
];

const CAMPUS_SERVICE_LINKS: MainNavLink[] = [
  { label: 'Mobile Companion', page: 'mobile-companion', path: STUDENT_SECTION_PATHS['mobile-companion'], icon: Smartphone, badgeText: 'App' },
  { label: 'My Profile', page: 'profile', path: STUDENT_SECTION_PATHS.profile, icon: UserRound },
  { label: 'My Programme', page: 'programme', path: STUDENT_SECTION_PATHS.programme, icon: GraduationCap },
  { label: 'Academic Registration', page: 'course-registration', path: STUDENT_SECTION_PATHS['course-registration'], icon: ClipboardList },
  { label: 'Class Attendance', page: 'attendance', path: STUDENT_SECTION_PATHS.attendance, icon: UserCheck },
  { label: 'Payment Receipts', page: 'receipts', path: STUDENT_SECTION_PATHS.receipts, icon: Receipt },
  { label: 'Attachment & Careers', page: 'attachment', path: STUDENT_SECTION_PATHS.attachment, icon: Briefcase },
  { label: 'Campus Events & Passes', page: 'events', path: STUDENT_SECTION_PATHS.events, icon: CalendarCheck },
  { label: 'Clubs & SRC Voting', page: 'campus-life', path: STUDENT_SECTION_PATHS['campus-life'], icon: Vote },
  { label: 'Digital Student ID', page: 'student-id', path: STUDENT_SECTION_PATHS['student-id'], icon: CreditCard },
  { label: 'My Documents', page: 'documents', path: STUDENT_SECTION_PATHS.documents, icon: Download },
  { label: 'Notifications', page: 'notifications', path: STUDENT_SECTION_PATHS.notifications, icon: Bell },
  { label: 'My Duties & Access', page: 'role-capabilities', path: STUDENT_SECTION_PATHS['role-capabilities'], icon: ShieldCheck },
  { label: 'Settings', page: 'settings', path: STUDENT_SECTION_PATHS.settings, icon: Settings },
];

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
  const [examOpen, setExamOpen] = useState(true);
  const [feesOpen, setFeesOpen] = useState(true);
  const [servicesOpen, setServicesOpen] = useState(() =>
    CAMPUS_SERVICE_LINKS.some((item) => item.page === activePage)
  );
  const [menuQuery, setMenuQuery] = useState('');

  useEffect(() => {
    if (EXAM_SECTIONS.has(activePage)) {
      setExamOpen(true);
    } else if (FEES_SECTIONS.has(activePage)) {
      setFeesOpen(true);
    } else if (CAMPUS_SERVICE_LINKS.some((item) => item.page === activePage)) {
      setServicesOpen(true);
    }
  }, [activePage]);

  const q = menuQuery.trim().toLowerCase();
  const filterByQuery = <T extends { label: string }>(items: T[]) =>
    !q ? items : items.filter((item) => item.label.toLowerCase().includes(q));

  const visiblePrimary = filterByQuery(PRIMARY_MAIN_LINKS);
  const visibleExams = filterByQuery(STUDENT_EXAM_SUBMENU_ITEMS);
  const visibleFees = filterByQuery(STUDENT_FEES_SUBMENU_ITEMS);
  const visibleSecondary = filterByQuery(SECONDARY_MAIN_LINKS);
  const visibleCampusServices = filterByQuery(CAMPUS_SERVICE_LINKS);

  const initials =
    studentName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'ST';

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    page: StudentPortalSection
  ) => {
    e.preventDefault();
    onNavigate(page);
    onCloseMobile();
  };

  const renderTopLink = (item: MainNavLink) => {
    const Icon = item.icon;
    const isActive = activePage === item.page;
    const unread = item.page === 'notifications' ? unreadNotificationsCount : 0;

    return (
      <div key={item.page} className="group/snav relative">
        <a
          href={item.path}
          aria-current={isActive ? 'page' : undefined}
          title={sidebarCollapsed ? item.label : undefined}
          onClick={(e) => handleNavClick(e, item.page)}
          className={`flex w-full min-h-[38px] items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] border transition-colors duration-150 motion-reduce:transition-none whitespace-nowrap focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63] focus-visible:outline-offset-2 ${
            isActive
              ? 'bg-white/13 border-white/14 text-white font-semibold'
              : 'border-transparent text-slate-300 hover:bg-white/7 hover:text-white font-medium'
          } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
        >
          <Icon size={16} className="shrink-0 opacity-90" />
          {!sidebarCollapsed && (
            <>
              <span className="flex-1 truncate">{item.label}</span>
              {unread > 0 ? (
                <span className="text-[11px] font-mono tabular-nums font-bold text-[#e5ba63]">
                  {unread}
                </span>
              ) : (
                item.badgeText && (
                  <span className="text-[11px] font-medium text-slate-400">{item.badgeText}</span>
                )
              )}
            </>
          )}
        </a>
        {sidebarCollapsed && (
          <div
            role="tooltip"
            className="hidden lg:block pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 scale-95 transition-all duration-150 motion-reduce:transition-none group-hover/snav:opacity-100 group-hover/snav:scale-100 group-focus-within/snav:opacity-100 group-focus-within/snav:scale-100"
          >
            <span>{item.label}</span>
            {unread > 0 && (
              <span className="ml-1.5 font-mono text-[10px] text-[#f2b84b]">({unread})</span>
            )}
          </div>
        )}
      </div>
    );
  };

  const isExamGroupActive = EXAM_SECTIONS.has(activePage);
  const showExamSubmenu = (examOpen || Boolean(q)) && visibleExams.length > 0;
  const isFeesGroupActive = FEES_SECTIONS.has(activePage);
  const showFeesSubmenu = (feesOpen || Boolean(q)) && visibleFees.length > 0;

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={onCloseMobile}
          className="fixed inset-0 top-15 bg-slate-950/50 z-20 lg:hidden"
        />
      )}

      <aside
        aria-label="HIGHTECH COLLEGE Student Sidebar"
        className={`fixed lg:sticky top-15 left-0 z-30 bg-[var(--ht-sidebar-bg)] text-white flex flex-col border-r border-white/10 transition-[width,transform] duration-200 ease-out motion-reduce:transition-none ${
          sidebarCollapsed
            ? 'lg:w-[72px] lg:min-h-[calc(100vh-3.75rem)] lg:h-auto h-[calc(100vh-3.75rem)]'
            : 'w-[260px] min-w-[260px] h-[calc(100vh-3.75rem)]'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Anchor & Collapse Control */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <FestiveLogo variant="sidebar" size="sm" compact />
              <div className="min-w-0">
                <strong className="font-display block text-xs font-bold tracking-tight text-white truncate">
                  HIGHTECH COLLEGE
                </strong>
                <small className="block text-[11px] text-slate-300 truncate">
                  Student Portal
                </small>
              </div>
            </div>
          )}

          <div className="group/stoggle relative hidden lg:block ml-auto">
            <button
              type="button"
              onClick={onToggleCollapse}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="grid place-items-center w-8 h-8 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63]"
            >
              {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
            {sidebarCollapsed && (
              <div
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 scale-95 transition-all duration-150 motion-reduce:transition-none group-hover/stoggle:opacity-100 group-hover/stoggle:scale-100 group-focus-within/stoggle:opacity-100 group-focus-within/stoggle:scale-100"
              >
                Expand sidebar
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close student navigation"
            className="lg:hidden grid place-items-center w-9 h-9 rounded-lg hover:bg-white/10 text-slate-200 hover:text-white focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Minimal Quick Menu Filter */}
        {!sidebarCollapsed && (
          <div className="px-3 pt-3">
            <div className="bg-white/7 border border-white/12 rounded-lg px-2.5 py-1.5 flex items-center gap-2 focus-within:border-white/30 focus-within:bg-white/10 transition-colors">
              <Search size={13} className="text-slate-400 shrink-0" aria-hidden="true" />
              <input
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                placeholder="Jump to menu..."
                aria-label="Filter student sidebar menu"
                className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
              />
              {menuQuery && (
                <button
                  type="button"
                  onClick={() => setMenuQuery('')}
                  aria-label="Clear menu filter"
                  className="text-[#cbd9e8] hover:text-white"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav
          aria-label="Student portal navigation"
          className={`flex-1 scrollview-dark px-3 py-3.5 space-y-1 ${
            sidebarCollapsed ? 'lg:overflow-visible overflow-y-auto' : 'overflow-y-auto'
          }`}
        >
          {!sidebarCollapsed && (
            <div className="px-2.5 pb-1 text-[11px] font-semibold text-slate-400">
              Main menu
            </div>
          )}

          {visiblePrimary.map(renderTopLink)}

          {/* Collapsible Exams & Assessments Menu */}
          {(!q || visibleExams.length > 0 || 'exams & assessments'.includes(q)) && (
            <div className="pt-0.5 group/sexam relative">
              <button
                type="button"
                onClick={() => {
                  if (sidebarCollapsed) {
                    onNavigate('examinations');
                  } else {
                    setExamOpen((prev) => !prev);
                  }
                }}
                title={sidebarCollapsed ? 'Exams & Assessments' : undefined}
                aria-expanded={showExamSubmenu}
                aria-controls="student-exam-submenu"
                className={`flex w-full min-h-[38px] items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-left border transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63] focus-visible:outline-offset-2 ${
                  isExamGroupActive && !showExamSubmenu
                    ? 'bg-white/13 border-white/14 text-white font-semibold'
                    : isExamGroupActive
                    ? 'bg-white/8 border-transparent text-white font-semibold'
                    : 'border-transparent text-slate-300 hover:bg-white/7 hover:text-white'
                } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
              >
                <ClipboardCheck size={16} className="shrink-0 opacity-90" />
                {!sidebarCollapsed && (
                  <>
                    <span className="flex-1 truncate">Exams &amp; Assessments</span>
                    {pendingAssessmentsCount > 0 && (
                      <span className="text-[11px] font-mono tabular-nums font-bold text-[#e5ba63]">
                        {pendingAssessmentsCount}
                      </span>
                    )}
                    <ChevronDown
                      size={15}
                      className={`shrink-0 opacity-75 transition-transform duration-150 ${
                        showExamSubmenu ? 'rotate-180' : ''
                      }`}
                    />
                  </>
                )}
              </button>

              {sidebarCollapsed && (
                <div
                  role="tooltip"
                  className="hidden lg:block pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 scale-95 transition-all duration-150 motion-reduce:transition-none group-hover/sexam:opacity-100 group-hover/sexam:scale-100 group-focus-within/sexam:opacity-100 group-focus-within/sexam:scale-100"
                >
                  Exams &amp; Assessments
                </div>
              )}

              {!sidebarCollapsed && showExamSubmenu && (
                <div
                  id="student-exam-submenu"
                  className="mt-1 mb-2 ml-4 pl-2.5 border-l border-white/15 space-y-0.5"
                >
                  {visibleExams.map((sub) => {
                    const Icon = sub.icon;
                    const isSubActive = sub.matchPages
                      ? sub.matchPages.includes(activePage)
                      : activePage === sub.page;

                    return (
                      <a
                        key={sub.path}
                        href={sub.path}
                        aria-current={isSubActive ? 'page' : undefined}
                        onClick={(e) => handleNavClick(e, sub.page)}
                        className={`flex items-center gap-2.5 min-h-[34px] px-2.5 py-1.5 rounded-md text-[12px] transition-colors duration-150 whitespace-nowrap focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63] focus-visible:outline-offset-2 ${
                          isSubActive
                            ? 'bg-white/13 text-white font-semibold'
                            : 'text-slate-300 hover:bg-white/7 hover:text-white font-normal'
                        }`}
                      >
                        <Icon size={15} className="shrink-0 opacity-85" />
                        <span className="truncate">{sub.label}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Fees & Payments Menu */}
          {(!q || visibleFees.length > 0 || 'fees & payments'.includes(q)) && (
            <div className="pt-0.5 group/sfees relative">
              <button
                type="button"
                onClick={() => {
                  if (sidebarCollapsed) {
                    onNavigate('fees-overview');
                  } else {
                    setFeesOpen((prev) => !prev);
                  }
                }}
                title={sidebarCollapsed ? 'Fees & Payments' : undefined}
                aria-expanded={showFeesSubmenu}
                aria-controls="student-fees-submenu"
                className={`flex w-full min-h-[38px] items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-left border transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63] focus-visible:outline-offset-2 ${
                  isFeesGroupActive && !showFeesSubmenu
                    ? 'bg-white/13 border-white/14 text-white font-semibold'
                    : isFeesGroupActive
                    ? 'bg-white/8 border-transparent text-white font-semibold'
                    : 'border-transparent text-slate-300 hover:bg-white/7 hover:text-white'
                } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Wallet size={16} className="shrink-0 opacity-90" />
                {!sidebarCollapsed && (
                  <>
                    <span className="flex-1 truncate">Fees &amp; Payments</span>
                    <ChevronDown
                      size={15}
                      className={`shrink-0 opacity-75 transition-transform duration-150 ${
                        showFeesSubmenu ? 'rotate-180' : ''
                      }`}
                    />
                  </>
                )}
              </button>

              {sidebarCollapsed && (
                <div
                  role="tooltip"
                  className="hidden lg:block pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 scale-95 transition-all duration-150 motion-reduce:transition-none group-hover/sfees:opacity-100 group-hover/sfees:scale-100 group-focus-within/sfees:opacity-100 group-focus-within/sfees:scale-100"
                >
                  Fees &amp; Payments
                </div>
              )}

              {!sidebarCollapsed && showFeesSubmenu && (
                <div
                  id="student-fees-submenu"
                  className="mt-1 mb-2 ml-4 pl-2.5 border-l border-white/15 space-y-0.5"
                >
                  {visibleFees.map((sub) => {
                    const Icon = sub.icon;
                    const isSubActive = sub.matchPages
                      ? sub.matchPages.includes(activePage)
                      : activePage === sub.page;

                    return (
                      <a
                        key={sub.path}
                        href={sub.path}
                        aria-current={isSubActive ? 'page' : undefined}
                        onClick={(e) => handleNavClick(e, sub.page)}
                        className={`flex items-center gap-2.5 min-h-[34px] px-2.5 py-1.5 rounded-md text-[12px] transition-colors duration-150 whitespace-nowrap focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63] focus-visible:outline-offset-2 ${
                          isSubActive
                            ? 'bg-white/13 text-white font-semibold'
                            : 'text-slate-300 hover:bg-white/7 hover:text-white font-normal'
                        }`}
                      >
                        <Icon size={15} className="shrink-0 opacity-85" />
                        <span className="truncate">{sub.label}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {visibleSecondary.map(renderTopLink)}

          {/* Academic & Campus Services */}
          {(!q || visibleCampusServices.length > 0) && (
            <div className="pt-3 mt-3 border-t border-white/10">
              {!sidebarCollapsed ? (
                <button
                  type="button"
                  onClick={() => setServicesOpen((prev) => !prev)}
                  aria-expanded={servicesOpen || Boolean(q)}
                  className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-400 hover:text-white rounded-md focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63] transition-colors"
                >
                  <span>Campus services</span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-150 ${
                      servicesOpen || Boolean(q) ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              ) : null}

              {(sidebarCollapsed || servicesOpen || Boolean(q)) && (
                <div className="mt-1 space-y-0.5">
                  {visibleCampusServices.map(renderTopLink)}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Account & Logout Footer */}
        <div className="p-3 border-t border-white/10 space-y-2">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 px-1.5 py-1">
              <div className="w-8 h-8 rounded-lg bg-white/13 text-white grid place-items-center font-semibold text-xs shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <strong className="block text-xs font-semibold text-white truncate">
                  {studentName}
                </strong>
                <small className="block text-[11px] font-mono text-slate-300 truncate">
                  {registrationNumber}
                </small>
              </div>
            </div>
          )}

          <PWAInstallButton variant="sidebar" compact={sidebarCollapsed} />

          <div className="group/slogout relative">
            <button
              type="button"
              onClick={onLogoutClick}
              title={sidebarCollapsed ? 'Log out' : undefined}
              className={`w-full min-h-[38px] px-3 rounded-lg hover:bg-white/8 text-slate-300 hover:text-rose-200 flex items-center gap-2.5 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-[2px] focus-visible:outline-[#e5ba63] ${
                sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            >
              <LogOut size={15} />
              {!sidebarCollapsed && <span>Log Out</span>}
            </button>
            {sidebarCollapsed && (
              <div
                role="tooltip"
                className="hidden lg:block pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 scale-95 transition-all duration-150 motion-reduce:transition-none group-hover/slogout:opacity-100 group-hover/slogout:scale-100 group-focus-within/slogout:opacity-100 group-focus-within/slogout:scale-100"
              >
                Log Out
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
