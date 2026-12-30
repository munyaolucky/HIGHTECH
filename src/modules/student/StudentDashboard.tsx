import React, { useContext, useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  Headphones,
  HeartHandshake,
  Home,
  Laptop,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  UploadCloud,
  User,
  UserCheck,
  UserRound,
  Users,
  Vote,
  Wallet,
  X,
} from 'lucide-react';
import { usePortalShellContext } from '../../context/PortalShellContext';
import campusHeroUrl from '../../assets/images/campus_hero_banner_1794587290452.jpg';
import libraryPromoUrl from '../../assets/images/student_library_promo_1794587291004.jpg';
import studentAvatarUrl from '../../assets/images/student_profile_portrait_1794587291385.jpg';
import { AuthContext } from '../../auth/AuthProvider';
import PortalSeasonalGreeting from '../../components/PortalSeasonalGreeting';
import { useTheme } from '../../context/ThemeContext';
import { subscribeErpSync } from '../../services/collegeErpService';
import { engagementService } from '../../services/engagementService';
import {
  PortalOnboardingStage,
  STUDENT_SECTION_PATHS,
  studentPortalService,
  StudentPortalSection,
} from '../../services/studentPortalService';
import ScrollView from '../../components/ScrollView';
import { PortalConfirmDialog } from '../../components/ui/PortalUI';
import {
  PortalHeroBanner,
  PortalMetricTile,
  PortalQuickTile,
} from '../../components/portal/PortalDashboardCards';
import { MobileCompanionTab } from './components/MobileStudentCompanion';
import { useStudentMasterProfile } from './hooks/useStudentMasterProfile';
import StudentAnalyticsRow from './components/StudentAnalyticsRow';
import StudentAssistantWidget from './components/StudentAssistantWidget';
import StudentQuickActionToolbar from './components/StudentQuickActionToolbar';
import StudentSidebar from './components/StudentSidebar';
import StudentSubPages from './components/StudentSubPages';
import StudentReferralWidget from './StudentReferralWidget';
import CollegeConnectPortal from '../communications/CollegeConnectPortal';
import SecureExamPage from './exams/secure/SecureExamPage';
import { startServerSecureExamSession } from './exams/secure/secureExamData';
import type { ExamSession } from './exams/secure/examTypes';

interface StudentTaskSummaryItem {
  id: string;
  title: string;
  description: string;
  status: string;
  priority?: string;
  dueAt?: string;
  sourceReferralId?: string | null;
  reviewComment?: string | null;
  completionEvidence?: string[];
}

function StudentTaskSummary() {
  const [tasks, setTasks] = useState<StudentTaskSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeDocTaskId, setActiveDocTaskId] = useState<string | null>(null);
  const [docIdInput, setDocIdInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  const loadTasks = () => {
    fetch('/api/task-centre?assignedToMe=true', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          setTasks(json.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const updateStatus = async (taskId: string, status: 'IN_PROGRESS' | 'SUBMITTED') => {
    setNotice(null);
    const res = await fetch(`/api/task-centre/${taskId}/status`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      setNotice(json.error || 'Could not update task status.');
      return;
    }
    setNotice(`Task marked ${status.replaceAll('_', ' ')}.`);
    loadTasks();
  };

  const attachEvidenceOrNote = async (taskId: string) => {
    setNotice(null);
    if (docIdInput.trim()) {
      const evRes = await fetch(`/api/task-centre/${taskId}/evidence`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docIdInput.trim() }),
      });
      const evJson = await evRes.json().catch(() => ({}));
      if (!evRes.ok || !evJson.success) {
        setNotice(evJson.error || 'Unable to attach DMS document.');
        return;
      }
    }
    if (noteInput.trim()) {
      const cRes = await fetch(`/api/task-centre/${taskId}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: noteInput.trim() }),
      });
      const cJson = await cRes.json().catch(() => ({}));
      if (!cRes.ok || !cJson.success) {
        setNotice(cJson.error || 'Unable to save comment.');
        return;
      }
    }
    setDocIdInput('');
    setNoteInput('');
    setActiveDocTaskId(null);
    setNotice('Task update saved.');
    loadTasks();
  };

  const openTasks = tasks.filter(
    (task) => task.status !== 'COMPLETED' && task.status !== 'CANCELLED',
  );

  return (
    <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
          <ClipboardList size={18} className="text-[#1769AA] dark:text-blue-400" />
          <h3 className="text-sm font-semibold">My Assigned Academic Tasks</h3>
        </div>
        <span className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-mono font-semibold tabular-nums text-[#102D50] dark:text-slate-200">
          {openTasks.length} open
        </span>
      </div>

      {notice && (
        <p className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3 py-2 text-xs text-[#102D50] dark:text-blue-200">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading assigned tasks...</p>
      ) : openTasks.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No pending follow-up tasks assigned right now.
        </p>
      ) : (
        <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
          {openTasks.slice(0, 5).map((task) => (
            <div key={task.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {task.title}
                    </p>
                    {task.sourceReferralId && (
                      <span className="rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                        Academic Follow-Up
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {task.description}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Status: {task.status.replaceAll('_', ' ')}
                    {task.dueAt ? ` · Due ${task.dueAt.slice(0, 10)}` : ''}
                    {task.completionEvidence && task.completionEvidence.length > 0
                      ? ` · ${task.completionEvidence.length} DMS doc(s)`
                      : ''}
                  </p>
                  {task.reviewComment && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-300">
                      Feedback: {task.reviewComment}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {(task.status === 'PENDING' || task.status === 'URGENT') && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(task.id, 'IN_PROGRESS')}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      Start
                    </button>
                  )}
                  {(task.status === 'IN_PROGRESS' || task.status === 'REJECTED') && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(task.id, 'SUBMITTED')}
                      className="rounded-lg bg-[#1769AA] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#12568E] whitespace-nowrap shrink-0"
                    >
                      Submit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDocTaskId(activeDocTaskId === task.id ? null : task.id);
                      setDocIdInput('');
                      setNoteInput('');
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Evidence / Note
                  </button>
                </div>
              </div>

              {activeDocTaskId === task.id && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-2.5 space-y-2 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={docIdInput}
                      onChange={(e) => setDocIdInput(e.target.value)}
                      placeholder="DMS Document ID (optional)"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                    />
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Progress comment (optional)"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void attachEvidenceOrNote(task.id)}
                      className="rounded-lg bg-[#102D50] px-3 py-1 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                    >
                      Save Update
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveDocTaskId(null)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

type StudentDashboardProps = {
  studentName?: string;
  registrationNumber?: string;
  programme?: string;
  academicYear?: string;
  semester?: string;
  registeredCourses?: number;
  attendance?: number;
  gpa?: number;
  initialSection?: StudentPortalSection;
  onSectionPathChange?: (path: string) => void;
  onNavigate?: (page: string) => void;
  onLogout?: () => void;
  onSwitchPortal?: (role: string) => void;
};

const QUICK_ACTIONS: {
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  page: StudentPortalSection;
}[] = [
  {
    title: 'View Timetable',
    description: 'Weekly class schedule',
    icon: CalendarDays,
    page: 'timetable',
  },
  {
    title: 'Register Units',
    description: 'Manage course units',
    icon: CheckCircle2,
    page: 'course-registration',
  },
  {
    title: 'Exams & Results',
    description: 'CATs, CBT & grades',
    icon: ClipboardList,
    page: 'examinations',
  },
  {
    title: 'Pay Fees',
    description: 'Lipa na M-Pesa STK',
    icon: CreditCard,
    page: 'fees-pay',
  },
  {
    title: 'Digital Library',
    description: 'Books & e-resources',
    icon: BookMarked,
    page: 'library',
  },
  {
    title: 'Student Support',
    description: 'Helpdesk & welfare',
    icon: Headphones,
    page: 'support',
  },
];

const SEARCH_DIRECTORY: { label: string; keywords: string; section: StudentPortalSection }[] = [
  { label: 'My Profile & Next of Kin', keywords: 'profile contact phone email kin avatar', section: 'profile' },
  { label: 'My Programme & Onboarding Steps', keywords: 'programme degree onboarding registration status', section: 'programme' },
  { label: 'Course Registration, Nominal Roll & Deferment', keywords: 'courses units add drop nominal roll report deferment leave transfer', section: 'course-registration' },
  { label: 'Weekly Timetable & Assignments', keywords: 'timetable classes schedule assignment submit', section: 'timetable' },
  { label: 'Class Attendance & QR Check-In', keywords: 'attendance register qr checkin roll percentage', section: 'attendance' },
  { label: 'E-Learning Notes & Lab Manuals', keywords: 'elearning lecture notes videos slides labs lms', section: 'elearning' },
  { label: 'Learning & Communication Suite (Discussions, Classes, Exams, Chat, Alerts)', keywords: 'learning communication discussions forum chat alerts notifications cbt classes', section: 'learning-communication' },
  { label: 'Exams & Assessments Overview', keywords: 'exams assessments overview cats cards summary', section: 'examinations' },
  { label: 'My Assessments (CATs, Quizzes, Midterms)', keywords: 'my assessments cat1 cat2 cat3 midterm practical quiz presentation oral', section: 'exams-assessments' },
  { label: 'Assignments & Coursework Uploads', keywords: 'assignments coursework homework submit upload', section: 'exams-assignments' },
  { label: 'Exam Timetable & Venues', keywords: 'exam timetable schedule hall seat knec cdacc', section: 'exams-timetable' },
  { label: 'Online Exams (CBT Sessions)', keywords: 'online exams cbt computer test timed quiz', section: 'exams-online' },
  { label: 'Practical & Competency Assessments', keywords: 'practical lab cdacc competency evidence checklist', section: 'exams-practical' },
  { label: 'Results, Grades & Transcripts', keywords: 'results grades marks gpa transcript cat score', section: 'exams-results' },
  { label: 'Exam Clearance & Permit', keywords: 'exam clearance card permit 75% attendance fee hold', section: 'exams-clearance' },
  { label: 'Assessment History Archive', keywords: 'assessment history past exams supplementary mock', section: 'exams-history' },
  { label: 'Appeals & Remarking Requests', keywords: 'appeal remarking grade correction attendance missed exam fee waiver', section: 'exams-appeals' },
  { label: 'Certificates & Academic Progress', keywords: 'certificates progress credits gpa standing cdacc knec', section: 'exams-progress' },
  { label: 'Certification Hub, Exam Credits & QR Certificates', keywords: 'certification hub icdl modules exam credits wallet ledger qr certificates', section: 'certification-hub' },
  { label: 'Fees & Payments Overview', keywords: 'fees overview balance progress instalment', section: 'fees-overview' },
  { label: 'Fee Statement & Ledger Export', keywords: 'fee statement charges credits balance csv', section: 'fees-statement' },
  { label: 'Pay Fees (M-Pesa STK & Bank Deposit)', keywords: 'pay fees mpesa stk push paybill bank deposit', section: 'fees-pay' },
  { label: 'Payment History & Transactions', keywords: 'payment history transactions checkout status', section: 'fees-history' },
  { label: 'Official Fee Receipts', keywords: 'receipts download tuition ledger print', section: 'fees-receipts' },
  { label: 'Programme Fee Structure', keywords: 'fee structure schedule tuition lab exam', section: 'fees-structure' },
  { label: 'Payment Plans & Instalments', keywords: 'payment plans instalments schedule due', section: 'fees-plans' },
  { label: 'Financial Clearance Standing', keywords: 'financial clearance threshold registration exam graduation', section: 'fees-clearance' },
  { label: 'Fee Refund Requests', keywords: 'refund request overpayment caution deposit', section: 'fees-refunds' },
  { label: 'Digital Library & Book Holds', keywords: 'library books reserve ebooks pdf loans', section: 'library' },
  { label: 'Industrial Attachment & Logbook', keywords: 'attachment internship logbook intro letter career board', section: 'attachment' },
  { label: 'Campus Events, Tickets, QR Passes & Certificates', keywords: 'events workshops seminars tickets qr pass certificates feedback', section: 'events' },
  { label: 'Campus Clubs, Events & SRC Elections', keywords: 'clubs societies events rsvp src voting elections ballot', section: 'campus-life' },
  { label: 'Digital Student ID Card', keywords: 'id card qr print badge', section: 'student-id' },
  { label: 'Official Documents & Uploaded Verification', keywords: 'documents admission letter handbook statement upload kcse', section: 'documents' },
  { label: 'Helpdesk, Lecturers, Hostels & Welfare', keywords: 'support ticket lecturer message hostel counselling', section: 'support' },
  { label: 'Security, MFA, Dark Mode & Guardian Consent', keywords: 'settings password mfa guardian parent audit theme dark light', section: 'settings' },
  { label: 'My Duties, Events, Properties & Permissions', keywords: 'duties events properties permissions capabilities access scope', section: 'role-capabilities' },
  { label: 'Mobile Student Companion Hub', keywords: 'mobile companion app phone schedule assignments library documents cbt mpesa', section: 'mobile-companion' },
];

export default function StudentDashboard({
  initialSection,
  onSectionPathChange,
  onNavigate,
  onLogout,
  onSwitchPortal,
}: StudentDashboardProps) {
  const ctx = usePortalShellContext();
  const { theme, toggleTheme } = useTheme();
  const authCtx = useContext(AuthContext);
  const {
    profile: liveStudentProfile,
    loading: studentProfileLoading,
    error: studentProfileError,
  } = useStudentMasterProfile(
    authCtx?.user ?? null,
    authCtx?.isAuthenticated ?? false,
    authCtx?.isLoading ?? true
  );
  const isDark = theme === 'dark';
  const [activePage, setActivePage] = useState<StudentPortalSection>(initialSection ?? 'dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileCompanionTab, setMobileCompanionTab] = useState<MobileCompanionTab>('today');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [activeModal, setActiveModal] = useState<'privacy' | 'terms' | 'logout' | null>(null);
  const [activeSecureExamSession, setActiveSecureExamSession] = useState<ExamSession | null>(null);
  const [, setVersionTick] = useState(0);

  const refresh = () => setVersionTick((n) => n + 1);
  const notify = (type: 'ok' | 'err', text: string) => setBanner({ type, text });

  useEffect(() => {
    if (initialSection) {
      setActivePage(initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    return subscribeErpSync(refresh);
  }, []);

  useEffect(() => {
    if (activeModal !== 'privacy' && activeModal !== 'terms' && !mobileSheetOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
        setMobileSheetOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeModal, mobileSheetOpen]);

  const state = studentPortalService.getState();

  if (studentProfileLoading) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#0B1322] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3">
          <GraduationCap size={34} className="mx-auto text-[#1769AA]" />
          <h2 className="text-lg font-bold text-[#102D50] dark:text-white">
            Loading Student Portal
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Verifying your institutional student record...
          </p>
        </div>
      </div>
    );
  }

  if (!liveStudentProfile || studentProfileError) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#0B1322] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-2xl p-6 space-y-4">
          <ShieldCheck size={34} className="text-red-600" />
          <h2 className="text-lg font-bold text-[#102D50] dark:text-white">
            Student Record Verification Required
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {studentProfileError ?? 'Your student record could not be verified.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Your student dashboard will remain unavailable until your institutional account is correctly linked.
          </p>
          <button
            type="button"
            onClick={() => void authCtx?.refreshSession()}
            className="w-full rounded-xl bg-[#102D50] hover:bg-[#1769AA] text-white p-3 font-bold text-sm transition-colors"
          >
            Verify Session Again
          </button>
          <button
            type="button"
            onClick={async () => {
              await authCtx?.signOut().catch(() => {});
              onLogout?.();
            }}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 p-3 font-bold text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const profile = liveStudentProfile;
  const fin = studentPortalService.getFinancialSummary();
  const engState = engagementService.getState();

  const unreadNotifications = engState.notifications.filter((n) => !n.read);
  const pendingAssignments = state.assignments.filter((a) => a.status === 'PENDING');

  const resolveNotificationSection = (category: string, title: string): StudentPortalSection => {
    const t = title.toLowerCase();
    if (category === 'FINANCE' || t.includes('fee') || t.includes('mpesa') || t.includes('receipt')) {
      return 'finance';
    }
    if (category === 'CAREERS' || t.includes('attachment')) {
      return 'attachment';
    }
    if (category === 'WELFARE' || t.includes('hostel') || t.includes('support')) {
      return 'support';
    }
    if (category === 'SECURITY') {
      return 'settings';
    }
    if (t.includes('event') || t.includes('ticket') || t.includes('certificate')) {
      return 'events';
    }
    if (t.includes('exam') || t.includes('cat') || t.includes('practical')) {
      return 'examinations';
    }
    return 'timetable';
  };

  const navigate = (page: StudentPortalSection) => {
    setActivePage(page);
    setSidebarOpen(false);
    setMobileSheetOpen(false);
    setNotificationOpen(false);
    setProfileOpen(false);
    setSearchValue('');
    setMobileSearchOpen(false);
    setBanner(null);
    onSectionPathChange?.(STUDENT_SECTION_PATHS[page]);
    onNavigate?.(page);
  };

  const openMobileCompanion = (tab: MobileCompanionTab) => {
    setMobileCompanionTab(tab);
    navigate('mobile-companion');
  };

  const handleLogoutConfirm = async () => {
    setActiveModal(null);
    if (authCtx) {
      await authCtx.signOut().catch(() => {});
    }
    if (onLogout) {
      onLogout();
      return;
    }
    notify('ok', 'Signed out of student workspace cleanly.');
  };

  const progressWidthClass =
    fin.percentPaid >= 100
      ? 'w-full'
      : fin.percentPaid >= 90
      ? 'w-11/12'
      : fin.percentPaid >= 80
      ? 'w-4/5'
      : fin.percentPaid >= 70
      ? 'w-3/4'
      : fin.percentPaid >= 50
      ? 'w-1/2'
      : 'w-1/4';

  const trimmedQuery = searchValue.trim().toLowerCase();
  const searchMatches: { key: string; label: string; category: string; section: StudentPortalSection }[] =
    trimmedQuery
      ? [
          ...SEARCH_DIRECTORY.filter(
            (item) =>
              item.label.toLowerCase().includes(trimmedQuery) ||
              item.keywords.toLowerCase().includes(trimmedQuery)
          ).map((item) => ({
            key: `dir-${item.section}`,
            label: item.label,
            category: 'Portal Section',
            section: item.section,
          })),
          ...state.units
            .filter(
              (u) =>
                u.code.toLowerCase().includes(trimmedQuery) ||
                u.title.toLowerCase().includes(trimmedQuery) ||
                u.lecturerName.toLowerCase().includes(trimmedQuery)
            )
            .map((u) => ({
              key: `unit-${u.code}`,
              label: `${u.code} — ${u.title}`,
              category: 'Course Unit',
              section: 'course-registration' as StudentPortalSection,
            })),
          ...state.transactions
            .filter(
              (tx) =>
                tx.receiptNumber.toLowerCase().includes(trimmedQuery) ||
                tx.referenceNumber.toLowerCase().includes(trimmedQuery) ||
                tx.description.toLowerCase().includes(trimmedQuery)
            )
            .map((tx) => ({
              key: `tx-${tx.id}`,
              label: `${tx.receiptNumber} · KES ${tx.amount.toLocaleString()}`,
              category: 'Fee Receipt',
              section: 'receipts' as StudentPortalSection,
            })),
          ...state.uploadedDocuments
            .filter(
              (doc) =>
                doc.docType.toLowerCase().includes(trimmedQuery) ||
                doc.fileName.toLowerCase().includes(trimmedQuery)
            )
            .map((doc) => ({
              key: `doc-${doc.id}`,
              label: `${doc.docType} (${doc.fileName})`,
              category: 'Document',
              section: 'documents' as StudentPortalSection,
            })),
        ].slice(0, 7)
      : [];

  const upcomingEvents = [
    {
      day: '14',
      month: 'NOV',
      title: pendingAssignments[0]?.title ?? 'Assignment Deadline – Web Technologies',
      time: pendingAssignments[0]?.dueLabel ?? '11:59 PM',
      location: 'LMS Portal',
      actionSection: 'timetable' as StudentPortalSection,
    },
    {
      day: '19',
      month: 'NOV',
      title: 'Distributed Database Systems Case Study',
      time: '10:00 AM – 5:00 PM',
      location: 'Lecture Hall 102',
      actionSection: 'timetable' as StudentPortalSection,
    },
    {
      day: '24',
      month: 'MAR',
      title: 'CSC 301 Final Examination — Data Structures',
      time: '9:00 AM – 12:00 PM',
      location: 'Exam Room A-1',
      actionSection: 'examinations' as StudentPortalSection,
    },
  ];

  const resources = studentPortalService.getStaticResources();
  const examSummary = studentPortalService.getExamDashboardSummary();

  if (activeSecureExamSession) {
    return (
      <SecureExamPage
        initialSession={activeSecureExamSession}
        onExitPortal={() => {
          setActiveSecureExamSession(null);
          refresh();
        }}
        onStartServerSession={(examId) =>
          startServerSecureExamSession(examId, {
            name: profile.fullName,
            regNo: profile.registrationNumber,
          })
        }
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#0B1322] text-[#102D50] dark:text-slate-100 font-sans flex flex-col transition-colors">
      {/* TOP PORTAL HEADER */}
      <header aria-label="Student primary top navigation" className="sticky top-0 z-40 h-16 px-4 sm:px-6 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            aria-label="Toggle student menu"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-2 rounded-lg text-[#102D50] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-lg bg-[#102D50] text-[#F5EBDD] border-b-2 border-[#B83232] flex items-center justify-center shrink-0 font-extrabold text-sm">
              H
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-[#102D50] dark:text-white tracking-tight truncate">
                HIGHTECH INTERNATIONAL COLLEGE
              </h1>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
                Student Portal
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* MOBILE COMPANION LAUNCHER */}
          <button
            type="button"
            onClick={() => openMobileCompanion('today')}
            className={`hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activePage === 'mobile-companion'
                ? 'bg-[#102D50] text-white border-[#102D50] dark:bg-[#1769AA] dark:border-[#1769AA]'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#102D50] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Smartphone size={14} />
            <span>Companion</span>
          </button>

          {/* MOBILE SEARCH TOGGLE (<768px) */}
          <button
            type="button"
            aria-label={mobileSearchOpen ? 'Close portal search' : 'Open portal search'}
            aria-expanded={mobileSearchOpen}
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setNotificationOpen(false);
              setProfileOpen(false);
            }}
            className="md:hidden min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-[#102D50] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {mobileSearchOpen ? <X size={18} /> : <Search size={18} />}
          </button>

          {/* LIVE PORTAL SEARCH (DESKTOP & TABLET) */}
          <div className="relative hidden md:block">
            <div className="w-64 lg:w-72 h-10 px-3 bg-[#F4F7FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center gap-2 text-slate-600 dark:text-slate-300 focus-within:border-[#1769AA] focus-within:ring-2 focus-within:ring-[#1769AA]/25">
              <Search size={15} className="shrink-0" aria-hidden="true" />
              <input
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchMatches.length > 0) {
                    navigate(searchMatches[0].section);
                  }
                  if (e.key === 'Escape') setSearchValue('');
                }}
                placeholder="Search anything..."
                aria-label="Search student portal"
                className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => setSearchValue('')}
                  aria-label="Clear search query"
                  className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {searchMatches.length > 0 && (
              <div className="absolute top-11 right-0 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg p-1.5 z-50">
                {searchMatches.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => navigate(item.section)}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-[#eef4fd] dark:hover:bg-slate-800 hover:text-[#102D50] dark:hover:text-white rounded-xl flex items-center justify-between gap-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{item.label}</span>
                      <span className="block text-[10px] font-mono text-slate-600 dark:text-slate-300">
                        {item.category}
                      </span>
                    </span>
                    <ArrowRight size={13} className="text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* CAMPUS PORTALS QUICK BUTTON */}
          <button
            type="button"
            onClick={() => ctx?.openSwitcher?.()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-slate-700 text-[#092c60] dark:text-blue-200 text-xs font-bold border border-blue-200 dark:border-slate-700 transition"
            title="Browse all 20 institutional portals"
          >
            <Sparkles size={14} className="text-amber-500" />
            <span>Campus Portals</span>
          </button>

          {/* LIGHT / DARK THEME SWITCHER */}
          <button
            type="button"
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            onClick={toggleTheme}
            className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-[#102D50] dark:text-[#E8B44A] hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* NOTIFICATIONS DROPDOWN */}
          <div className="relative">
            <button
              type="button"
              aria-label="Notifications"
              aria-expanded={notificationOpen}
              aria-haspopup="true"
              onClick={() => {
                setNotificationOpen(!notificationOpen);
                setProfileOpen(false);
              }}
              className="relative w-10 h-10 rounded-xl flex items-center justify-center text-[#102D50] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell size={20} />
              {unreadNotifications.length > 0 && (
                <span
                  key={unreadNotifications.length}
                  className="ht-notif-badge absolute top-1 right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
                >
                  {unreadNotifications.length}
                </span>
              )}
            </button>

            {notificationOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-3 z-50 space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <strong className="text-xs text-slate-900 dark:text-white block">Notifications</strong>
                    <span className="text-[11px] text-slate-600 dark:text-slate-300">
                      {unreadNotifications.length} unread
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      engagementService.markAllRead();
                      refresh();
                    }}
                    className="text-[11px] font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                  >
                    Mark all read
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 scrollview-y pr-1">
                  {engState.notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        engagementService.markNotificationRead(item.id);
                        refresh();
                        navigate(resolveNotificationSection(item.category, item.title));
                      }}
                      className="w-full text-left py-2.5 px-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-xs space-y-0.5"
                    >
                      <strong className={`block ${item.read ? 'text-slate-600 dark:text-slate-300' : 'text-slate-900 dark:text-white'}`}>
                        {item.title}
                      </strong>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{item.message}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* STUDENT PROFILE MENU */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={profileOpen}
              aria-haspopup="true"
              onClick={() => {
                setProfileOpen(!profileOpen);
                setNotificationOpen(false);
              }}
              className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
            >
              <img
                src={studentAvatarUrl}
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="hidden sm:block">
                <strong className="text-xs font-bold text-slate-900 dark:text-white block leading-tight">
                  {profile.fullName}
                </strong>
                <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
                  {profile.registrationNumber}
                </span>
              </div>
              <ChevronDown size={15} className="text-slate-600 dark:text-slate-300 hidden sm:block" aria-hidden="true" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-12 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-1.5 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => navigate('profile')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium"
                >
                  <User size={15} /> My Profile
                </button>
                <button
                  type="button"
                  onClick={() => navigate('student-id')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium"
                >
                  <UserRound size={15} /> Digital ID Card
                </button>
                <button
                  type="button"
                  onClick={() => navigate('appeals')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium"
                >
                  <Scale size={15} /> Academic Appeals
                </button>
                <button
                  type="button"
                  onClick={() => navigate('settings')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium"
                >
                  <Settings size={15} /> Account Settings
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setActiveModal('logout');
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/50 flex items-center gap-2 text-red-700 dark:text-red-400 font-semibold"
                >
                  <LogOut size={15} /> Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* EXPANDABLE MOBILE GLOBAL SEARCH BAR */}
      {mobileSearchOpen && (
        <div className="md:hidden px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 z-30 space-y-2">
          <div className="h-10 px-3 bg-[#F4F7FB] dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl flex items-center gap-2 text-slate-600 dark:text-slate-300 focus-within:border-[#1769AA] focus-within:ring-2 focus-within:ring-[#1769AA]/25">
            <Search size={15} className="shrink-0" aria-hidden="true" />
            <input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchMatches.length > 0) {
                  navigate(searchMatches[0].section);
                }
                if (e.key === 'Escape') {
                  setSearchValue('');
                  setMobileSearchOpen(false);
                }
              }}
              autoFocus
              placeholder="Search anything..."
              aria-label="Search student portal on mobile"
              className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => setSearchValue('')}
                aria-label="Clear mobile search"
                className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                <X size={14} />
              </button>
            )}
          </div>
          {searchMatches.length > 0 && (
            <div className="bg-[#F4F7FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
              {searchMatches.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigate(item.section)}
                  className="w-full text-left px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-700 rounded-lg flex items-center justify-between gap-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{item.label}</span>
                    <span className="block text-[10px] font-mono text-slate-600 dark:text-slate-300">
                      {item.category}
                    </span>
                  </span>
                  <ArrowRight size={13} className="text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <StudentSidebar
          activePage={activePage}
          studentName={profile.fullName}
          registrationNumber={profile.registrationNumber}
          unreadNotificationsCount={unreadNotifications.length}
          pendingAssessmentsCount={examSummary.pendingAssessments}
          sidebarOpen={sidebarOpen}
          sidebarCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onCloseMobile={() => setSidebarOpen(false)}
          onNavigate={navigate}
          onLogoutClick={() => setActiveModal('logout')}
        />

        {/* MAIN VIEWPORT */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 pb-20 lg:pb-6">
          <div className="max-w-[1440px] mx-auto space-y-5">
            {banner && (
              <div
                role={banner.type === 'err' ? 'alert' : 'status'}
                aria-live={banner.type === 'err' ? 'assertive' : 'polite'}
                className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center justify-between gap-3 ${
                  banner.type === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                }`}
              >
                <span>{banner.text}</span>
                <button
                  type="button"
                  onClick={() => setBanner(null)}
                  className="text-xs font-bold opacity-80 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            )}

            {activePage !== 'dashboard' ? (
              activePage === 'college-connect' ? (
                <CollegeConnectPortal displayName={profile.fullName} />
              ) : (
                <StudentSubPages
                  activeSection={activePage}
                  mobileInitialTab={mobileCompanionTab}
                  onBackToDashboard={() => navigate('dashboard')}
                  onNavigate={navigate}
                  onNotify={notify}
                  onRefresh={refresh}
                  onSwitchPortal={onSwitchPortal}
                  onLaunchSecureExam={(session) => {
                    setSidebarOpen(false);
                    setNotificationOpen(false);
                    setProfileOpen(false);
                    setActiveSecureExamSession(session);
                  }}
                />
              )
            ) : (
              <>
                <PortalSeasonalGreeting />

                {/* CAMPUS HERO BANNER */}
                <PortalHeroBanner
                  variant="student"
                  eyebrow={`${profile.registrationNumber} · ${profile.programme}`}
                  title={`Welcome back, ${profile.fullName.split(' ')[0]}`}
                  subtitle={`${profile.campus} · ${profile.academicYear} ${profile.semester} — ${pendingAssignments.length} pending assignment(s) · Nominal Roll: ${state.semesterReported ? 'Reported' : 'Action Required'}`}
                  portalLabel="Student Portal"
                  backgroundImage={campusHeroUrl}
                  imageAlt="HIGHTECH INTERNATIONAL COLLEGE Nairobi Main Campus"
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('programme')}
                        className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#064e3b] transition-colors hover:bg-emerald-50 whitespace-nowrap"
                      >
                        <span>Explore Your Programme</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('finance')}
                        className="inline-flex items-center rounded-xl border border-white/25 bg-white/15 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25 whitespace-nowrap tabular-nums"
                      >
                        Balance: KES {fin.balance.toLocaleString()}
                      </button>
                    </>
                  }
                  footerMeta={
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>{profile.status}</span>
                    </span>
                  }
                />

                {/* 4-COLUMN LIVE STUDENT KPI ROW */}
                <section
                  aria-label="Student key indicators"
                  className="portal-card-stagger hidden sm:grid grid-cols-2 gap-4 xl:grid-cols-4"
                >
                  <PortalMetricTile
                    label="My Courses"
                    value={state.units.length}
                    description="Registered units"
                    icon={BookOpen}
                    tone="blue"
                    onClick={() => navigate('course-registration')}
                  />
                  <PortalMetricTile
                    label="Attendance"
                    value={`${profile.attendanceRate}%`}
                    description={profile.attendanceRate >= 75 ? 'Exam eligible' : 'Below 75% target'}
                    icon={CalendarCheck}
                    tone="teal"
                    onClick={() => navigate('attendance')}
                  />
                  <PortalMetricTile
                    label="Pending Assignments"
                    value={pendingAssignments.length}
                    description="Due soon"
                    icon={ClipboardList}
                    tone="amber"
                    onClick={() => navigate('timetable')}
                  />
                  <PortalMetricTile
                    label="Outstanding Fees"
                    value={`KES ${fin.balance.toLocaleString()}`}
                    description={`${fin.percentPaid}% cleared`}
                    icon={Wallet}
                    tone={fin.balance > 0 ? 'rose' : 'emerald'}
                    onClick={() => navigate('finance')}
                  />
                </section>

                {/* MOBILE-FIRST COMPANION TRACKER RINGS & QUICK HUB (<1024px) */}
                <section aria-label="Mobile companion summary" className="lg:hidden space-y-3">
                  <div className="portal-card-stagger grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openMobileCompanion('today')}
                      className="portal-card min-h-[82px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1769AA]/60 rounded-2xl p-3.5 flex items-center gap-3 text-left shadow-2xs"
                    >
                      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                        <svg viewBox="0 0 36 36" className="w-12 h-12 -rotate-90" aria-hidden="true">
                          <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-slate-200 dark:stroke-slate-800" />
                          <circle
                            cx="18"
                            cy="18"
                            r="15.5"
                            fill="none"
                            strokeWidth="3.5"
                            pathLength={100}
                            strokeDasharray="100"
                            strokeDashoffset={100 - Math.min(100, Math.round(profile.attendanceRate))}
                            strokeLinecap="round"
                            className="stroke-emerald-600 dark:stroke-emerald-400"
                          />
                        </svg>
                        <span className="absolute text-[11px] font-extrabold font-mono text-slate-900 dark:text-white">
                          {profile.attendanceRate}%
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Attendance</span>
                        <strong className="text-xs font-extrabold text-[#102D50] dark:text-white block truncate">
                          {profile.attendanceRate >= 75 ? 'Exam Cleared' : 'Action Needed'}
                        </strong>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openMobileCompanion('alerts-pay')}
                      className="portal-card min-h-[82px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1769AA]/60 rounded-2xl p-3.5 flex items-center gap-3 text-left shadow-2xs"
                    >
                      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                        <svg viewBox="0 0 36 36" className="w-12 h-12 -rotate-90" aria-hidden="true">
                          <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-slate-200 dark:stroke-slate-800" />
                          <circle
                            cx="18"
                            cy="18"
                            r="15.5"
                            fill="none"
                            strokeWidth="3.5"
                            pathLength={100}
                            strokeDasharray="100"
                            strokeDashoffset={100 - Math.min(100, Math.round(fin.percentPaid))}
                            strokeLinecap="round"
                            className="stroke-[#1769AA] dark:stroke-blue-400"
                          />
                        </svg>
                        <span className="absolute text-[11px] font-extrabold font-mono text-slate-900 dark:text-white">
                          {fin.percentPaid}%
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Fees Paid</span>
                        <strong className="text-xs font-extrabold text-[#102D50] dark:text-white block truncate">
                          KES {fin.balance.toLocaleString()}
                        </strong>
                      </div>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(true)}
                    className="w-full min-h-[48px] px-4 py-2.5 bg-[#102D50] hover:bg-[#1769AA] text-white rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-sm"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Smartphone size={16} className="text-[#E8B44A]" />
                      <span>Open Mobile Companion Hub (Learning, Docs, CBT, M-Pesa)</span>
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </section>

                {/* STATUS-AWARE STUDENT READINESS STRIP (ALL 8 LIFECYCLE STATES) */}
                {(() => {
                  const completion = studentPortalService.getProfileCompletion();
                  const effectiveStage: PortalOnboardingStage =
                    profile.status === 'SUSPENDED'
                      ? 'SUSPENDED'
                      : profile.status === 'GRADUATED'
                      ? 'GRADUATED'
                      : state.onboardingStage;

                  const stageMessages: Record<
                    PortalOnboardingStage,
                    { headline: string; ctaLabel?: string; ctaSection?: StudentPortalSection; tone: string }
                  > = {
                    INVITED: {
                      headline:
                        'Portal invitation activated. Complete your personal contacts, Next of Kin, and admission documents to unlock full semester registration.',
                      ctaLabel: 'Start Student Onboarding',
                      ctaSection: 'profile',
                      tone: 'border-blue-300 dark:border-blue-800',
                    },
                    PENDING: {
                      headline:
                        'Student onboarding is pending completion. Review your personal details and upload required KCSE and National ID copies.',
                      ctaLabel: 'Complete Profile & Docs',
                      ctaSection: 'profile',
                      tone: 'border-blue-300 dark:border-blue-800',
                    },
                    INCOMPLETE: {
                      headline: `Saved onboarding draft is ${completion.percent}% complete (${completion.completedCount}/${completion.totalCount} items). Missing: ${
                        completion.missingFields.slice(0, 3).join(', ') || 'Registrar submission'
                      }.`,
                      ctaLabel: 'Resume Saved Draft',
                      ctaSection: 'profile',
                      tone: 'border-amber-300 dark:border-amber-700',
                    },
                    SUBMITTED: {
                      headline:
                        'Your onboarding profile and verification documents have been submitted and are queued for Academic Registrar approval.',
                      ctaLabel: 'Track Verification Status',
                      ctaSection: 'profile',
                      tone: 'border-sky-300 dark:border-sky-800',
                    },
                    RETURNED: {
                      headline:
                        state.onboardingReviewerNote ||
                        'Registrar returned your onboarding submission for correction. Update the highlighted profile or document items and resubmit.',
                      ctaLabel: 'Fix & Resubmit Profile',
                      ctaSection: 'profile',
                      tone: 'border-red-300 dark:border-red-800',
                    },
                    VERIFIED: {
                      headline: !state.semesterReported
                        ? 'Nominal roll reporting is pending for this semester. Confirm attendance to keep exam card eligibility.'
                        : fin.balance > 0
                        ? `Profile verified. Remaining fee balance of KES ${fin.balance.toLocaleString()} must be cleared before final KNEC/CDACC examination sitting.`
                        : 'Academic identity, fee clearance, and semester unit registration are verified.',
                      tone: 'border-slate-200 dark:border-slate-800',
                    },
                    SUSPENDED: {
                      headline:
                        state.onboardingReviewerNote ||
                        'Portal academic services are currently restricted due to administrative or disciplinary hold. Contact the Dean of Students or Registrar.',
                      ctaLabel: 'Contact Student Support',
                      ctaSection: 'support',
                      tone: 'border-red-400 dark:border-red-700',
                    },
                    GRADUATED: {
                      headline:
                        'Programme requirements completed (Alumni standing). You retain read-only access to official transcripts, certificates, and fee receipts.',
                      ctaLabel: 'Download Transcripts & Clearance',
                      ctaSection: 'results',
                      tone: 'border-emerald-300 dark:border-emerald-800',
                    },
                  };

                  const info = stageMessages[effectiveStage];
                  const showStrip =
                    effectiveStage !== 'VERIFIED' ||
                    profile.status !== 'ACTIVE' ||
                    !state.semesterReported ||
                    fin.balance > 0;

                  if (!showStrip) return null;

                  return (
                    <section
                      aria-label="Student readiness status"
                      className={`bg-white dark:bg-slate-900 border ${info.tone} rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs`}
                    >
                      <div className="space-y-0.5">
                        <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                          PORTAL READINESS · ONBOARDING: {effectiveStage} · STANDING: {profile.status}
                        </p>
                        <p className="text-slate-700 dark:text-slate-200">{info.headline}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {info.ctaLabel && info.ctaSection && (
                          <button
                            type="button"
                            onClick={() => navigate(info.ctaSection!)}
                            className="px-3.5 py-2 bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold rounded-xl whitespace-nowrap"
                          >
                            {info.ctaLabel}
                          </button>
                        )}
                        {effectiveStage === 'VERIFIED' && !state.semesterReported && (
                          <button
                            type="button"
                            onClick={() => navigate('course-registration')}
                            className="px-3.5 py-2 bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold rounded-xl whitespace-nowrap"
                          >
                            Report &amp; Register Units
                          </button>
                        )}
                        {effectiveStage !== 'SUSPENDED' &&
                          effectiveStage !== 'GRADUATED' &&
                          fin.balance > 0 && (
                            <button
                              type="button"
                              onClick={() => navigate('finance')}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl whitespace-nowrap"
                            >
                              Settle via M-Pesa
                            </button>
                          )}
                      </div>
                    </section>
                  );
                })()}

                {/* FREQUENT STUDENT OPERATIONS QUICK ACTION TOOLBAR */}
                <StudentQuickActionToolbar
                  studentId={profile.id}
                  registrationNumber={profile.registrationNumber}
                  feeBalance={fin.balance}
                  onNavigate={navigate}
                  onNotify={notify}
                />

                {/* MOCKUP-INSPIRED 3-COLUMN STUDENT BENTO: QUICK LINKS · NEXT ASSESSMENT · ANNOUNCEMENTS */}
                {(() => {
                  const nextAssessment = state.assessments.find(
                    (a) =>
                      a.status === 'Pending' ||
                      a.status === 'In progress' ||
                      a.status === 'Upcoming'
                  );
                  const nextAssignment = pendingAssignments[0];
                  const quickTiles: Array<{
                    label: string;
                    icon: React.ComponentType<{ size?: number; className?: string }>;
                    tone: 'blue' | 'sky' | 'emerald' | 'teal' | 'amber' | 'rose' | 'indigo';
                    page: StudentPortalSection;
                  }> = [
                    { label: 'My Courses', icon: BookOpen, tone: 'blue', page: 'course-registration' },
                    { label: 'Timetable', icon: CalendarDays, tone: 'sky', page: 'timetable' },
                    { label: 'Assignments', icon: ClipboardList, tone: 'amber', page: 'elearning' },
                    { label: 'Results', icon: BarChart3, tone: 'indigo', page: 'results' },
                    { label: 'Fees & Pay', icon: CreditCard, tone: 'rose', page: 'fees-pay' },
                    { label: 'My Docs', icon: FileText, tone: 'teal', page: 'documents' },
                    { label: 'Library', icon: BookMarked, tone: 'emerald', page: 'library' },
                    { label: 'Support', icon: Headphones, tone: 'blue', page: 'support' },
                  ];

                  return (
                    <section
                      aria-label="Student quick links, next assessment, and announcements"
                      className="grid grid-cols-1 gap-5 items-stretch xl:grid-cols-3"
                    >
                      {/* Quick Links */}
                      <div className="portal-panel flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
                            Quick Links
                          </h2>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {QUICK_ACTIONS.length + 2} shortcuts
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {quickTiles.map((tile) => (
                            <PortalQuickTile
                              key={tile.label}
                              label={tile.label}
                              icon={tile.icon}
                              tone={tile.tone}
                              onClick={() => navigate(tile.page)}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Next Assessment */}
                      <div className="portal-panel flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
                            Next Assessment
                          </h2>
                          <button
                            type="button"
                            onClick={() => navigate('examinations')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline dark:text-blue-400 whitespace-nowrap"
                          >
                            <span>View All</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        </div>

                        {nextAssessment ? (
                          <div className="flex flex-1 flex-col justify-between gap-4 rounded-xl border border-blue-100 bg-[#f4f8ff] p-4 dark:border-blue-900/50 dark:bg-blue-950/30">
                            <div className="space-y-2.5">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1769AA] dark:text-blue-400">
                                {nextAssessment.status}
                              </p>
                              <h3 className="text-sm font-extrabold leading-snug text-[#102D50] dark:text-white">
                                {nextAssessment.title}
                              </h3>
                              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                                <p className="flex items-center gap-2 font-mono tabular-nums">
                                  <CalendarDays size={14} className="shrink-0 text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
                                  <span>{nextAssessment.deadline}</span>
                                </p>
                                <p className="flex items-center gap-2">
                                  <MapPin size={14} className="shrink-0 text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
                                  <span className="truncate">{nextAssessment.venue}</span>
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => navigate('examinations')}
                              className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#102D50] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1769AA] dark:bg-[#047857] dark:hover:bg-[#059669]"
                            >
                              <span>View Details</span>
                              <ArrowRight size={13} aria-hidden="true" />
                            </button>
                          </div>
                        ) : nextAssignment ? (
                          <div className="flex flex-1 flex-col justify-between gap-4 rounded-xl border border-amber-100 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/25">
                            <div className="space-y-2">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                Pending Assignment
                              </p>
                              <h3 className="text-sm font-extrabold leading-snug text-[#102D50] dark:text-white">
                                {nextAssignment.title}
                              </h3>
                              <p className="flex items-center gap-2 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                                <Clock size={14} className="shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                                <span>{nextAssignment.dueLabel}</span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => navigate('timetable')}
                              className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#102D50] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1769AA]"
                            >
                              <span>Open Assignment</span>
                              <ArrowRight size={13} aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300">
                              <CheckCircle2 size={18} aria-hidden="true" />
                            </span>
                            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                              No upcoming assessments scheduled right now.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Announcements */}
                      <div className="portal-panel flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <h2 className="text-sm font-bold text-[#102D50] dark:text-white">
                            Announcements
                          </h2>
                          <button
                            type="button"
                            onClick={() => navigate('notifications')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769AA] hover:underline dark:text-blue-400 whitespace-nowrap"
                          >
                            <span>View All</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        </div>

                        {engState.notifications.length === 0 ? (
                          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              <Bell size={18} aria-hidden="true" />
                            </span>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              No announcements posted yet.
                            </p>
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {engState.notifications.slice(0, 4).map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  engagementService.markNotificationRead(item.id);
                                  refresh();
                                  navigate(resolveNotificationSection(item.category, item.title));
                                }}
                                className="flex w-full items-start gap-3 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:opacity-85"
                              >
                                <span
                                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                    item.read
                                      ? 'bg-slate-300 dark:bg-slate-600'
                                      : 'bg-[#059669]'
                                  }`}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0 flex-1">
                                  <p
                                    className={`truncate text-xs font-bold ${
                                      item.read
                                        ? 'text-slate-600 dark:text-slate-300'
                                        : 'text-[#102D50] dark:text-white'
                                    }`}
                                  >
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                    {new Date(item.createdAt).toLocaleDateString()}
                                  </p>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </section>
                  );
                })()}

                {/* MAIN 2-COLUMN DASHBOARD GRID */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                  {/* LEFT 2 COLUMNS */}
                  <div className="lg:col-span-2 space-y-6">
                    {/* ACADEMIC OVERVIEW (UNIFIED FLAT ARCHITECTURAL SURFACE) */}
                    <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200/75 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <BarChart3 size={18} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-semibold">Your Academic Overview</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('exams-progress')}
                          className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          View Details <ArrowRight size={13} />
                        </button>
                      </div>

                      <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                            Current Programme
                          </span>
                          <strong className="text-sm font-semibold text-[#102D50] dark:text-white">
                            {profile.programme}
                          </strong>
                        </div>
                        <div className="flex items-center gap-5 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          <div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-sans">
                              Academic Year
                            </span>
                            <strong className="text-[#102D50] dark:text-white">
                              {profile.academicYear}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-sans">
                              Current Term
                            </span>
                            <strong className="text-[#102D50] dark:text-white font-sans">
                              {profile.semester}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-slate-800">
                        <div className="p-4 sm:p-5">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                            Registered Units
                          </span>
                          <strong className="text-2xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums mt-1 block">
                            {state.units.length}
                          </strong>
                        </div>
                        <div className="p-4 sm:p-5">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                            Attendance Rate
                          </span>
                          <strong className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1 block">
                            {profile.attendanceRate}%
                          </strong>
                        </div>
                        <div className="p-4 sm:p-5">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                            Cumulative GPA
                          </span>
                          <strong className="text-2xl font-bold text-[#1769AA] dark:text-blue-400 font-mono tabular-nums mt-1 block">
                            {profile.gpa.toFixed(2)}
                          </strong>
                        </div>
                      </div>
                    </section>

                    {/* INTERACTIVE ATTENDANCE & ACADEMIC PERFORMANCE CHARTS */}
                    <StudentAnalyticsRow
                      units={state.units}
                      gpa={profile.gpa}
                      attendanceRate={profile.attendanceRate}
                      onNavigateResults={() => navigate('results')}
                      onNavigateAttendance={() => navigate('attendance')}
                    />

                    {/* STUDENT ASSIGNED TASK CENTRE SUMMARY */}
                    <StudentTaskSummary />

                    {/* REFER & GROW STUDENT AMBASSADOR WIDGET */}
                    <StudentReferralWidget onOpenRefer={() => navigate('apply-refer')} />

                    {/* TODAY'S TIMETABLE & RECENT EXAM RESULTS */}
                    <div className="portal-card-stagger grid grid-cols-1 md:grid-cols-2 gap-5">
                      <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                            <Clock size={18} className="text-[#1769AA] dark:text-blue-400" />
                            <h3 className="text-sm font-extrabold">Weekly Classes Snapshot</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('timetable')}
                            className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                          >
                            Timetable
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          {state.units.slice(0, 4).map((u) => (
                            <div key={u.code} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                                  {u.day} · {u.time}
                                </p>
                                <strong className="text-slate-900 dark:text-slate-100 block truncate">
                                  {u.code} — {u.title}
                                </strong>
                              </div>
                              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
                                {u.room}
                              </span>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                            <FileCheck2 size={18} className="text-[#1769AA] dark:text-blue-400" />
                            <h3 className="text-sm font-extrabold">Recent Exam Results</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('results')}
                            className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                          >
                            Full Transcript
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          {state.units.slice(0, 4).map((u) => (
                            <div key={u.code} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <strong className="text-slate-900 dark:text-slate-100 block truncate">
                                  {u.title}
                                </strong>
                                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                  {u.code} · {u.credits} Credits
                                </span>
                              </div>
                              <div className="text-right font-mono tabular-nums shrink-0">
                                <strong className="text-[#102D50] dark:text-white block">
                                  {u.score ?? '-'}%
                                </strong>
                                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                  Grade {u.grade ?? 'IP'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>

                    {/* UPCOMING EVENTS & PENDING ASSIGNMENTS */}
                    <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <CalendarDays size={20} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-extrabold">Upcoming Deadlines &amp; Examinations</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('calendar')}
                          className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          View Calendar <ArrowRight size={14} />
                        </button>
                      </div>

                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {upcomingEvents.map((ev) => (
                          <button
                            key={ev.title}
                            type="button"
                            onClick={() => navigate(ev.actionSection)}
                            className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/60 rounded-xl px-1.5 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-11 rounded-xl bg-[#e6f0ff] dark:bg-blue-950/70 text-[#102D50] dark:text-blue-300 flex flex-col items-center justify-center shrink-0">
                                <span className="text-[9px] font-extrabold">{ev.month}</span>
                                <strong className="text-base font-extrabold leading-none font-mono tabular-nums">
                                  {ev.day}
                                </strong>
                              </div>
                              <div className="min-w-0">
                                <strong className="text-xs font-bold text-slate-900 dark:text-slate-100 block truncate">
                                  {ev.title}
                                </strong>
                                <span className="text-[11px] text-slate-600 dark:text-slate-300 inline-flex items-center gap-3 mt-0.5">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock size={12} /> {ev.time}
                                  </span>
                                  <span className="hidden sm:inline-flex items-center gap-1">
                                    <MapPin size={12} /> {ev.location}
                                  </span>
                                </span>
                              </div>
                            </div>
                            <ArrowRight size={14} className="text-slate-600 dark:text-slate-300 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </section>

                    {/* STUDENT SERVICES SHORTCUTS (FLAT HAIRLINE GRID) */}
                    <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200/75 dark:border-slate-800 flex items-center justify-between gap-2 text-[#102D50] dark:text-white">
                        <div className="flex items-center gap-2">
                          <Wallet size={18} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-semibold">Student Services</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('role-capabilities')}
                          className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          <ShieldCheck size={14} /> My Duties &amp; Access
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y divide-slate-200/70 dark:divide-slate-800">
                        <button
                          type="button"
                          onClick={() => navigate('documents')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <FileText size={18} className="text-[#1769AA] dark:text-blue-400" /> My Documents
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('receipts')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <Download size={18} className="text-[#1769AA] dark:text-blue-400" /> Fee Receipts
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('student-id')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <UserRound size={18} className="text-[#1769AA] dark:text-blue-400" /> Student ID Card
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('attendance')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <UserCheck size={18} className="text-[#1769AA] dark:text-blue-400" /> QR Attendance
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('elearning')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <Laptop size={18} className="text-[#1769AA] dark:text-blue-400" /> E-Learning Notes
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('exams-appeals')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <Scale size={18} className="text-[#1769AA] dark:text-blue-400" /> Academic Appeals
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('exams-clearance')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <FileCheck2 size={18} className="text-[#1769AA] dark:text-blue-400" /> Clearance Form
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('campus-life')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <Users size={18} className="text-[#1769AA] dark:text-blue-400" /> Clubs &amp; Voting
                        </button>
                      </div>
                    </section>
                  </div>

                  {/* RIGHT COLUMN */}
                  <div className="portal-card-stagger space-y-5">
                    {/* LIVE NOTIFICATIONS */}
                    <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <Bell size={19} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-extrabold">Notifications</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('notifications')}
                          className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          View All <ArrowRight size={14} />
                        </button>
                      </div>

                      <ScrollView
                        direction="vertical"
                        maxHeight="max-h-72"
                        showEdgeFades
                        ariaLabel="Student notifications scrollview"
                      >
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 pr-1.5">
                          {engState.notifications.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                engagementService.markNotificationRead(item.id);
                                refresh();
                                navigate(resolveNotificationSection(item.category, item.title));
                              }}
                              className={`w-full py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg px-2 transition-colors ${
                                item.read ? 'bg-slate-50/60 dark:bg-slate-800/35' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                                <span className="font-semibold">{item.category}</span>
                                <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                              </div>
                              <strong className={`text-xs font-bold block mt-0.5 ${item.read ? 'text-slate-700 dark:text-slate-200' : 'text-slate-900 dark:text-white'}`}>
                                {item.title}
                              </strong>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                                {item.message}
                              </p>
                            </button>
                          ))}
                        </div>
                      </ScrollView>

                      <button
                        type="button"
                        onClick={() => {
                          engagementService.markAllRead();
                          refresh();
                        }}
                        className="w-full py-1.5 text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                      >
                        Mark all notifications as read
                      </button>
                    </section>

                    {/* LIVE FEE SUMMARY */}
                    <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <CreditCard size={19} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-extrabold">Fee Summary</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('finance')}
                          className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                        >
                          Details
                        </button>
                      </div>

                      <div className="pt-1 pb-2 border-y border-slate-200/75 dark:border-slate-800 space-y-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                          Outstanding Balance
                        </span>
                        <strong className="text-2xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums block">
                          KES {fin.balance.toLocaleString()}.00
                        </strong>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-mono tabular-nums">
                          {state.transactions.length} Verified Receipt(s) · Billed KES {fin.totalBilled.toLocaleString()}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-400">Fee clearance progress</span>
                          <strong className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                            {fin.percentPaid}%
                          </strong>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-emerald-600 transition-all duration-300 ${progressWidthClass}`}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigate('finance')}
                        className="w-full py-2.5 px-4 bg-[#1769AA] hover:bg-[#12568E] text-white text-xs font-semibold rounded-lg flex items-center justify-between transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <CreditCard size={15} /> Make a Payment (M-Pesa)
                        </span>
                        <ArrowRight size={14} />
                      </button>
                    </section>

                    {/* RECENT ACTIVITIES AUDIT FEED */}
                    <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-xl p-5 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200/75 dark:border-slate-800">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <Activity size={17} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-semibold">Recent Activity</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('settings')}
                          className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                        >
                          Audit Log
                        </button>
                      </div>
                      <div className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                        {state.auditLog.slice(0, 4).map((ev) => (
                          <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                            <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-[#1769AA] dark:text-blue-400">{ev.module}</span>
                              <span className="tabular-nums">{new Date(ev.timestampIso).toLocaleTimeString()}</span>
                            </div>
                            <p className="font-medium text-slate-800 dark:text-slate-100 line-clamp-1">
                              {ev.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* INNOVATION HUB PROMO BANNER */}
                    <section className="portal-panel relative min-h-[168px] rounded-2xl overflow-hidden text-white p-5 flex items-center bg-[#073b83]">
                      <img
                        src={libraryPromoUrl}
                        alt="HIGHTECH INTERNATIONAL COLLEGE Innovation Hub"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#042868]/95 via-[#053e85]/85 to-[#042d64]/35" />
                      <div className="relative z-10 space-y-2">
                        <span className="text-[10px] font-extrabold tracking-widest text-[#E8B44A]">
                          LEARN • INNOVATE • EXCEL
                        </span>
                        <h3 className="text-lg font-extrabold leading-snug">
                          Build Your Future with <span className="text-[#E8B44A]">HIGHTECH INTERNATIONAL COLLEGE</span>
                        </h3>
                        <p className="text-[11px] text-blue-100">
                          Explore labs, exam cards &amp; campus facilities ({resources.exams.length} scheduled exams).
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate('college-information')}
                          className="px-3.5 py-1.5 bg-[#E8B44A] hover:bg-[#f2c361] text-[#102D50] text-xs font-extrabold rounded-xl inline-flex items-center gap-1.5"
                        >
                          Learn More <ArrowRight size={14} />
                        </button>
                      </div>
                    </section>

                    {/* SUPPORT CARD */}
                    <section className="portal-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1769AA]/50 rounded-2xl p-4 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#e8f2ff] dark:bg-blue-950/60 text-[#1769AA] dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Headphones size={20} />
                      </div>
                      <div className="space-y-1">
                        <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                          Student Support Centre
                        </strong>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Need help with exams, hostels, or fees?
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate('support')}
                          className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          Get Help <ArrowRight size={13} />
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              </>
            )}

            {/* CLEAN PORTAL FOOTER */}
            <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
              <div>
                <strong className="text-[#102D50] dark:text-white block">HIGHTECH INTERNATIONAL COLLEGE</strong>
                <span className="text-[11px]">Learn • Innovate • Excel</span>
              </div>
              <p className="text-[11px]">
                © {new Date().getFullYear()} HIGHTECH INTERNATIONAL COLLEGE. All rights reserved.
              </p>
              <div className="flex items-center gap-4 text-[11px]">
                <button
                  type="button"
                  onClick={() => setActiveModal('privacy')}
                  className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
                >
                  Privacy
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('terms')}
                  className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
                >
                  Terms
                </button>
                <button
                  type="button"
                  onClick={() => navigate('support')}
                  className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
                >
                  Help Centre
                </button>
              </div>
            </footer>
          </div>
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR (THUMB-ZONE ERGONOMIC) */}
      <nav
        aria-label="Mobile student navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1.5 grid grid-cols-5 items-center no-print"
      >
        <button
          type="button"
          aria-current={activePage === 'dashboard' ? 'page' : undefined}
          onClick={() => navigate('dashboard')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            activePage === 'dashboard'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Home size={19} />
          <span>Home</span>
        </button>
        <button
          type="button"
          aria-current={activePage === 'mobile-companion' ? 'page' : undefined}
          onClick={() => openMobileCompanion('today')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            activePage === 'mobile-companion'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Smartphone size={19} />
          <span>Companion</span>
        </button>
        <button
          type="button"
          aria-current={activePage === 'finance' ? 'page' : undefined}
          onClick={() => navigate('finance')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            activePage === 'finance'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <CreditCard size={19} />
          <span>M-Pesa</span>
        </button>
        <button
          type="button"
          aria-current={activePage === 'notifications' ? 'page' : undefined}
          onClick={() => navigate('notifications')}
          className={`relative min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            activePage === 'notifications'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Bell size={19} />
          {unreadNotifications.length > 0 && (
            <span
              key={unreadNotifications.length}
              className="ht-notif-badge absolute top-1.5 right-3 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums"
            >
              {unreadNotifications.length}
            </span>
          )}
          <span>Alerts</span>
        </button>
        <button
          type="button"
          aria-expanded={mobileSheetOpen}
          onClick={() => setMobileSheetOpen(true)}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            mobileSheetOpen
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Menu size={19} />
          <span>Hub</span>
        </button>
      </nav>

      {/* PHASE 5 MOBILE QUICK ACTION BOTTOM SHEET */}
      {mobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile student companion quick hub"
        >
          <div className="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-6 space-y-4 shadow-2xl max-h-[82vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            <div className="flex items-center justify-between gap-2">
              <div>
                <strong className="text-sm font-extrabold text-[#102D50] dark:text-white block">
                  Student Mobile Quick Hub
                </strong>
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  Direct thumb access to all Phase 5 student workflows
                </span>
              </div>
              <button
                type="button"
                aria-label="Close mobile hub"
                onClick={() => setMobileSheetOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'Today & QR Check-In', icon: CalendarDays, action: () => openMobileCompanion('today') },
                { label: 'Learning & Library', icon: BookOpen, action: () => openMobileCompanion('learning') },
                { label: 'Assignments Upload', icon: UploadCloud, action: () => openMobileCompanion('assignments') },
                { label: 'Document Centre', icon: FileText, action: () => openMobileCompanion('documents') },
                { label: 'Assessments & CBT', icon: FileCheck2, action: () => openMobileCompanion('assessments') },
                { label: 'Student Support', icon: Headphones, action: () => openMobileCompanion('support') },
                { label: 'Alerts & M-Pesa Pay', icon: CreditCard, action: () => openMobileCompanion('alerts-pay') },
                { label: 'Campus Events & QR', icon: CalendarCheck, action: () => openMobileCompanion('events') },
                { label: 'Digital Student ID', icon: UserRound, action: () => navigate('student-id') },
              ].map((tile) => {
                const Icon = tile.icon;
                return (
                  <button
                    key={tile.label}
                    type="button"
                    onClick={tile.action}
                    className="min-h-[54px] p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left flex items-center gap-2.5 font-bold text-[#102D50] dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-slate-700"
                  >
                    <Icon size={18} className="text-[#1769AA] dark:text-blue-400 shrink-0" />
                    <span className="truncate">{tile.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false);
                setSidebarOpen(true);
              }}
              className="w-full min-h-[48px] bg-[#102D50] hover:bg-[#1769AA] text-white font-bold text-xs rounded-2xl flex items-center justify-center gap-2"
            >
              <Menu size={16} /> Open Full Portal Directory
            </button>
          </div>
        </div>
      )}

      {/* FLOATING GROUNDED STUDENT ASSISTANT */}
      <StudentAssistantWidget onNavigate={navigate} />

      {/* LOGOUT CONFIRMATION DIALOG */}
      <PortalConfirmDialog
        isOpen={activeModal === 'logout'}
        title="Sign Out of Student Portal"
        message={`Are you sure you want to sign out of ${profile.fullName}'s student portal (${profile.registrationNumber})?`}
        confirmLabel="Confirm Log Out"
        cancelLabel="Stay Signed In"
        onConfirm={handleLogoutConfirm}
        onCancel={() => setActiveModal(null)}
      />

      {/* PRIVACY / TERMS MODAL */}
      {(activeModal === 'privacy' || activeModal === 'terms') && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-legal-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3
                id="student-legal-modal-title"
                className="text-base font-bold text-[#102D50] dark:text-white"
              >
                {activeModal === 'privacy'
                  ? 'Student Data Privacy Policy'
                  : 'Portal Academic & Integrity Terms'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeModal === 'privacy'
                ? 'HIGHTECH INTERNATIONAL COLLEGE processes student academic, fee, and biometric/QR attendance records in strict compliance with the Kenya Data Protection Act (2019). Guardian portal sharing requires explicit student consent and may be revoked at any time in Settings.'
                : 'Students have read-only access to Registrar-approved examination marks and verified M-Pesa fee receipts. Final examination hall entry requires at least 75% unit attendance and 100% semester fee clearance.'}
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#102D50] hover:bg-[#1769AA] rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
