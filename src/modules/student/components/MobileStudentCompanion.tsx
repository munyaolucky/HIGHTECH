import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  Headphones,
  Laptop,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  UploadCloud,
} from 'lucide-react';
import { AuthContext } from '../../../auth/AuthProvider';
import { Phase4ModuleSkeleton } from '../../../components/ui/PortalUI';
import { downloadStudentDocument } from '../../../lib/download';
import type { StudentPortalSection } from '../../../types/studentPortal';
import type { SupportTicketCategory } from '../../../types/aiSupportCentre';
import { getMyRegisteredUnits } from '../services/studentAcademicApi';
import StudentEventsPanel from './StudentEventsPanel';

export type MobileCompanionTab =
  | 'today'
  | 'learning'
  | 'assignments'
  | 'documents'
  | 'assessments'
  | 'events'
  | 'support'
  | 'alerts-pay';

interface MobileStudentCompanionProps {
  headerBlock: React.ReactNode;
  initialTab?: MobileCompanionTab;
  onNavigate: (section: StudentPortalSection) => void;
  onNotify: (type: 'ok' | 'err', message: string) => void;
  onRefresh: () => void;
  onSwitchPortal?: (role: string) => void;
}

const WEEK_DAYS = [
  { key: 'Monday', short: 'MON' },
  { key: 'Tuesday', short: 'TUE' },
  { key: 'Wednesday', short: 'WED' },
  { key: 'Thursday', short: 'THU' },
  { key: 'Friday', short: 'FRI' },
];

const COMPANION_TABS: {
  id: MobileCompanionTab;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}[] = [
  { id: 'today', label: 'Today', icon: CalendarDays },
  { id: 'learning', label: 'Learn & Library', icon: BookOpen },
  { id: 'assignments', label: 'Assignments', icon: UploadCloud },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'assessments', label: 'Assessments', icon: FileCheck2 },
  { id: 'events', label: 'Events & QR', icon: CalendarDays },
  { id: 'support', label: 'Support', icon: Headphones },
  { id: 'alerts-pay', label: 'Alerts & Pay', icon: CreditCard },
];

function RingStat({
  percent,
  label,
  valueText,
  strokeClass,
  caption,
}: {
  percent: number;
  label: string;
  valueText: string;
  strokeClass: string;
  caption: string;
}) {
  const safePercent = Math.max(0, Math.min(100, Math.round(percent)));
  const dashOffset = 100 - safePercent;
  return (
    <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
      <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            strokeWidth="3.2"
            className="stroke-slate-200 dark:stroke-slate-800"
          />
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            strokeWidth="3.2"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className={strokeClass}
          />
        </svg>
        <span className="absolute text-xs font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
          {safePercent}%
        </span>
      </div>
      <div className="min-w-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
          {label}
        </span>
        <strong className="text-base font-extrabold text-[var(--text-primary)] block truncate">
          {valueText}
        </strong>
        <span className="text-[11px] text-slate-600 dark:text-slate-300 block truncate">
          {caption}
        </span>
      </div>
    </div>
  );
}

interface LiveNotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  readAt: string | null;
}

export default function MobileStudentCompanion({
  headerBlock,
  initialTab = 'today',
  onNavigate,
  onNotify,
  onRefresh,
  onSwitchPortal,
}: MobileStudentCompanionProps) {
  const authUser = useContext(AuthContext)?.user ?? null;
  const [activeTab, setActiveTab] = useState<MobileCompanionTab>(initialTab);
  const [loading, setLoading] = useState(() => typeof window !== 'undefined');

  const [studentInfo, setStudentInfo] = useState({
    fullName: authUser?.fullName ?? '',
    regNo: authUser?.registrationNumber ?? '',
    programme: '',
    campus: '',
    status: '',
    email: authUser?.email ?? '',
    phone: '',
  });
  const [feeSummary, setFeeSummary] = useState({
    totalFees: 0,
    totalPaid: 0,
    balance: 0,
    percentPaid: 0,
    examCleared: false,
  });
  const [payments, setPayments] = useState<
    { id: string; receiptNumber: string; amount: number }[]
  >([]);
  const [progressStats, setProgressStats] = useState({
    gpa: 0,
    attendanceRatePct: 0,
    registeredUnitsCount: 0,
  });
  const [unitsList, setUnitsList] = useState<{ code: string; title: string }[]>([]);
  const [timetableSlots, setTimetableSlots] = useState<
    { id: string; unitCode: string; unitTitle: string; dayOfWeek: string; startTime: string; endTime: string; roomName: string }[]
  >([]);
  const [assessments, setAssessments] = useState<
    { id: string; unitCode: string; title: string; kind: string; durationMinutes: number | null; status: string; endsAt: string | null }[]
  >([]);
  const [examTimetable, setExamTimetable] = useState<
    { id: string; moduleCode: string; examBody: string; title: string; scheduledDate: string; startTime: string; room: string }[]
  >([]);
  const [books, setBooks] = useState<
    { id: string; barcode: string; title: string; author: string; category: string; availableCopies: number }[]
  >([]);
  const [myLoansCount, setMyLoansCount] = useState(0);
  const [reservedBarcodes, setReservedBarcodes] = useState<string[]>([]);
  const [elearningDocs, setElearningDocs] = useState<
    { id: string; title: string; courseOrClass?: string; ownerName?: string; fileName?: string }[]
  >([]);
  const [uploadedDocs, setUploadedDocs] = useState<
    { id: string; title: string; category: string; status: string }[]
  >([]);
  const [myTickets, setMyTickets] = useState<
    { id: string; ticketRef: string; status: string; subject: string; description: string }[]
  >([]);
  const [notifications, setNotifications] = useState<LiveNotificationItem[]>([]);

  // Today & QR Check-in
  const [selectedDay, setSelectedDay] = useState<string>('Monday');
  const [qrUnit, setQrUnit] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [qrBusy, setQrBusy] = useState(false);

  // Learning & Library
  const [libraryQuery, setLibraryQuery] = useState('');
  const [reservingBarcode, setReservingBarcode] = useState<string | null>(null);

  // Assignments
  const [expandedAssignmentId, setExpandedAssignmentId] = useState<string | null>(null);
  const [assignmentNote, setAssignmentNote] = useState('');
  const [assignmentFile, setAssignmentFile] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    contentBase64?: string;
  } | null>(null);
  const [submittingAssignment, setSubmittingAssignment] = useState(false);

  // Documents upload
  const [docType, setDocType] = useState('ADMISSION_LETTER');
  const [docFile, setDocFile] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    contentBase64?: string;
  } | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Support
  const [supportCategory, setSupportCategory] = useState<SupportTicketCategory>('PORTAL_TECH');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportDesc, setSupportDesc] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Notifications & M-Pesa
  const [alertsFilter, setAlertsFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [mpesaAmount, setMpesaAmount] = useState('');
  const [mpesaBusy, setMpesaBusy] = useState(false);

  const loadCompanionData = useCallback(async () => {
    if (typeof fetch !== 'function') {
      setLoading(false);
      return;
    }
    try {
      const [
        sisRes,
        feeRes,
        paymentsRes,
        progRes,
        ttRes,
        asmRes,
        exTtRes,
        unitsData,
        libRes,
        docsRes,
        supRes,
        notifRes,
      ] = await Promise.all([
        fetch('/api/sis/students/me', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/student/fees/overview', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/student/fees/payments', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/student/academic/progress', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/student/academic/timetable', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/student/academic/assessments', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/student/academic/exam-timetable', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        getMyRegisteredUnits().catch(() => null),
        fetch('/api/library/state', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/documents?pageSize=50', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/support/state', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/notifications', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      const sisProfile = sisRes?.data?.profile;
      const phone = String(sisProfile?.phoneNumber ?? '');
      setStudentInfo({
        fullName: String(
          sisProfile?.fullName ?? unitsData?.student?.fullName ?? authUser?.fullName ?? ''
        ),
        regNo: String(
          sisProfile?.registrationNumber ??
            unitsData?.student?.registrationNumber ??
            authUser?.registrationNumber ??
            ''
        ),
        programme: String(sisProfile?.programmeName ?? unitsData?.student?.programmeName ?? ''),
        campus: String(sisProfile?.campusName ?? unitsData?.student?.campusName ?? ''),
        status: String(sisProfile?.status ?? unitsData?.student?.studentStatus ?? 'ACTIVE'),
        email: String(sisProfile?.email ?? authUser?.email ?? ''),
        phone,
      });
      if (phone) {
        setMpesaPhone((prev) => prev || phone);
      }

      const feeData = feeRes?.data ?? {};
      const bal = Number(feeData.outstandingBalance ?? 0);
      setFeeSummary({
        totalFees: Number(feeData.totalFees ?? 0),
        totalPaid: Number(feeData.totalPaid ?? 0),
        balance: bal,
        percentPaid: Number(feeData.progressPercent ?? 0),
        examCleared:
          String(feeData.clearanceStatus?.exam ?? '').toUpperCase() === 'CLEARED' || bal === 0,
      });
      setMpesaAmount((prev) => prev || (bal > 0 ? String(bal) : '1000'));

      const pList = Array.isArray(paymentsRes?.data?.payments)
        ? paymentsRes.data.payments
        : Array.isArray(paymentsRes?.data)
        ? paymentsRes.data
        : [];
      setPayments(pList);

      const progData = progRes?.data ?? {};
      const approvedUnits = (unitsData?.registrations ?? [])
        .filter((r) => r.approvalStatus === 'APPROVED')
        .flatMap((r) => r.units);
      setUnitsList(approvedUnits.map((u) => ({ code: u.code, title: u.title })));
      if (approvedUnits[0]?.code) {
        setQrUnit((prev) => prev || approvedUnits[0].code);
      }
      setProgressStats({
        gpa: Number(progData.gpa ?? 0),
        attendanceRatePct: Number(progData.attendanceRatePct ?? 0),
        registeredUnitsCount: Number(progData.registeredUnitsCount ?? approvedUnits.length),
      });

      setTimetableSlots(Array.isArray(ttRes?.data?.slots) ? ttRes.data.slots : []);
      setAssessments(Array.isArray(asmRes?.data?.assessments) ? asmRes.data.assessments : []);
      setExamTimetable(Array.isArray(exTtRes?.data?.entries) ? exTtRes.data.entries : []);

      const libData = libRes?.data ?? {};
      setBooks(Array.isArray(libData.books) ? libData.books : []);
      setMyLoansCount(Array.isArray(libData.loans) ? libData.loans.length : 0);
      setReservedBarcodes(
        Array.isArray(libData.reservations)
          ? (libData.reservations as { barcode: string }[]).map((r) => r.barcode)
          : []
      );

      const allDocs = docsRes?.data?.items ?? docsRes?.data ?? [];
      if (Array.isArray(allDocs)) {
        setElearningDocs(
          allDocs.filter(
            (d: { category?: string }) =>
              d.category === 'LECTURE_NOTE' || d.category === 'PRACTICAL_PROJECT_FILE'
          )
        );
        setUploadedDocs(allDocs);
      }

      setMyTickets(Array.isArray(supRes?.data?.tickets) ? supRes.data.tickets : []);
      setNotifications(Array.isArray(notifRes?.data?.items) ? notifRes.data.items : []);
    } finally {
      setLoading(false);
    }
  }, [authUser?.email, authUser?.fullName, authUser?.registrationNumber]);

  useEffect(() => {
    void loadCompanionData();
  }, [loadCompanionData]);

  const unreadAlerts = notifications.filter((n) => !n.readAt);
  const filteredNotifications = alertsFilter === 'UNREAD' ? unreadAlerts : notifications;
  const dayClasses = timetableSlots.filter(
    (s) => s.dayOfWeek.toLowerCase() === selectedDay.toLowerCase()
  );
  const pendingAssessments = assessments.filter(
    (a) => a.status !== 'COMPLETED' && a.status !== 'SUBMITTED' && a.status !== 'GRADED'
  );
  const filteredBooks = books.filter(
    (b) =>
      !libraryQuery.trim() ||
      b.title.toLowerCase().includes(libraryQuery.toLowerCase()) ||
      b.author.toLowerCase().includes(libraryQuery.toLowerCase()) ||
      b.category.toLowerCase().includes(libraryQuery.toLowerCase())
  );

  const resolveNotificationTarget = (category: string, title: string): StudentPortalSection => {
    const t = title.toLowerCase();
    if (category === 'FINANCE' || t.includes('fee') || t.includes('receipt')) return 'finance';
    if (category === 'CAREERS' || t.includes('attachment')) return 'attachment';
    if (category === 'WELFARE' || t.includes('hostel')) return 'support';
    if (category === 'SECURITY') return 'settings';
    if (t.includes('exam') || t.includes('cat')) return 'examinations';
    return 'timetable';
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? '');
        const idx = result.indexOf('base64,');
        resolve(idx >= 0 ? result.slice(idx + 7) : result);
      };
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });

  if (loading) {
    return (
      <div className="space-y-5">
        {headerBlock}
        <Phase4ModuleSkeleton section="mobile-companion" />
      </div>
    );
  }

  const regNo = studentInfo.regNo;

  return (
    <div className="space-y-5">
      {headerBlock}

      {/* Mobile Companion Top Summary Rings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <RingStat
          percent={progressStats.attendanceRatePct}
          label="Attendance"
          valueText={`${progressStats.attendanceRatePct}% Standing`}
          strokeClass="stroke-emerald-600 dark:stroke-emerald-400"
          caption={progressStats.attendanceRatePct >= 75 ? '75% Exam rule met' : 'Below 75% threshold'}
        />
        <RingStat
          percent={feeSummary.percentPaid}
          label="Fee Clearance"
          valueText={`KES ${feeSummary.balance.toLocaleString()}`}
          strokeClass="stroke-[#1769AA] dark:stroke-blue-400"
          caption={feeSummary.balance === 0 ? 'Cleared for exams' : 'Pending semester balance'}
        />
        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
              Trimester GPA
            </span>
            <strong className="text-xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
              {progressStats.gpa.toFixed(2)}
            </strong>
            <span className="text-[11px] text-slate-600 dark:text-slate-300 block">
              {progressStats.registeredUnitsCount} Registered Units
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
            <GraduationCap size={22} />
          </div>
        </div>
        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
              Mobile Alerts
            </span>
            <strong className="text-xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
              {unreadAlerts.length} Unread
            </strong>
            <span className="text-[11px] text-slate-600 dark:text-slate-300 block">
              {pendingAssessments.length} pending task(s)
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-[#102D50] dark:text-blue-300 flex items-center justify-center shrink-0">
            <Smartphone size={22} />
          </div>
        </div>
      </div>

      {/* Horizontal Touch-Sized Companion Module Switcher */}
      <div
        role="tablist"
        aria-label="Mobile student experience modules"
        className="flex items-center gap-2 overflow-x-auto scrollview-clean pb-1"
      >
        {COMPANION_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-[#102D50] text-white border-[#102D50] dark:bg-[#1769AA] dark:border-[#1769AA] shadow-sm'
                  : 'bg-[var(--surface)] text-slate-700 dark:text-slate-200 border-[var(--border-subtle)] hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
              {tab.id === 'alerts-pay' && unreadAlerts.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-mono">
                  {unreadAlerts.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 1. TODAY MOBILE DASHBOARD & QR CHECK-IN */}
      {activeTab === 'today' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <CalendarDays size={18} className="text-[#1769AA] dark:text-blue-400" />
                <span>Mobile Timetable Companion</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="min-h-[44px] px-2 text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
              >
                Full Week <ChevronRight size={15} />
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto scrollview-clean pb-1">
              {WEEK_DAYS.map((d) => {
                const selected = selectedDay === d.key;
                return (
                  <button
                    key={d.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedDay(d.key)}
                    className={`min-h-[48px] min-w-[64px] px-3 py-2 rounded-2xl flex flex-col items-center justify-center border transition-colors shrink-0 ${
                      selected
                        ? 'bg-[#102D50] text-white border-[#102D50] dark:bg-[#1769AA] dark:border-[#1769AA]'
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span className="text-xs font-bold tracking-wider">{d.short}</span>
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              {dayClasses.length === 0 ? (
                <p className="py-6 text-xs text-slate-600 dark:text-slate-300 text-center">
                  No scheduled lectures on {selectedDay}. Use this slot for library research or practical lab review.
                </p>
              ) : (
                dayClasses.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onNavigate('attendance')}
                    className="w-full min-h-[64px] py-3 px-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-[#102D50] dark:text-blue-300 flex items-center justify-center font-mono text-xs font-extrabold shrink-0">
                        {u.unitCode.split(' ')[0]}
                      </div>
                      <div className="min-w-0">
                        <strong className="text-sm text-[var(--text-primary)] block truncate">
                          {u.unitCode} — {u.unitTitle}
                        </strong>
                        <span className="text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-2">
                          <Clock size={12} /> {u.startTime}–{u.endTime} · {u.roomName}
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-slate-600 dark:text-slate-300 shrink-0" />
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Mobile Quick QR Attendance Check-In */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!qrCode.trim() || qrBusy) return;
              setQrBusy(true);
              try {
                const res = await fetch('/api/absence/qr-checkin', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ qrToken: qrCode.trim(), unitCode: qrUnit }),
                });
                const json = await res.json().catch(() => null);
                if (!res.ok || !json?.success) {
                  onNotify('err', json?.error || 'QR check-in failed.');
                  return;
                }
                setQrCode('');
                onNotify('ok', `Mobile check-in recorded for ${json.data?.unitCode || qrUnit}.`);
                await loadCompanionData();
                onRefresh();
              } finally {
                setQrBusy(false);
              }
            }}
            className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3.5 text-xs"
          >
            <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              <QrCode size={17} className="text-[#1769AA] dark:text-blue-400" />
              <span>Quick QR Session Check-In</span>
            </h3>
            <p className="text-slate-600 dark:text-slate-300">
              Enter your lecturer&apos;s live session code straight from your phone to mark attendance.
            </p>
            <div>
              <label htmlFor="mobile-qr-unit" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Course Unit
              </label>
              <select
                id="mobile-qr-unit"
                value={qrUnit}
                onChange={(e) => setQrUnit(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl"
              >
                {unitsList.length === 0 ? (
                  <option value="">No registered units loaded</option>
                ) : (
                  unitsList.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.code} — {u.title}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label htmlFor="mobile-qr-code" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Session Code
              </label>
              <input
                id="mobile-qr-code"
                type="text"
                required
                placeholder="Enter lecturer QR session token"
                value={qrCode}
                onChange={(e) => setQrCode(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl font-mono uppercase"
              />
            </div>
            <button
              type="submit"
              disabled={qrBusy}
              className="w-full min-h-[48px] bg-[#102D50] hover:bg-[#1769AA] text-white font-bold rounded-xl text-xs transition-colors disabled:opacity-60"
            >
              {qrBusy ? 'Verifying Check-In...' : 'Confirm Mobile Check-In'}
            </button>
          </form>
        </div>
      )}

      {/* 2. MOBILE LEARNING & DIGITAL LIBRARY */}
      {activeTab === 'learning' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <Laptop size={17} className="text-[#1769AA] dark:text-blue-400" />
                <span>E-Learning Modules</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('elearning')}
                className="min-h-[44px] px-2 text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
              >
                All Notes
              </button>
            </div>
            {elearningDocs.length === 0 ? (
              <p className="py-4 text-xs text-slate-600 dark:text-slate-300">
                No lecture notes uploaded for your active units yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {elearningDocs.slice(0, 6).map((mat) => (
                  <div key={mat.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                        {mat.courseOrClass || 'LECTURE NOTE'}
                      </p>
                      <strong className="text-sm text-[var(--text-primary)] block truncate">
                        {mat.title}
                      </strong>
                      <span className="text-slate-600 dark:text-slate-300">
                        {mat.ownerName || 'Faculty'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        downloadStudentDocument(
                          mat.fileName || `${mat.id}.txt`,
                          `HIGHTECH E-LEARNING RESOURCE\nTitle: ${mat.title}\nUnit: ${mat.courseOrClass || 'General'}\n`
                        );
                        onNotify('ok', `Downloaded "${mat.title}".`);
                      }}
                      className="min-h-[44px] px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl font-semibold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Download size={15} />
                      <span>Download</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <BookOpen size={17} className="text-[#1769AA] dark:text-blue-400" />
                <span>Mobile Library &amp; Loans ({myLoansCount})</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="min-h-[44px] px-2 text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
              >
                Full Catalogue
              </button>
            </div>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-3.5 text-slate-600 dark:text-slate-300" aria-hidden="true" />
              <input
                type="search"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="Search books, authors, or ISBN..."
                aria-label="Search library books"
                className="w-full min-h-[44px] pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl"
              />
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {filteredBooks.slice(0, 4).map((b) => {
                const reserved = reservedBarcodes.includes(b.barcode);
                return (
                  <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <strong className="text-sm text-[var(--text-primary)] block truncate">
                        {b.title}
                      </strong>
                      <span className="text-slate-600 dark:text-slate-300 block truncate">
                        {b.author} · {b.availableCopies} copy/copies free
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={reserved || b.availableCopies === 0 || reservingBarcode === b.barcode}
                      onClick={async () => {
                        setReservingBarcode(b.barcode);
                        try {
                          const res = await fetch('/api/library/reservations', {
                            method: 'POST',
                            credentials: 'include',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ barcode: b.barcode }),
                          });
                          const json = await res.json().catch(() => null);
                          if (!res.ok || !json?.success) {
                            onNotify('err', json?.error || 'Could not reserve book.');
                            return;
                          }
                          onNotify('ok', `Reserved "${b.title}" for mobile pickup.`);
                          await loadCompanionData();
                          onRefresh();
                        } finally {
                          setReservingBarcode(null);
                        }
                      }}
                      className="min-h-[44px] px-3.5 py-2 bg-[#102D50] hover:bg-[#1769AA] disabled:opacity-50 text-white font-semibold rounded-xl shrink-0"
                    >
                      {reserved ? 'Reserved' : reservingBarcode === b.barcode ? '...' : 'Reserve'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. MOBILE ASSIGNMENTS & SUBMISSIONS */}
      {activeTab === 'assignments' && (
        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
              Coursework &amp; Mobile File Submissions
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('exams-assignments')}
              className="min-h-[44px] px-2 text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
            >
              Assignments Workspace
            </button>
          </div>
          {assessments.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              No active assignments or coursework tasks are posted right now.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {assessments.map((asg) => {
                const isOpen = expandedAssignmentId === asg.id;
                const isPending =
                  asg.status !== 'COMPLETED' && asg.status !== 'SUBMITTED' && asg.status !== 'GRADED';
                return (
                  <div
                    key={asg.id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                          {asg.unitCode} · {asg.endsAt ? `Due ${asg.endsAt.slice(0, 10)}` : asg.kind}
                        </p>
                        <strong className="text-sm text-[var(--text-primary)] block mt-0.5">
                          {asg.title}
                        </strong>
                      </div>
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          isPending
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {asg.status}
                      </span>
                    </div>

                    {isPending && (
                      <button
                        type="button"
                        onClick={() => setExpandedAssignmentId(isOpen ? null : asg.id)}
                        className="w-full min-h-[44px] px-3.5 py-2 bg-[#102D50] hover:bg-[#1769AA] text-white font-bold rounded-xl inline-flex items-center justify-center gap-2"
                      >
                        <UploadCloud size={15} />
                        <span>{isOpen ? 'Hide Upload Form' : 'Submit Assignment'}</span>
                      </button>
                    )}

                    {isOpen && isPending && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!assignmentFile && !assignmentNote.trim()) {
                            onNotify('err', 'Attach a file or enter a submission note.');
                            return;
                          }
                          setSubmittingAssignment(true);
                          try {
                            const res = await fetch('/api/documents/upload', {
                              method: 'POST',
                              credentials: 'include',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                title: `${asg.unitCode} Submission: ${asg.title}`,
                                fileName: assignmentFile?.fileName || `${asg.unitCode}_note.txt`,
                                mimeType: assignmentFile?.mimeType || 'text/plain',
                                sizeBytes: assignmentFile?.sizeBytes || Math.max(128, assignmentNote.length),
                                contentBase64: assignmentFile?.contentBase64,
                                category: 'ASSIGNMENT_SUBMISSION',
                                courseOrClass: asg.unitCode,
                                relatedEntityType: 'ASSESSMENT',
                                relatedEntityId: asg.id,
                                description: assignmentNote.trim(),
                                submitNow: true,
                              }),
                            });
                            const json = await res.json().catch(() => null);
                            if (!res.ok || !json?.success) {
                              onNotify('err', json?.error || 'Submission failed.');
                              return;
                            }
                            setExpandedAssignmentId(null);
                            setAssignmentNote('');
                            setAssignmentFile(null);
                            onNotify('ok', `Submitted "${asg.title}" from mobile workspace.`);
                            await loadCompanionData();
                            onRefresh();
                          } finally {
                            setSubmittingAssignment(false);
                          }
                        }}
                        className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700"
                      >
                        <input
                          type="text"
                          placeholder="Lab notes or Git link..."
                          aria-label="Mobile assignment submission note"
                          value={assignmentNote}
                          onChange={(e) => setAssignmentNote(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl"
                        />
                        <label className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer">
                          <UploadCloud size={15} aria-hidden="true" />
                          <span>{assignmentFile ? assignmentFile.fileName : 'Attach Lab / PDF File'}</span>
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.zip,.txt,.png,.jpg"
                            className="sr-only"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const contentBase64 = await readFileAsBase64(f).catch(() => undefined);
                              setAssignmentFile({
                                fileName: f.name,
                                mimeType: f.type || 'application/pdf',
                                sizeBytes: f.size,
                                contentBase64,
                              });
                            }}
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={submittingAssignment}
                          className="w-full min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl disabled:opacity-60"
                        >
                          {submittingAssignment ? 'Uploading...' : 'Confirm Submission'}
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. MOBILE DOCUMENT CENTRE */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
              Instant Official Downloads
            </h3>
            {[
              {
                title: 'Official Admission Letter',
                file: `Admission_Letter_${(regNo || 'Student').replace(/\//g, '_')}.txt`,
                body: `HIGHTECH COLLEGE ADMISSION LETTER\nStudent: ${studentInfo.fullName}\nReg No: ${regNo}\nProgramme: ${studentInfo.programme}\nStatus: ${studentInfo.status}\n`,
              },
              {
                title: 'Official Academic Transcript',
                file: `Official_Transcript_${(regNo || 'Student').replace(/\//g, '_')}.txt`,
                body: `HIGHTECH COLLEGE OFFICIAL TRANSCRIPT\nStudent: ${studentInfo.fullName} (${regNo})\nCumulative GPA: ${progressStats.gpa.toFixed(2)}\n`,
              },
              {
                title: 'Fee Statement & Clearance Summary',
                file: `Fee_Statement_${(regNo || 'Student').replace(/\//g, '_')}.txt`,
                body: `HIGHTECH COLLEGE FEE STATEMENT\nBilled: KES ${feeSummary.totalFees}\nPaid: KES ${feeSummary.totalPaid}\nBalance: KES ${feeSummary.balance}\n`,
              },
              {
                title: 'Digital Student ID Verification',
                file: `Student_ID_${(regNo || 'Student').replace(/\//g, '_')}.txt`,
                body: `HIGHTECH COLLEGE DIGITAL ID\nHolder: ${studentInfo.fullName}\nReg No: ${regNo}\nCampus: ${studentInfo.campus}\n`,
              },
            ].map((doc) => (
              <button
                key={doc.title}
                type="button"
                onClick={() => {
                  downloadStudentDocument(doc.file, doc.body);
                  onNotify('ok', `Downloaded ${doc.title}.`);
                }}
                className="w-full min-h-[56px] p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <div className="min-w-0">
                  <strong className="text-sm text-[var(--text-primary)] block truncate">
                    {doc.title}
                  </strong>
                  <span className="font-mono text-slate-600 dark:text-slate-300">{doc.file}</span>
                </div>
                <Download size={18} className="text-[#1769AA] dark:text-blue-400 shrink-0" />
              </button>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!docFile) {
                onNotify('err', 'Please select a document file to upload.');
                return;
              }
              setUploadingDoc(true);
              try {
                const res = await fetch('/api/documents/upload', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    title: `${docType.replace(/_/g, ' ')} (${docFile.fileName})`,
                    fileName: docFile.fileName,
                    mimeType: docFile.mimeType,
                    sizeBytes: docFile.sizeBytes,
                    contentBase64: docFile.contentBase64,
                    category: docType,
                    recipientLabel: 'Academic Registry',
                    submitNow: true,
                  }),
                });
                const json = await res.json().catch(() => null);
                if (!res.ok || !json?.success) {
                  onNotify('err', json?.error || 'Document upload failed.');
                  return;
                }
                setDocFile(null);
                onNotify('ok', `Uploaded ${docFile.fileName} for Registrar verification.`);
                await loadCompanionData();
                onRefresh();
              } finally {
                setUploadingDoc(false);
              }
            }}
            className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                Upload Verification Document
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="min-h-[44px] px-2 text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
              >
                Document Centre
              </button>
            </div>
            <select
              aria-label="Document category"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl"
            >
              <option value="ADMISSION_LETTER">Admission / KCSE Result Record</option>
              <option value="STUDENT_REGISTRATION_RECORD">National ID / Registration Record</option>
              <option value="SCHOLARSHIP_BURSARY_DOC">Scholarship / Bursary Evidence</option>
              <option value="INDUSTRIAL_ATTACHMENT_DOC">Attachment / Transfer Document</option>
            </select>
            <label className="w-full min-h-[48px] px-3 py-2 border border-dashed border-slate-400 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer">
              <UploadCloud size={16} aria-hidden="true" />
              <span>{docFile ? docFile.fileName : 'Tap to Choose PDF or Photo'}</span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const contentBase64 = await readFileAsBase64(f).catch(() => undefined);
                  setDocFile({
                    fileName: f.name,
                    mimeType: f.type || 'application/pdf',
                    sizeBytes: f.size,
                    contentBase64,
                  });
                }}
              />
            </label>
            <button
              type="submit"
              disabled={uploadingDoc}
              className="w-full min-h-[48px] bg-[#102D50] hover:bg-[#1769AA] text-white font-bold rounded-xl disabled:opacity-60"
            >
              {uploadingDoc ? 'Submitting...' : 'Submit to Registrar Queue'}
            </button>
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
              {uploadedDocs.slice(0, 3).map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-[var(--text-primary)]">{d.title}</span>
                  <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400 shrink-0">
                    {d.status}
                  </span>
                </div>
              ))}
            </div>
          </form>
        </div>
      )}

      {/* 5. MOBILE ASSESSMENT & EXAM ACCESS */}
      {activeTab === 'assessments' && (
        <div className="space-y-4 text-xs">
          <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <ShieldCheck size={17} className="text-emerald-600 dark:text-emerald-400" />
                <span>Exam Eligibility &amp; Mobile CBT Access</span>
              </h3>
              <p className="text-slate-600 dark:text-slate-300">
                Attendance: <strong className="font-mono">{progressStats.attendanceRatePct}%</strong> · Fee Clearance:{' '}
                <strong className="font-mono">{feeSummary.percentPaid}%</strong> (Balance KES{' '}
                {feeSummary.balance.toLocaleString()})
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadStudentDocument(
                    `Exam_Permit_${(regNo || 'Student').replace(/\//g, '_')}.txt`,
                    `HIGHTECH COLLEGE EXAM PERMIT\nStudent: ${studentInfo.fullName}\nReg No: ${regNo}\nCleared: ${
                      feeSummary.examCleared ? 'YES' : 'PENDING BALANCE'
                    }\n`
                  );
                  onNotify('ok', 'Mobile Exam Permit downloaded.');
                }}
                className="min-h-[44px] px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold rounded-xl inline-flex items-center gap-1.5"
              >
                <Download size={14} /> Exam Card
              </button>
              {onSwitchPortal && (
                <button
                  type="button"
                  onClick={() => onSwitchPortal('examination')}
                  className="min-h-[44px] px-4 py-2 bg-[#1769AA] hover:bg-[#12568E] text-white font-bold rounded-xl"
                >
                  Open CBT Runner
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {assessments.map((asm) => (
              <div
                key={asm.id}
                className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                    {asm.unitCode} · {asm.kind}
                    {asm.durationMinutes ? ` · ${asm.durationMinutes} mins` : ''}
                  </p>
                  <strong className="text-sm text-[var(--text-primary)] block truncate">
                    {asm.title}
                  </strong>
                  <span className="text-slate-600 dark:text-slate-300">Status: {asm.status}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSwitchPortal ? onSwitchPortal('examination') : onNavigate('exams-online')
                  }
                  className="min-h-[44px] px-3.5 py-2 bg-[#102D50] text-white font-semibold rounded-xl shrink-0"
                >
                  Open
                </button>
              </div>
            ))}
            {examTimetable.map((ex) => (
              <div
                key={ex.id}
                className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-mono font-bold text-slate-600 dark:text-slate-300">
                    {ex.moduleCode} · {ex.examBody}
                  </p>
                  <strong className="text-sm text-[var(--text-primary)] block truncate">
                    {ex.title}
                  </strong>
                  <span className="text-slate-600 dark:text-slate-300">
                    {ex.scheduledDate} · {ex.startTime} · {ex.room}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('exams-timetable')}
                  className="min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold rounded-xl shrink-0"
                >
                  Details
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. MOBILE STUDENT SUPPORT */}
      {activeTab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingTicket(true);
              try {
                const res = await fetch('/api/support/tickets', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    category: supportCategory,
                    subject: supportSubject,
                    description: supportDesc,
                  }),
                });
                const json = await res.json().catch(() => null);
                if (!res.ok || !json?.success) {
                  onNotify('err', json?.error || 'Could not create ticket.');
                  return;
                }
                setSupportSubject('');
                setSupportDesc('');
                onNotify('ok', `Mobile support ticket ${json.data?.ticketRef || ''} logged.`);
                await loadCompanionData();
                onRefresh();
              } finally {
                setSubmittingTicket(false);
              }
            }}
            className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3"
          >
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
              Create Helpdesk Ticket
            </h3>
            <select
              aria-label="Support ticket category"
              value={supportCategory}
              onChange={(e) => setSupportCategory(e.target.value as SupportTicketCategory)}
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl"
            >
              <option value="PORTAL_TECH">Portal &amp; Mobile Companion Access</option>
              <option value="EXAMS_RESULTS">Examinations, CATs &amp; Results</option>
              <option value="FEES_INVOICING">Fees, M-Pesa &amp; Receipts</option>
              <option value="LIBRARY_ELEARNING">Library &amp; E-Learning</option>
              <option value="HOSTEL_GENERAL">Hostels &amp; Student Welfare</option>
            </select>
            <input
              type="text"
              required
              placeholder="Ticket subject"
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl"
            />
            <textarea
              rows={3}
              required
              placeholder="Describe how the student support desk can assist..."
              value={supportDesc}
              onChange={(e) => setSupportDesc(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl"
            />
            <button
              type="submit"
              disabled={submittingTicket}
              className="w-full min-h-[48px] bg-[#102D50] hover:bg-[#1769AA] text-white font-bold rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Send size={15} /> {submittingTicket ? 'Submitting...' : 'Submit Mobile Ticket'}
            </button>
          </form>

          <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                Active Tickets ({myTickets.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('support')}
                className="min-h-[44px] px-2 text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
              >
                Hostels &amp; Welfare
              </button>
            </div>
            <div className="space-y-2.5">
              {myTickets.length === 0 ? (
                <p className="text-slate-600 dark:text-slate-300">No support tickets logged yet.</p>
              ) : (
                myTickets.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1"
                  >
                    <div className="flex justify-between font-mono text-slate-600 dark:text-slate-300">
                      <span className="font-bold text-[#1769AA] dark:text-blue-400">
                        {t.ticketRef}
                      </span>
                      <span>{t.status}</span>
                    </div>
                    <strong className="text-[var(--text-primary)] block">{t.subject}</strong>
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-2">
                      {t.description}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. MOBILE NOTIFICATIONS & LIPA NA M-PESA PAYMENTS */}
      {activeTab === 'alerts-pay' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <Bell size={17} className="text-[#1769AA] dark:text-blue-400" />
                <span>Mobile Alerts ({unreadAlerts.length} unread)</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAlertsFilter(alertsFilter === 'ALL' ? 'UNREAD' : 'ALL')}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-100"
                >
                  {alertsFilter === 'ALL' ? 'Unread Only' : 'Show All'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/notifications/read-all', {
                      method: 'POST',
                      credentials: 'include',
                    });
                    onNotify('ok', 'All mobile notifications marked read.');
                    await loadCompanionData();
                    onRefresh();
                  }}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold text-slate-800 dark:text-slate-100"
                >
                  Read All
                </button>
              </div>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {filteredNotifications.length === 0 ? (
                <p className="py-4 text-slate-600 dark:text-slate-300">
                  No notifications to display.
                </p>
              ) : (
                filteredNotifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/notifications/${n.id}/read`, {
                        method: 'POST',
                        credentials: 'include',
                      }).catch(() => {});
                      await loadCompanionData();
                      onRefresh();
                      onNavigate(resolveNotificationTarget(n.category, n.title));
                    }}
                    className="w-full min-h-[60px] py-3 px-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                        {n.category}
                      </p>
                      <strong className="text-sm text-[var(--text-primary)] block truncate">
                        {n.title}
                      </strong>
                      <span className="text-slate-600 dark:text-slate-300 line-clamp-1">
                        {n.message}
                      </span>
                    </div>
                    <ChevronRight size={16} className="text-slate-600 dark:text-slate-300 shrink-0" />
                  </button>
                ))
              )}
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!mpesaPhone.trim()) {
                onNotify('err', 'Enter your Safaricom M-Pesa phone number.');
                return;
              }
              setMpesaBusy(true);
              try {
                const res = await fetch('/api/student/fees/payments/mpesa/stk-push', {
                  method: 'POST',
                  credentials: 'include',
                  headers: {
                    'Content-Type': 'application/json',
                    'Idempotency-Key': `mob-${Date.now()}`,
                  },
                  body: JSON.stringify({
                    phoneNumber: mpesaPhone.trim(),
                    amount: Number(mpesaAmount),
                  }),
                });
                const json = await res.json().catch(() => null);
                if (!res.ok || !json?.success) {
                  onNotify('err', json?.error || 'M-Pesa payment initiation failed.');
                  return;
                }
                const ref = json.data?.payment?.receiptNumber || json.data?.mpesaTransaction?.checkoutRequestId || 'Queued';
                onNotify('ok', `M-Pesa STK payment initiated (${ref}).`);
                await loadCompanionData();
                onRefresh();
              } finally {
                setMpesaBusy(false);
              }
            }}
            className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <CreditCard size={17} className="text-emerald-600 dark:text-emerald-400" />
                <span>Lipa na M-Pesa Mobile Pay</span>
              </h3>
              <span className="font-mono font-bold text-[#102D50] dark:text-blue-300">
                Bal: KES {feeSummary.balance.toLocaleString()}
              </span>
            </div>
            <div>
              <label htmlFor="mobile-mpesa-phone" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Safaricom M-Pesa Number
              </label>
              <input
                id="mobile-mpesa-phone"
                type="tel"
                required
                placeholder="e.g. 07..."
                value={mpesaPhone}
                onChange={(e) => setMpesaPhone(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl font-mono"
              />
            </div>
            <div>
              <label htmlFor="mobile-mpesa-amount" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Amount (KES)
              </label>
              <input
                id="mobile-mpesa-amount"
                type="number"
                min={100}
                required
                value={mpesaAmount}
                onChange={(e) => setMpesaAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={mpesaBusy}
              className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold rounded-xl"
            >
              {mpesaBusy ? 'Sending STK Push...' : 'Send M-Pesa STK Push'}
            </button>
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
              {payments.slice(0, 2).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-2 font-mono">
                  <span className="text-[var(--text-primary)]">{tx.receiptNumber}</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                    KES {Number(tx.amount).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </form>
        </div>
      )}

      {activeTab === 'events' && (
        <StudentEventsPanel
          studentName={studentInfo.fullName}
          registrationNumber={regNo}
          email={studentInfo.email}
          phone={studentInfo.phone}
          compact
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
