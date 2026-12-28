import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Mail,
  MapPin,
  Moon,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sun,
  UploadCloud,
  Users,
} from 'lucide-react';
import studentAvatarUrl from '../../../assets/images/student_profile_portrait_1794587291385.jpg';
import campusHeroUrl from '../../../assets/images/campus_hero_banner_1794587290452.jpg';
import { AuthContext } from '../../../auth/AuthProvider';
import { useTheme } from '../../../context/ThemeContext';
import { downloadStudentDocument } from '../../../lib/download';
import type { StudentPortalSection } from '../../../types/studentPortal';
import type { GeneralSupportTicket as SupportTicket, SupportTicketCategory } from '../../../types/aiSupportCentre';
import type {
  Hostel,
  HostelAllocation,
  HostelApplication,
  HostelBed,
  HostelRoom,
  StudentServiceRequest,
  SupportRequestCategory,
} from '../../../types/hostels';
import type {
  BookLoan,
  LibraryBook,
} from '../../../types';

interface DigitalResource {
  id: string;
  title: string;
  category?: string;
  format?: string;
  unitCode?: string;
  programme?: string;
  authorOrSource?: string;
  accessLevel?: string;
}

interface BookReservation {
  id: string;
  barcode: string;
  bookTitle: string;
  status: string;
  reservedAt?: string;
}
import {
  PortalButton,
  PortalCard,
  PortalConfirmDialog,
  PortalEmptyState,
  PortalPageHeader,
  PortalStatus,
  PortalToolbar,
  SkeletonCardList,
} from '../../../components/ui/PortalUI';
import AccountRoleWorkspace from '../../../components/portal/AccountRoleWorkspace';
import UniversalDocumentUploader from '../../documents/UniversalDocumentUploader';
import StudentAdmissionDocuments from './StudentAdmissionDocuments';
import StudentAdmissionsStatus from '../../student-onboarding/StudentAdmissionsStatus';
import StudentProfileCompletion from '../../student-onboarding/StudentProfileCompletion';
import type { ExamSession } from '../exams/secure/examTypes';
import { isStudentFeesSection, StudentFeesRouteView } from '../fees/feesRoutes';
import { getMyRegisteredUnits, type StudentAcademicUnitsResponse } from '../services/studentAcademicApi';
import { downloadOfficialRegistrationPdf } from '../services/registrationPdf';
import AcademicProgressPage from '../pages/exams/AcademicProgressPage';
import AppealsPage from '../pages/exams/AppealsPage';
import AssessmentHistoryPage from '../pages/exams/AssessmentHistoryPage';
import AssignmentsPage from '../pages/exams/AssignmentsPage';
import CandidateCertificationPortal from '../pages/exams/CandidateCertificationPortal';
import ExamClearancePage from '../pages/exams/ExamClearancePage';
import ExamTimetablePage from '../pages/exams/ExamTimetablePage';
import MyAssessmentsPage from '../pages/exams/MyAssessmentsPage';
import OnlineExamsPage from '../pages/exams/OnlineExamsPage';
import PracticalAssessmentsPage from '../pages/exams/PracticalAssessmentsPage';
import CampusDirections from '../../../components/campus/CampusDirections';
import ResultsPage from '../pages/exams/ResultsPage';
import StudentExamDashboard from '../pages/exams/StudentExamDashboard';
import CloudSqlAcademicRegistrationCard from './CloudSqlAcademicRegistrationCard';
import MobileStudentCompanion, { type MobileCompanionTab } from './MobileStudentCompanion';
import StudentAcademicExtras from './StudentAcademicExtras';
import LearningDashboard from '../../learning/pages/LearningDashboard';
import StudentAttendanceDashboard from '../../attendance/pages/StudentAttendanceDashboard';
import StudentDmsWorkspace from './StudentDmsWorkspace';
import StudentEventsPanel from './StudentEventsPanel';
import LearningCommunicationHub from '../../learning-communication/LearningCommunicationHub';
import ApplyAdmissionsHub, { isApplyAdmissionsSection } from '../admissions/ApplyAdmissionsHub';

interface StudentSubPagesProps {
  activeSection: StudentPortalSection;
  mobileInitialTab?: MobileCompanionTab;
  onBackToDashboard: () => void;
  onNavigate: (section: StudentPortalSection) => void;
  onNotify: (type: 'ok' | 'err', message: string) => void;
  onRefresh: () => void;
  onSwitchPortal?: (role: string) => void;
  onLaunchSecureExam?: (session: ExamSession) => void;
}

interface SisProfileRecord {
  id: string;
  registrationNumber: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  alternatePhone?: string | null;
  address?: string | null;
  nationality?: string | null;
  nationalId?: string | null;
  campusName?: string | null;
  departmentName?: string | null;
  programmeName?: string | null;
  intakeName?: string | null;
  status: string;
  profileCompleted?: boolean;
}

interface SisGuardianRecord {
  id: string;
  fullName: string;
  relationship: string;
  phoneNumber: string;
  email: string;
  portalAccess: boolean;
  consentPref?: {
    portalAccess?: boolean;
    revokedAt?: string | null;
  } | null;
}

interface SisStatusHistoryItem {
  id: string;
  previousStatus?: string | null;
  newStatus: string;
  reason: string;
  changedByName: string;
  effectiveAt: string;
}

interface SisChangeRequestItem {
  id: string;
  changeType: string;
  status: string;
  reason: string;
  reviewComment?: string | null;
  effectiveDate?: string | null;
  createdAt: string;
}

interface SisMePayload {
  profile: SisProfileRecord;
  portalAccount?: {
    mfaEnabled?: boolean;
    lastLoginAt?: string | null;
  };
  guardians: SisGuardianRecord[];
  emergencyContacts?: Array<{ id: string; fullName: string; phoneNumber: string }>;
  statusHistory: SisStatusHistoryItem[];
  changeRequests: SisChangeRequestItem[];
  registeredUnits: Array<{
    code: string;
    title: string;
    credits: number;
    grade: string | null;
    semester?: string;
  }>;
}

interface AcademicProgressData {
  gpa: number;
  averagePercentage: number;
  releasedResultsCount: number;
  passedAssessmentsCount: number;
  registeredUnitsCount: number;
  totalRegisteredCredits: number;
  completedModulesCount: number;
  attendanceRatePct: number;
  meetsExamAttendanceThreshold: boolean;
  progressPercent: number;
}

interface TimetableSlotItem {
  id: string;
  unitCode: string;
  unitTitle: string;
  lecturerName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  roomName: string;
  sessionType: string;
}

interface StudentAssessmentItem {
  id: string;
  code: string;
  title: string;
  unitCode: string;
  subject?: string;
  kind: string;
  assessmentMode?: string;
  durationMinutes?: number;
  totalMarks?: number;
  startsAt?: string;
  endsAt?: string;
  status: string;
}

interface ExamTimetableEntry {
  id: string;
  reference: string;
  title: string;
  moduleCode: string;
  examBody: string;
  scheduledDate: string;
  startTime: string;
  durationMinutes: number;
  room: string;
  campusName: string;
  status: string;
}

interface DmsDocumentItem {
  id: string;
  title: string;
  referenceNumber: string;
  category: string;
  status: string;
  issuedAt: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  createdByName?: string;
}

interface NotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

interface FeeOverviewLite {
  totalFees: number;
  totalPaid: number;
  outstandingBalance: number;
  clearanceStatus?: string;
}

interface AuthSecurityStatus {
  mfaEnabled?: boolean;
  emailVerified?: boolean;
  passwordChangedAt?: string | null;
  recentEvents?: Array<{
    id: string;
    eventType: string;
    summary?: string;
    createdAt: string;
  }>;
}

const SECTION_META: Record<
  Exclude<StudentPortalSection, 'dashboard'>,
  { title: string; subtitle: string }
> = {
  profile: {
    title: 'My Student Profile',
    subtitle: 'Official student identity record, personal contacts, and Next of Kin details',
  },
  programme: {
    title: 'My Programme & Onboarding Status',
    subtitle: 'Academic programme structure, registered credits, and status history',
  },
  'academic-progress': {
    title: 'Academic Progress & GPA Summary',
    subtitle: 'Cumulative credit hours, attendance compliance, and semester standing',
  },
  'course-registration': {
    title: 'Course Registration & Unit Changes',
    subtitle: 'Active semester course units and Registrar lifecycle change requests',
  },
  timetable: {
    title: 'Weekly Class Timetable & Assignments',
    subtitle: 'Scheduled lecture halls, laboratories, and upcoming coursework deadlines',
  },
  calendar: {
    title: 'Academic Calendar & Deadlines',
    subtitle: 'Class schedules, examination sittings, and coursework deadlines',
  },
  attendance: {
    title: 'Class Attendance & QR Check-In',
    subtitle: 'Unit attendance standing (75% exam rule) and live lecture session code check-in',
  },
  elearning: {
    title: 'E-Learning & Course Materials',
    subtitle: 'Downloadable lecture notes, recorded classes, and practical lab manuals',
  },
  'learning-communication': {
    title: 'Learning & Communication',
    subtitle: 'Course discussions, online & physical classes, CBT exams, live chat, notifications, and urgent alerts',
  },
  examinations: {
    title: 'Exams & Assessments Overview',
    subtitle: 'Scheduled internal, KNEC & TVET CDACC assessments, CATs, and exam clearance status',
  },
  'exams-assessments': {
    title: 'My Assessments',
    subtitle: 'All CATs, midterms, practicals, assignments, quizzes, and formal exams',
  },
  'exams-assignments': {
    title: 'Assignments & Coursework',
    subtitle: 'Upload lab reports, project deliverables, and coursework submissions before deadline',
  },
  'exams-timetable': {
    title: 'Examination Timetable',
    subtitle: 'Confirmed sittings, venues, seat numbers, and examination rules',
  },
  'exams-online': {
    title: 'Online Exams (CBT Sessions)',
    subtitle: 'Timed computer-based tests with server-clock autosave and anonymous marking',
  },
  'exams-practical': {
    title: 'Practical Assessments',
    subtitle: 'Laboratory checklists, TVET CDACC competencies, and evidence uploads',
  },
  'exams-results': {
    title: 'Results & Grades',
    subtitle: 'CAT marks, released CBT scripts, final grades, and verified transcripts',
  },
  'exams-clearance': {
    title: 'Exam Clearance & Permit',
    subtitle: '75% attendance rule, fee balance clearance, library sign-off, and official Exam Card',
  },
  'exams-history': {
    title: 'Assessment History',
    subtitle: 'Completed coursework, graded CATs, mock sittings, and archived term results',
  },
  'exams-appeals': {
    title: 'Appeals & Remarking',
    subtitle: 'Submit formal CAT/exam grade remarking, special exam, or attendance appeals',
  },
  'exams-progress': {
    title: 'Certificates & Academic Progress',
    subtitle: 'Cumulative GPA, semester credits earned, and verified institutional certificates',
  },
  'certification-hub': {
    title: 'Certification Hub & Exam Credits',
    subtitle: 'ICDL & TVET assigned modules, pre-flight exam readiness, credit wallet, and QR digital certificates',
  },
  results: {
    title: 'Results & Grades',
    subtitle: 'Registrar-approved marks and verified academic transcripts (read-only student record)',
  },
  finance: {
    title: 'Fees & Payments Overview',
    subtitle: 'Live fee balance, payment progress, quick M-Pesa actions, and recent transactions',
  },
  'fees-overview': {
    title: 'Fees & Payments Overview',
    subtitle: 'Live fee balance, payment progress, quick M-Pesa actions, and recent transactions',
  },
  'fees-statement': {
    title: 'Student Fee Statement',
    subtitle: 'Itemized semester charges, M-Pesa/bank payments, credits, and running balance',
  },
  'fees-pay': {
    title: 'Pay Fees (M-Pesa STK & Bank)',
    subtitle: 'Initiate Safaricom Daraja STK Push or submit an approved bank slip reference',
  },
  'fees-history': {
    title: 'Payment History',
    subtitle: 'Filter and inspect M-Pesa checkout statuses and bank verification records',
  },
  'fees-receipts': {
    title: 'Official Fee Receipts',
    subtitle: 'Verified payment receipts with printable sheet and download export',
  },
  'fees-structure': {
    title: 'Programme Fee Structure',
    subtitle: 'Approved academic year vote heads across tuition, laboratory, exam, and library',
  },
  'fees-plans': {
    title: 'Instalment Payment Plans',
    subtitle: 'Track scheduled due dates or submit a structured fee instalment request',
  },
  'fees-clearance': {
    title: 'Financial Clearance Standing',
    subtitle: 'Registration (40%), Examination (75%/100%), Library, and Graduation thresholds',
  },
  'fees-refunds': {
    title: 'Fee Refund Requests',
    subtitle: 'Apply for verified overpayment or caution deposit refunds and track approvals',
  },
  receipts: {
    title: 'Official Fee Receipts',
    subtitle: 'Immutable tuition payment receipts and printable financial documents',
  },
  library: {
    title: 'Digital Library, Loans & E-Resources',
    subtitle: 'Search physical holdings, reserve books for pickup, and download PDF manuals',
  },
  attachment: {
    title: 'Industrial Attachment & Careers',
    subtitle: 'Placement details, intro letter downloads, weekly digital logbook, and career board',
  },
  clearance: {
    title: 'Multi-Department Student Clearance',
    subtitle: 'Finance, library, laboratories, hostels, dean, and academic registry sign-off status',
  },
  'campus-life': {
    title: 'Campus Clubs, Events & SRC Voting',
    subtitle: 'Student societies, campus activity RSVP, and anonymous SRC secret ballot voting',
  },
  events: {
    title: 'Campus Events, Passes & Certificates',
    subtitle: 'Browse college workshops, one-click RSVP, view QR entry passes, rate events, and download certificates',
  },
  'student-id': {
    title: 'Digital Student Identification Card',
    subtitle: 'Accepted at campus security gates, computer labs, library desk, and exam halls',
  },
  documents: {
    title: 'Official Student Documents & Uploads',
    subtitle: 'Download certified letters and upload/replace Registrar verification documents',
  },
  appeals: {
    title: 'Academic Appeals & Remarking',
    subtitle: 'Submit formal grade remarking, attendance correction, fee waiver, or missed exam reviews',
  },
  support: {
    title: 'Student Support, Hostels & Welfare',
    subtitle: 'Helpdesk tickets, lecturer inquiries, hostel applications, and counselling',
  },
  'college-connect': {
    title: 'College Connect',
    subtitle: 'Private messages, academic groups, shared materials, and discussions',
  },
  notifications: {
    title: 'Notifications Center',
    subtitle: 'Academic alerts, financial receipts, and security updates',
  },
  settings: {
    title: 'Account Security & Guardian Linking',
    subtitle: 'Manage password security, revocable parent consent links, and appearance settings',
  },
  'role-capabilities': {
    title: 'My Duties, Events, Properties & Permissions',
    subtitle: 'Complete overview of your student duties, live portal events, identity properties, and authorized scopes',
  },
  'college-information': {
    title: 'HIGHTECH INTERNATIONAL COLLEGE Campus Directory',
    subtitle: 'Nairobi Main Campus facilities, laboratories, operating hours, and student handbook',
  },
  'mobile-companion': {
    title: 'Mobile Student Companion',
    subtitle: 'Touch-first schedule, e-learning, library, assignments, documents, exams, support & M-Pesa',
  },
  'apply-admission': {
    title: 'Apply for Admission',
    subtitle: 'Start a new HIGHTECH INTERNATIONAL COLLEGE application or invite a friend to apply',
  },
  'apply-applications': {
    title: 'My Applications',
    subtitle: 'Review your enrolment record and start additional course applications',
  },
  'apply-status': {
    title: 'Application Status',
    subtitle: 'Track admissions progress, document verification, and referred applicants',
  },
  'apply-requirements': {
    title: 'Admission Requirements',
    subtitle: 'Entry qualifications and required documents across all programme levels',
  },
  'apply-catalogue': {
    title: 'Course Catalogue',
    subtitle: 'Browse accredited Diploma, Certificate, Artisan and short courses',
  },
  'apply-refer': {
    title: 'Refer a Friend',
    subtitle: 'Share your personal Refer & Grow link and QR code via WhatsApp, SMS or email',
  },
  'apply-my-referrals': {
    title: 'My Referrals',
    subtitle: 'Track privacy-protected enquiries, admissions progress and verified enrolments',
  },
  'apply-ambassador': {
    title: 'Student Ambassador Programme',
    subtitle: 'Recognition tiers, achievement badges, leaderboard, certificates and campaigns',
  },
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result ?? '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }
  return payload.data as T;
}

export default function StudentSubPages({
  activeSection,
  mobileInitialTab,
  onBackToDashboard,
  onNavigate,
  onNotify,
  onRefresh,
  onSwitchPortal,
  onLaunchSecureExam,
}: StudentSubPagesProps) {
  const authCtx = useContext(AuthContext);
  const authUser = authCtx?.user ?? null;
  const { theme, setTheme, textScale, setTextScale, reducedMotion, setReducedMotion } = useTheme();

  // Live API states
  const [sisData, setSisData] = useState<SisMePayload | null>(null);
  const [changeRequests, setChangeRequests] = useState<SisChangeRequestItem[]>([]);
  const [feeOverview, setFeeOverview] = useState<FeeOverviewLite | null>(null);
  const [academicProgress, setAcademicProgress] = useState<AcademicProgressData | null>(null);
  const [officialUnitsData, setOfficialUnitsData] = useState<StudentAcademicUnitsResponse | null>(null);
  const [officialUnitsLoading, setOfficialUnitsLoading] = useState(false);
  const [officialUnitsError, setOfficialUnitsError] = useState<string | null>(null);
  const [timetableSlots, setTimetableSlots] = useState<TimetableSlotItem[]>([]);
  const [assessments, setAssessments] = useState<StudentAssessmentItem[]>([]);
  const [examTimetable, setExamTimetable] = useState<ExamTimetableEntry[]>([]);
  const [libraryState, setLibraryState] = useState<{
    books: LibraryBook[];
    digitalResources: DigitalResource[];
    loans: BookLoan[];
    reservations: BookReservation[];
  }>({ books: [], digitalResources: [], loans: [], reservations: [] });
  const [dmsDocuments, setDmsDocuments] = useState<DmsDocumentItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [hostelsState, setHostelsState] = useState<{
    hostels: Hostel[];
    rooms: HostelRoom[];
    beds: HostelBed[];
    applications: HostelApplication[];
    allocations: HostelAllocation[];
    supportRequests: StudentServiceRequest[];
  }>({
    hostels: [],
    rooms: [],
    beds: [],
    applications: [],
    allocations: [],
    supportRequests: [],
  });
  const [notificationsList, setNotificationsList] = useState<NotificationItem[]>([]);
  const [securityStatus, setSecurityStatus] = useState<AuthSecurityStatus | null>(null);
  const [sectionLoading, setSectionLoading] = useState(false);

  // Form states (zero hardcoded demo IDs/phones/dates)
  const [contactForm, setContactForm] = useState({
    phoneNumber: '',
    alternatePhone: '',
    address: '',
    nationality: 'Kenyan',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [unitChangeForm, setUnitChangeForm] = useState({
    action: 'ADD' as 'ADD' | 'DROP' | 'SWAP',
    unitCode: '',
    reason: '',
  });
  const [defermentForm, setDefermentForm] = useState({
    type: 'ACADEMIC_LEAVE' as 'ACADEMIC_LEAVE' | 'DEFERMENT' | 'CAMPUS_TRANSFER',
    targetSemester: 'Next Academic Term',
    reason: '',
  });
  const [dayFilter, setDayFilter] = useState<string>('ALL');
  const [activeSubmissionId, setActiveSubmissionId] = useState<string | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [submissionFile, setSubmissionFile] = useState<File | null>(null);
  const [submittingWork, setSubmittingWork] = useState(false);

  const [libraryQuery, setLibraryQuery] = useState('');
  const [docSearch, setDocSearch] = useState('');
  const [docsRefreshing, setDocsRefreshing] = useState(false);
  const [showDocUpload, setShowDocUpload] = useState(false);
  const [uploadDocType, setUploadDocType] = useState('OTHER');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [supportTab, setSupportTab] = useState<'tickets' | 'lecturers' | 'welfare'>('tickets');
  const [ticketForm, setTicketForm] = useState<{
    category: SupportTicketCategory;
    subject: string;
    description: string;
  }>({
    category: 'EXAMS_RESULTS',
    subject: '',
    description: '',
  });
  const [msgForm, setMsgForm] = useState({
    unitCode: '',
    subject: '',
    body: '',
  });
  const [hostelApp, setHostelApp] = useState({
    hostelId: '',
    startDate: '',
    endDate: '',
    reason: '',
  });
  const [welfareForm, setWelfareForm] = useState<{
    category: SupportRequestCategory;
    subject: string;
    description: string;
  }>({
    category: 'COUNSELLING',
    subject: '',
    description: '',
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [guardianForm, setGuardianForm] = useState({
    fullName: '',
    relationship: 'Parent / Guardian',
    phoneNumber: '',
    email: '',
  });
  const [revokeGuardianTarget, setRevokeGuardianTarget] = useState<{
    id: string;
    parentName: string;
  } | null>(null);

  const loadSectionData = useCallback(async () => {
    if (typeof fetch !== 'function') return;

    const delegatedSections = new Set<StudentPortalSection>([
      'attendance',
      'elearning',
      'attachment',
      'campus-life',
      'examinations',
      'exams-assessments',
      'exams-assignments',
      'exams-timetable',
      'exams-online',
      'exams-practical',
      'exams-results',
      'results',
      'exams-clearance',
      'clearance',
      'exams-history',
      'exams-appeals',
      'appeals',
      'exams-progress',
      'academic-progress',
      'certification-hub',
      'mobile-companion',
      'role-capabilities',
      'college-information',
      'apply-admission',
      'apply-applications',
      'apply-status',
      'apply-requirements',
      'apply-catalogue',
      'apply-refer',
      'apply-my-referrals',
      'apply-ambassador',
    ]);
    if (
      delegatedSections.has(activeSection) ||
      isStudentFeesSection(activeSection) ||
      isApplyAdmissionsSection(activeSection)
    ) {
      return;
    }

    setSectionLoading(true);
    try {
      const sisPromise = apiJson<SisMePayload>('/api/sis/students/me').catch(() => null);
      const feePromise = apiJson<FeeOverviewLite>('/api/student/fees/overview').catch(() => null);

      const [sis, fee] = await Promise.all([sisPromise, feePromise]);
      if (sis) {
        setSisData(sis);
        setContactForm({
          phoneNumber: sis.profile.phoneNumber ?? '',
          alternatePhone: sis.profile.alternatePhone ?? '',
          address: sis.profile.address ?? '',
          nationality: sis.profile.nationality ?? 'Kenyan',
        });
        if (!msgForm.unitCode && sis.registeredUnits[0]?.code) {
          setMsgForm((prev) => ({ ...prev, unitCode: sis.registeredUnits[0].code }));
        }
      }
      if (fee) setFeeOverview(fee);

      if (activeSection === 'programme') {
        const [prog, unitsResp] = await Promise.all([
          apiJson<AcademicProgressData>('/api/student/academic/progress').catch(() => null),
          getMyRegisteredUnits().catch(() => null),
        ]);
        if (prog) setAcademicProgress(prog);
        if (unitsResp) setOfficialUnitsData(unitsResp);
      } else if (activeSection === 'profile' || activeSection === 'course-registration') {
        const reqs = await apiJson<SisChangeRequestItem[]>('/api/sis/change-requests').catch(() => []);
        setChangeRequests(reqs);
      } else if (activeSection === 'timetable' || activeSection === 'calendar') {
        const [tt, asg, exTt] = await Promise.all([
          apiJson<{ slots: TimetableSlotItem[] }>('/api/student/academic/timetable').catch(() => ({
            slots: [],
          })),
          apiJson<{ assessments: StudentAssessmentItem[] }>('/api/student/academic/assessments').catch(
            () => ({ assessments: [] })
          ),
          apiJson<{ entries: ExamTimetableEntry[] }>('/api/student/academic/exam-timetable').catch(
            () => ({ entries: [] })
          ),
        ]);
        setTimetableSlots(tt.slots ?? []);
        setAssessments(asg.assessments ?? []);
        setExamTimetable(exTt.entries ?? []);
      } else if (activeSection === 'library') {
        const lib = await apiJson<{
          books: LibraryBook[];
          digitalResources: DigitalResource[];
          loans: BookLoan[];
          reservations: BookReservation[];
        }>('/api/library/state').catch(() => ({
          books: [],
          digitalResources: [],
          loans: [],
          reservations: [],
        }));
        setLibraryState(lib);
      } else if (activeSection === 'documents') {
        const [docsRes, prog] = await Promise.all([
          apiJson<{ items: DmsDocumentItem[] }>('/api/documents?pageSize=50').catch(() => ({
            items: [],
          })),
          apiJson<AcademicProgressData>('/api/student/academic/progress').catch(() => null),
        ]);
        setDmsDocuments(docsRes.items ?? []);
        if (prog) setAcademicProgress(prog);
      } else if (activeSection === 'support') {
        const [sup, hst, unitsResp] = await Promise.all([
          apiJson<{ tickets: SupportTicket[] }>('/api/support/state').catch(() => ({ tickets: [] })),
          apiJson<{
            hostels: Hostel[];
            rooms: HostelRoom[];
            beds: HostelBed[];
            applications: HostelApplication[];
            allocations: HostelAllocation[];
            supportRequests: StudentServiceRequest[];
          }>('/api/hostels/state').catch(() => ({
            hostels: [],
            rooms: [],
            beds: [],
            applications: [],
            allocations: [],
            supportRequests: [],
          })),
          getMyRegisteredUnits().catch(() => null),
        ]);
        setSupportTickets(sup.tickets ?? []);
        setHostelsState(hst);
        const firstHostel = (hst.hostels ?? []).find((h) => h.active && h.occupancyPolicy !== 'STAFF_ONLY');
        if (firstHostel && !hostelApp.hostelId) {
          setHostelApp((prev) => ({ ...prev, hostelId: firstHostel.id }));
        }
        if (unitsResp) {
          setOfficialUnitsData(unitsResp);
          const firstApprovedUnit = unitsResp.registrations?.[0]?.units?.[0]?.code;
          if (firstApprovedUnit && !msgForm.unitCode) {
            setMsgForm((prev) => ({ ...prev, unitCode: firstApprovedUnit }));
          }
        }
      } else if (activeSection === 'notifications') {
        const notif = await apiJson<{ items: NotificationItem[] }>('/api/notifications').catch(
          () => ({ items: [] })
        );
        setNotificationsList(notif.items ?? []);
      } else if (activeSection === 'settings') {
        const sec = await apiJson<AuthSecurityStatus>('/api/auth/security/status').catch(() => null);
        setSecurityStatus(sec);
      }
    } finally {
      setSectionLoading(false);
    }
  }, [activeSection]);

  useEffect(() => {
    void loadSectionData();
  }, [loadSectionData]);

  useEffect(() => {
    if (activeSection !== 'course-registration' || typeof fetch !== 'function') return;
    let active = true;
    setOfficialUnitsLoading(true);
    setOfficialUnitsError(null);
    getMyRegisteredUnits()
      .then((data) => {
        if (!active) return;
        setOfficialUnitsData(data);
      })
      .catch((err) => {
        if (!active) return;
        setOfficialUnitsData(null);
        setOfficialUnitsError(
          err instanceof Error ? err.message : 'Unable to load official registered units.'
        );
      })
      .finally(() => {
        if (active) setOfficialUnitsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeSection]);

  if (activeSection === 'dashboard') return null;

  const meta = SECTION_META[activeSection];
  const sisProfile = sisData?.profile;
  const studentName = sisProfile?.fullName || authUser?.fullName || 'Student';
  const regNo =
    sisProfile?.registrationNumber || authUser?.registrationNumber || 'Pending Registration';
  const studentEmail = sisProfile?.email || authUser?.email || '';
  const studentPhone = sisProfile?.phoneNumber || '';
  const studentCampus = sisProfile?.campusName || authUser?.campus || 'Main Campus';
  const studentProgramme = sisProfile?.programmeName || 'Enrolled Programme';
  const studentDept = sisProfile?.departmentName || authUser?.department || 'Academic Department';

  const SectionShellHeader = (rightAction?: React.ReactNode) => (
    <PortalPageHeader
      title={meta.title}
      description={meta.subtitle}
      breadcrumbSection={`STUDENT PORTAL / ${meta.title.toUpperCase()}`}
    >
      <PortalButton variant="secondary" onClick={onBackToDashboard}>
        <ArrowLeft size={15} /> Dashboard
      </PortalButton>
      {rightAction}
    </PortalPageHeader>
  );

  // Self-contained delegated modules (render immediately without blocking)
  if (
    activeSection === 'attendance' ||
    activeSection === 'elearning' ||
    activeSection === 'attachment' ||
    activeSection === 'campus-life'
  ) {
    return (
      <>
        <StudentAcademicExtras
          activeSection={activeSection}
          headerBlock={SectionShellHeader()}
          onNotify={onNotify}
          onRefresh={onRefresh}
        />
        {activeSection === 'elearning' && <LearningDashboard />}
        {activeSection === 'attendance' && <StudentAttendanceDashboard />}
      </>
    );
  }

  const examWorkspaceProps = {
    onNavigate,
    onNotify,
    onRefresh,
    onSwitchPortal,
    onLaunchSecureExam,
  };

  if (activeSection === 'learning-communication') {
    return (
      <div className="space-y-5">
        {SectionShellHeader()}
        <LearningCommunicationHub initialTab="learning" />
      </div>
    );
  }

  if (activeSection === 'examinations') return <StudentExamDashboard {...examWorkspaceProps} />;
  if (activeSection === 'exams-assessments') return <MyAssessmentsPage {...examWorkspaceProps} />;
  if (activeSection === 'exams-assignments') return <AssignmentsPage {...examWorkspaceProps} />;
  if (activeSection === 'exams-timetable') return <ExamTimetablePage {...examWorkspaceProps} />;
  if (activeSection === 'exams-online') return <OnlineExamsPage {...examWorkspaceProps} />;
  if (activeSection === 'exams-practical') return <PracticalAssessmentsPage {...examWorkspaceProps} />;
  if (activeSection === 'exams-results' || activeSection === 'results') {
    return <ResultsPage {...examWorkspaceProps} />;
  }
  if (activeSection === 'exams-clearance' || activeSection === 'clearance') {
    return <ExamClearancePage {...examWorkspaceProps} />;
  }
  if (activeSection === 'exams-history') return <AssessmentHistoryPage {...examWorkspaceProps} />;
  if (activeSection === 'exams-appeals' || activeSection === 'appeals') {
    return <AppealsPage {...examWorkspaceProps} />;
  }
  if (activeSection === 'exams-progress' || activeSection === 'academic-progress') {
    return <AcademicProgressPage {...examWorkspaceProps} />;
  }
  if (activeSection === 'certification-hub') {
    return (
      <div className="space-y-5">
        {SectionShellHeader()}
        <CandidateCertificationPortal
          onNotify={onNotify}
          onLaunchSecureExam={onLaunchSecureExam}
        />
      </div>
    );
  }

  if (activeSection === 'mobile-companion') {
    return (
      <MobileStudentCompanion
        headerBlock={SectionShellHeader()}
        initialTab={mobileInitialTab}
        onNavigate={onNavigate}
        onNotify={onNotify}
        onRefresh={onRefresh}
        onSwitchPortal={onSwitchPortal}
      />
    );
  }

  if (activeSection === 'events') {
    return (
      <div className="space-y-5">
        {SectionShellHeader()}
        <StudentEventsPanel
          studentName={studentName}
          registrationNumber={regNo}
          email={studentEmail}
          phone={studentPhone}
          onNotify={onNotify}
        />
      </div>
    );
  }

  if (isStudentFeesSection(activeSection)) {
    return (
      <div className="space-y-5">
        {SectionShellHeader()}
        <StudentFeesRouteView
          section={activeSection}
          onNavigate={onNavigate}
          onNotify={onNotify}
          onRefresh={onRefresh}
        />
      </div>
    );
  }

  if (isApplyAdmissionsSection(activeSection)) {
    return (
      <div className="space-y-5">
        {SectionShellHeader()}
        <ApplyAdmissionsHub
          section={activeSection}
          onNavigate={onNavigate}
          onNotify={onNotify}
        />
      </div>
    );
  }

  if (activeSection === 'role-capabilities') {
    return (
      <div className="space-y-5">
        {SectionShellHeader()}
        <AccountRoleWorkspace
          roleOverride="STUDENT"
          onNavigateStudentSection={(section) => onNavigate(section as StudentPortalSection)}
          onSwitchPortal={(portal) => onSwitchPortal?.(portal)}
        />
      </div>
    );
  }

  // 1. PROFILE & MASTER IDENTITY
  if (activeSection === 'profile') {
    const profileChecks = [
      Boolean(studentEmail),
      Boolean(contactForm.phoneNumber.trim()),
      Boolean(contactForm.address.trim()),
      Boolean(contactForm.nationality.trim()),
      (sisData?.guardians?.length ?? 0) > 0 || (sisData?.emergencyContacts?.length ?? 0) > 0,
    ];
    const completedCount = profileChecks.filter(Boolean).length;
    const completionPct = Math.round((completedCount / profileChecks.length) * 100);

    return (
      <div className="space-y-5">
        {SectionShellHeader(
          <PortalButton variant="secondary" onClick={() => void loadSectionData()}>
            <RefreshCw size={14} /> Refresh Profile
          </PortalButton>
        )}

        <StudentAdmissionsStatus />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-4">
              <img
                src={studentAvatarUrl}
                alt={studentName}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{studentName}</h3>
                <p className="text-xs font-mono font-semibold text-[#0866d7] dark:text-blue-400 mt-0.5">{regNo}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{studentProgramme}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Profile Record Completeness
                </span>
                <span className="font-mono font-bold text-[#0866d7] dark:text-blue-400 tabular-nums">
                  {completionPct}% ({completedCount}/{profileChecks.length})
                </span>
              </div>
              <progress
                value={completionPct}
                max={100}
                aria-label={`Profile completeness ${completionPct} percent`}
                className="w-full h-2.5 rounded-full overflow-hidden accent-[#0866d7] bg-slate-200 dark:bg-slate-700"
              />
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Registration No.</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{regNo}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">National ID</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {sisProfile?.nationalId || 'On file / Pending'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Department</span>
                <span className="font-medium text-slate-900 dark:text-slate-100 text-right">{studentDept}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Campus</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">{studentCampus}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Academic Status</span>
                <PortalStatus status={sisProfile?.status ?? 'ACTIVE'} />
              </div>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setProfileSaving(true);
              try {
                await apiJson('/api/sis/students/me', {
                  method: 'PATCH',
                  body: JSON.stringify(contactForm),
                });
                onNotify('ok', 'Contact details updated in your official SIS student record.');
                await loadSectionData();
                onRefresh();
              } catch (err) {
                onNotify('err', err instanceof Error ? err.message : 'Unable to save profile.');
              } finally {
                setProfileSaving(false);
              }
            }}
            className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Contact &amp; Residence Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label htmlFor="profile-email" className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Student Email Address (Registry Managed)
                </label>
                <input
                  id="profile-email"
                  type="email"
                  readOnly
                  value={studentEmail}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="profile-phone" className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Mobile Phone Number
                </label>
                <input
                  id="profile-phone"
                  type="text"
                  value={contactForm.phoneNumber}
                  onChange={(e) => setContactForm({ ...contactForm, phoneNumber: e.target.value })}
                  placeholder="Enter mobile phone number"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-mono focus:border-[#0866d7]"
                />
              </div>
              <div>
                <label htmlFor="profile-alt-phone" className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Alternate / Emergency Phone
                </label>
                <input
                  id="profile-alt-phone"
                  type="text"
                  value={contactForm.alternatePhone}
                  onChange={(e) => setContactForm({ ...contactForm, alternatePhone: e.target.value })}
                  placeholder="Enter alternate contact phone"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-mono focus:border-[#0866d7]"
                />
              </div>
              <div>
                <label htmlFor="profile-nationality" className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Nationality
                </label>
                <input
                  id="profile-nationality"
                  type="text"
                  value={contactForm.nationality}
                  onChange={(e) => setContactForm({ ...contactForm, nationality: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:border-[#0866d7]"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="profile-residence" className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Current Residence Address
                </label>
                <input
                  id="profile-residence"
                  type="text"
                  value={contactForm.address}
                  onChange={(e) => setContactForm({ ...contactForm, address: e.target.value })}
                  placeholder="Enter physical or postal address"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:border-[#0866d7]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Guardian links can be managed under Account Security &amp; Guardian Linking in Settings.
              </span>
              <PortalButton type="submit" disabled={profileSaving || !sisProfile}>
                {profileSaving ? 'Saving...' : 'Save Contact Details'}
              </PortalButton>
            </div>
          </form>
        </div>

        <PortalCard
          title="Official Student Status &amp; Registry History"
          description="Chronological record of admission, registration, and status transitions."
        >
          {sectionLoading && !sisData ? (
            <SkeletonCardList items={2} columns={1} showMeta showAction={false} label="Loading status history..." />
          ) : (sisData?.statusHistory?.length ?? 0) === 0 ? (
            <PortalEmptyState
              title="No status transitions recorded"
              description="Official status milestones from the Academic Registrar appear here."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {sisData!.statusHistory.map((entry) => (
                <div key={entry.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <PortalStatus status={entry.newStatus} />
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {entry.changedByName}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-200">{entry.reason}</p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                    {new Date(entry.effectiveAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </PortalCard>

        <StudentProfileCompletion />
      </div>
    );
  }

  // 2. PROGRAMME STRUCTURE
  if (activeSection === 'programme') {
    const units = sisData?.registeredUnits ?? [];
    const totalCredits =
      academicProgress?.totalRegisteredCredits ??
      units.reduce((acc, u) => acc + Number(u.credits ?? 0), 0);
    const attendancePct = academicProgress?.attendanceRatePct ?? 0;
    const gpa = academicProgress?.gpa ?? 0;

    return (
      <div className="space-y-5">
        {SectionShellHeader(
          <PortalButton onClick={() => onNavigate('course-registration')}>
            Manage Course Units
          </PortalButton>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <span className="text-slate-600 dark:text-slate-300">Programme Track</span>
            <strong className="block text-base font-bold text-[#092c60] dark:text-white mt-1">
              {studentProgramme}
            </strong>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <span className="text-slate-600 dark:text-slate-300">Registered Credit Load</span>
            <strong className="block text-base font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-1">
              {totalCredits} Credits · {units.length} Units
            </strong>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <span className="text-slate-600 dark:text-slate-300">Attendance Standing</span>
            <strong className="block text-base font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1">
              {attendancePct}% ({attendancePct >= 75 ? 'Exam Eligible' : 'Review Required'})
            </strong>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <span className="text-slate-600 dark:text-slate-300">Cumulative GPA</span>
            <strong className="block text-base font-bold text-amber-700 dark:text-amber-400 font-mono tabular-nums mt-1">
              {gpa.toFixed(2)} / 4.00
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Admission &amp; Status Milestones
            </h3>
            {(sisData?.statusHistory?.length ?? 0) === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No registry status updates recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {sisData!.statusHistory.map((step) => (
                  <div key={step.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800 dark:text-slate-100 block">
                          {step.newStatus}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300 truncate block">
                          {step.reason}
                        </span>
                      </div>
                    </div>
                    <span className="text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                      {step.changedByName}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Registered Programme Units
            </h3>
            {units.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No registered course units on record yet. Open Course Registration to confirm units.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {units.map((u) => (
                  <div key={`${u.code}-${u.semester ?? ''}`} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-mono font-bold text-[#102D50] dark:text-blue-400">
                        {u.code} · {u.credits} Credits
                      </p>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{u.title}</p>
                      {u.semester && (
                        <p className="text-slate-600 dark:text-slate-300">{u.semester}</p>
                      )}
                    </div>
                    <span className="font-mono text-slate-700 dark:text-slate-300 shrink-0">
                      {u.grade ? `Grade ${u.grade}` : 'Enrolled'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. COURSE REGISTRATION & CHANGE REQUESTS
  if (activeSection === 'course-registration') {
    const registrations = officialUnitsData?.registrations ?? [];
    const availableUnitCodes = Array.from(
      new Set(
        registrations.flatMap((r) => r.units.map((u) => `${u.code} — ${u.title}`))
      )
    );

    return (
      <div className="space-y-5">
        {SectionShellHeader()}

        <CloudSqlAcademicRegistrationCard onNotify={onNotify} />

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div>
            <p className="font-mono text-[#0866d7] dark:text-blue-400 font-semibold">
              ELIGIBILITY &amp; REGISTRATION CHECK · {regNo}
            </p>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              Academic &amp; Financial Registration Threshold Check
            </h3>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5">
              Run a live clearance check against Finance fee thresholds and Academic Registry records.
            </p>
          </div>
          <PortalButton
            disabled={!sisProfile}
            onClick={async () => {
              if (!sisProfile) return;
              try {
                const check = await apiJson<{ eligible?: boolean; summary?: string }>(
                  `/api/sis/students/${encodeURIComponent(sisProfile.id)}/registration-check`,
                  { method: 'POST' }
                );
                onNotify(
                  check.eligible === false ? 'err' : 'ok',
                  check.summary || 'Registration eligibility check completed.'
                );
              } catch (err) {
                onNotify(
                  'err',
                  err instanceof Error ? err.message : 'Could not run registration check.'
                );
              }
            }}
          >
            <CheckCircle2 size={15} /> Verify Registration Eligibility
          </PortalButton>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            {(() => {
              const officialApprovedUnits = registrations
                .filter((registration) => registration.approvalStatus === 'APPROVED')
                .flatMap((registration) =>
                  registration.units.map((unit) => ({
                    ...unit,
                    academicYear: registration.academicYear,
                    semesterName: registration.semesterName,
                    intakeCode: registration.intakeCode,
                    registrationId: registration.id,
                    feeThresholdCleared: registration.feeThresholdCleared,
                  }))
                );
              const pendingRegs = registrations.filter((r) => r.approvalStatus === 'PENDING');
              const rejectedRegs = registrations.filter((r) => r.approvalStatus === 'REJECTED');
              const totalApprovedCredits = officialApprovedUnits.reduce(
                (sum, unit) => sum + unit.credits,
                0
              );

              return (
                <>
                  <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        My Official Registered Units (Academic Registry)
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Confirmed approved units loaded directly from PostgreSQL registration records.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                        {officialApprovedUnits.length} Approved · {totalApprovedCredits} Credits
                      </span>
                      {officialApprovedUnits.length > 0 && officialUnitsData && (
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              const filename = downloadOfficialRegistrationPdf(officialUnitsData);
                              onNotify(
                                'ok',
                                `Downloaded official registration status PDF (${filename}).`
                              );
                            } catch (err) {
                              onNotify(
                                'err',
                                err instanceof Error
                                  ? err.message
                                  : 'Unable to export official registration PDF.'
                              );
                            }
                          }}
                          className="px-2.5 py-1 bg-[#092c60] hover:bg-[#061f46] text-white rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Download size={12} /> Official PDF
                        </button>
                      )}
                    </div>
                  </div>

                  {officialUnitsLoading ? (
                    <div className="p-4">
                      <SkeletonCardList
                        items={2}
                        columns={1}
                        showMeta
                        showAction={false}
                        label="Loading official registered units..."
                      />
                    </div>
                  ) : officialUnitsError ? (
                    <div className="p-4 text-xs text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30">
                      {officialUnitsError}
                    </div>
                  ) : (
                    <>
                      {(pendingRegs.length > 0 || rejectedRegs.length > 0) && (
                        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 text-[11px]">
                          {pendingRegs.length > 0 && (
                            <span className="text-amber-700 dark:text-amber-300 font-semibold">
                              Pending Registrar approval:{' '}
                              {pendingRegs.map((r) => `${r.intakeCode} (${r.totalCredits} Cr)`).join(', ')}
                            </span>
                          )}
                          {rejectedRegs.length > 0 && (
                            <span className="text-red-700 dark:text-red-400 font-semibold">
                              Rejected submissions: {rejectedRegs.map((r) => r.intakeCode).join(', ')}
                            </span>
                          )}
                        </div>
                      )}

                      {officialApprovedUnits.length === 0 ? (
                        <div className="p-5 text-xs text-slate-600 dark:text-slate-300">
                          No Registrar-approved academic units are recorded yet. Pending submissions appear only after official approval.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                              <tr>
                                <th className="py-2.5 px-4 font-semibold">Code</th>
                                <th className="py-2.5 px-4 font-semibold">Course Title</th>
                                <th className="py-2.5 px-4 font-semibold">Academic Period</th>
                                <th className="py-2.5 px-4 font-semibold text-right">Credits</th>
                                <th className="py-2.5 px-4 font-semibold text-right">Clearance</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {officialApprovedUnits.map((u) => (
                                <tr
                                  key={`${u.registrationId}:${u.code}`}
                                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                                >
                                  <td className="py-3 px-4 font-mono font-bold text-[#102D50] dark:text-blue-400 whitespace-nowrap">
                                    {u.code}
                                  </td>
                                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                                    {u.title}
                                  </td>
                                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                    {u.academicYear} · {u.semesterName} ({u.intakeCode})
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                    {u.credits}
                                  </td>
                                  <td className="py-3 px-4 text-right font-semibold">
                                    {u.feeThresholdCleared ? (
                                      <span className="text-emerald-700 dark:text-emerald-400">Cleared</span>
                                    ) : (
                                      <span className="text-red-700 dark:text-red-400">Fee Hold</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}
                </>
              );
            })()}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!sisProfile) {
                return onNotify('err', 'Student master profile not loaded yet.');
              }
              try {
                await apiJson(
                  `/api/sis/students/${encodeURIComponent(sisProfile.id)}/change-requests`,
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      changeType: 'UNIT_CHANGE',
                      reason: `${unitChangeForm.action} unit (${unitChangeForm.unitCode || 'Specified in note'}): ${unitChangeForm.reason}`,
                      metadata: {
                        action: unitChangeForm.action,
                        unitCode: unitChangeForm.unitCode,
                      },
                    }),
                  }
                );
                setUnitChangeForm({ ...unitChangeForm, unitCode: '', reason: '' });
                onNotify('ok', 'Unit change request submitted for Registrar review.');
                await loadSectionData();
              } catch (err) {
                onNotify('err', err instanceof Error ? err.message : 'Failed to submit request.');
              }
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Request Unit Add / Drop / Swap
            </h3>
            <p className="text-slate-600 dark:text-slate-300">
              Submit a formal unit adjustment request to the Office of the Academic Registrar.
            </p>
            <select
              value={unitChangeForm.action}
              onChange={(e) =>
                setUnitChangeForm({ ...unitChangeForm, action: e.target.value as 'ADD' | 'DROP' | 'SWAP' })
              }
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
            >
              <option value="ADD">Add Course Unit</option>
              <option value="SWAP">Swap Enrolled Unit</option>
              <option value="DROP">Drop Course Unit</option>
            </select>
            <input
              type="text"
              required
              list="student-unit-options"
              placeholder="Enter unit code & title (e.g. CSC 301)"
              value={unitChangeForm.unitCode}
              onChange={(e) => setUnitChangeForm({ ...unitChangeForm, unitCode: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <datalist id="student-unit-options">
              {availableUnitCodes.map((codeLabel) => (
                <option key={codeLabel} value={codeLabel} />
              ))}
            </datalist>
            <textarea
              rows={3}
              required
              placeholder="Academic reason for Registrar approval..."
              value={unitChangeForm.reason}
              onChange={(e) => setUnitChangeForm({ ...unitChangeForm, reason: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#092c60] hover:bg-[#061f46] text-white font-semibold rounded-lg"
            >
              Submit to Academic Registry
            </button>
          </form>
        </div>

        {/* Academic Leave, Deferment & Campus Transfer */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Academic Leave, Semester Deferment &amp; Campus Transfer
            </h3>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5">
              Submit formal requests to the Academic Dean and Registrar for temporary leave, intake deferment, or campus transfer.
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!sisProfile) {
                return onNotify('err', 'Student master profile not loaded yet.');
              }
              try {
                await apiJson(
                  `/api/sis/students/${encodeURIComponent(sisProfile.id)}/change-requests`,
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      changeType: defermentForm.type,
                      reason: `${defermentForm.targetSemester}: ${defermentForm.reason}`,
                      metadata: { targetSemester: defermentForm.targetSemester },
                    }),
                  }
                );
                setDefermentForm({ ...defermentForm, reason: '' });
                onNotify('ok', 'Lifecycle request forwarded to Academic Dean & Registrar.');
                await loadSectionData();
              } catch (err) {
                onNotify('err', err instanceof Error ? err.message : 'Could not submit request.');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                Request Type
              </label>
              <select
                value={defermentForm.type}
                onChange={(e) =>
                  setDefermentForm({
                    ...defermentForm,
                    type: e.target.value as 'ACADEMIC_LEAVE' | 'DEFERMENT' | 'CAMPUS_TRANSFER',
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              >
                <option value="ACADEMIC_LEAVE">Academic Leave (1 Semester)</option>
                <option value="DEFERMENT">Semester Deferment</option>
                <option value="CAMPUS_TRANSFER">Inter-Campus Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                Effective Term / Intake
              </label>
              <input
                type="text"
                value={defermentForm.targetSemester}
                onChange={(e) => setDefermentForm({ ...defermentForm, targetSemester: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                Official Reason
              </label>
              <input
                type="text"
                required
                placeholder="State medical, financial, or academic reason..."
                value={defermentForm.reason}
                onChange={(e) => setDefermentForm({ ...defermentForm, reason: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="py-2 px-4 bg-[#092c60] hover:bg-[#061f46] text-white font-semibold rounded-lg whitespace-nowrap"
            >
              Submit to Dean
            </button>
          </form>

          {changeRequests.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
              {changeRequests.map((req) => (
                <div key={req.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-[#102D50] dark:text-blue-400">
                      {req.changeType.replace(/_/g, ' ')}
                    </p>
                    <p className="text-slate-700 dark:text-slate-200">{req.reason}</p>
                    {req.reviewComment && (
                      <p className="text-slate-500 dark:text-slate-400">Review: {req.reviewComment}</p>
                    )}
                  </div>
                  <PortalStatus status={req.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4. TIMETABLE, CALENDAR & ASSIGNMENTS
  if (activeSection === 'timetable' || activeSection === 'calendar') {
    const days = ['ALL', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const filteredSlots =
      dayFilter === 'ALL'
        ? timetableSlots
        : timetableSlots.filter((s) => s.dayOfWeek.toLowerCase() === dayFilter.toLowerCase());

    return (
      <div className="space-y-5">
        {SectionShellHeader(
          <PortalButton variant="secondary" onClick={() => window.print()}>
            <Printer size={14} /> Print Timetable
          </PortalButton>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <CalendarDays size={16} className="text-[#0866d7] dark:text-blue-400" /> Weekly Lecture &amp; Lab Schedule
            </h3>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {days.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setDayFilter(day)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    dayFilter === day
                      ? 'bg-white dark:bg-slate-900 text-[#092c60] dark:text-white font-semibold shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {day === 'ALL' ? 'Full Week' : day}
                </button>
              ))}
            </div>
          </div>

          {sectionLoading ? (
            <SkeletonCardList items={3} columns={1} showMeta showAction={false} label="Loading class timetable..." />
          ) : filteredSlots.length === 0 ? (
            <PortalEmptyState
              title="No timetable sessions scheduled"
              description="Classes appear here once your approved units are timetabled for this day."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSlots.map((slot) => (
                <div
                  key={slot.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-mono font-bold text-[#0866d7] dark:text-blue-400">
                      {slot.dayOfWeek} · {slot.startTime} – {slot.endTime} · {slot.unitCode}
                    </p>
                    <strong className="text-sm text-slate-900 dark:text-slate-100 block">
                      {slot.unitTitle}
                    </strong>
                    <span className="text-slate-600 dark:text-slate-300">
                      {slot.lecturerName} · {slot.sessionType}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium shrink-0">
                    <MapPin size={14} className="text-slate-600 dark:text-slate-300" aria-hidden="true" />
                    <span>{slot.roomName}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {activeSection === 'calendar' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Scheduled Examination Sittings
            </h3>
            {examTimetable.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No examination sittings are scheduled for your registered units right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {examTimetable.map((ex) => (
                  <div key={ex.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-[#0866d7] dark:text-blue-400">
                        {ex.scheduledDate} · {ex.startTime} ({ex.durationMinutes} min) · {ex.examBody}
                      </p>
                      <strong className="text-sm text-slate-900 dark:text-slate-100 block">
                        {ex.moduleCode} — {ex.title}
                      </strong>
                      <span className="text-slate-600 dark:text-slate-300">
                        {ex.campusName} · {ex.room}
                      </span>
                    </div>
                    <PortalStatus status={ex.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Assessments & Coursework Submissions */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Active Assessments &amp; Coursework Deadlines
          </h3>
          {assessments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No active coursework or CAT deadlines on your schedule yet.
            </p>
          ) : (
            <div className="space-y-3">
              {assessments.map((asg) => (
                <div
                  key={asg.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/70 space-y-3 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[#092c60] dark:text-blue-300 font-bold">
                        {asg.unitCode} · {asg.kind} · {asg.status}
                        {asg.endsAt ? ` · Due ${new Date(asg.endsAt).toLocaleDateString()}` : ''}
                      </p>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                        {asg.title}
                      </h4>
                      {asg.totalMarks && (
                        <p className="text-slate-600 dark:text-slate-300">
                          Total Marks: {asg.totalMarks}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSubmissionId(activeSubmissionId === asg.id ? null : asg.id);
                        setSubmissionText('');
                        setSubmissionFile(null);
                      }}
                      className="px-3.5 py-2 bg-[#0866d7] hover:bg-[#0652b3] text-white font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <UploadCloud size={14} /> Upload Submission
                    </button>
                  </div>

                  {activeSubmissionId === asg.id && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!submissionFile && !submissionText.trim()) {
                          return onNotify('err', 'Attach a file or enter submission notes.');
                        }
                        setSubmittingWork(true);
                        try {
                          const contentBase64 = submissionFile
                            ? await fileToBase64(submissionFile)
                            : btoa(unescape(encodeURIComponent(submissionText)));
                          await apiJson('/api/documents/upload', {
                            method: 'POST',
                            body: JSON.stringify({
                              title: `${asg.unitCode} — ${asg.title}`,
                              fileName: submissionFile?.name ?? `${asg.code}_submission.txt`,
                              mimeType: submissionFile?.type || 'text/plain',
                              sizeBytes: submissionFile?.size ?? submissionText.length,
                              contentBase64,
                              category: 'ASSIGNMENT_SUBMISSION',
                              recipientLabel: 'Unit Lecturer & Examinations',
                              description: submissionText.trim() || `Coursework submission for ${asg.title}`,
                              moduleKey: 'STUDENT',
                              relatedEntityType: 'ASSESSMENT',
                              relatedEntityId: asg.id,
                              submitNow: true,
                            }),
                          });
                          setActiveSubmissionId(null);
                          setSubmissionText('');
                          setSubmissionFile(null);
                          onNotify('ok', `Coursework uploaded for ${asg.unitCode}.`);
                          onRefresh();
                        } catch (err) {
                          onNotify('err', err instanceof Error ? err.message : 'Upload failed.');
                        } finally {
                          setSubmittingWork(false);
                        }
                      }}
                      className="space-y-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-700"
                    >
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="Enter repository link or lab submission notes..."
                          aria-label="Assignment submission note or link"
                          value={submissionText}
                          onChange={(e) => setSubmissionText(e.target.value)}
                          className="flex-1 px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
                        />
                        <label className="px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0">
                          <UploadCloud size={14} aria-hidden="true" />
                          <span>{submissionFile ? 'Replace File' : 'Attach File'}</span>
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.zip,.txt,.png,.jpg"
                            className="sr-only"
                            onChange={(e) => setSubmissionFile(e.target.files?.[0] ?? null)}
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={submittingWork}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60"
                        >
                          {submittingWork ? 'Uploading...' : 'Confirm Submission'}
                        </button>
                      </div>
                      {submissionFile && (
                        <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                          Selected: {submissionFile.name}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 8. DIGITAL LIBRARY
  if (activeSection === 'library') {
    const filteredBooks = libraryState.books.filter(
      (b) =>
        !libraryQuery.trim() ||
        b.title.toLowerCase().includes(libraryQuery.toLowerCase()) ||
        b.author.toLowerCase().includes(libraryQuery.toLowerCase()) ||
        b.category.toLowerCase().includes(libraryQuery.toLowerCase())
    );

    return (
      <div className="space-y-5">
        {SectionShellHeader(
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg px-3 py-1.5">
              <Search size={14} className="text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <input
                type="text"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="Filter library catalogue..."
                aria-label="Filter library catalogue"
                className="text-xs bg-transparent w-48 text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300"
              />
            </div>
            <PortalButton variant="secondary" onClick={() => void loadSectionData()}>
              <RefreshCw size={14} /> Sync Catalogue
            </PortalButton>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Library Catalogue &amp; Active Loans ({libraryState.loans.length} Loaned)
            </h3>
            {sectionLoading ? (
              <SkeletonCardList items={3} columns={1} showMeta showAction={false} label="Loading library books..." />
            ) : filteredBooks.length === 0 ? (
              <PortalEmptyState
                title="No matching library books"
                description="Try clearing your filter or ask the librarian about new holdings."
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBooks.map((b) => {
                  const hasLoanOrHold =
                    libraryState.loans.some((l) => l.barcode === b.barcode && l.status === 'BORROWED') ||
                    libraryState.reservations.some(
                      (r) => r.barcode === b.barcode && r.status !== 'CANCELLED' && r.status !== 'FULFILLED'
                    );
                  return (
                    <div key={b.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <strong className="text-slate-900 dark:text-slate-100 block">{b.title}</strong>
                        <span className="text-slate-600 dark:text-slate-300">
                          {b.author} · {b.shelfLocation} · {b.availableCopies}/{b.totalCopies} available
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={hasLoanOrHold || b.availableCopies === 0}
                        onClick={async () => {
                          try {
                            await apiJson('/api/library/reservations', {
                              method: 'POST',
                              body: JSON.stringify({ barcode: b.barcode }),
                            });
                            onNotify('ok', `Hold placed on "${b.title}" for circulation desk pickup.`);
                            await loadSectionData();
                          } catch (err) {
                            onNotify('err', err instanceof Error ? err.message : 'Could not reserve book.');
                          }
                        }}
                        className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {hasLoanOrHold ? 'Borrowed / Hold' : 'Reserve Book'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Digital E-Books &amp; Lecture Manuals
            </h3>
            {libraryState.digitalResources.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No digital library packs published yet.
              </p>
            ) : (
              <div className="space-y-3">
                {libraryState.digitalResources.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-2"
                  >
                    <p className="font-mono text-[#0866d7] dark:text-blue-400 font-semibold">
                      {doc.category} · {doc.format} · {doc.unitCode || doc.programme}
                    </p>
                    <strong className="text-sm text-slate-900 dark:text-slate-100 block">
                      {doc.title}
                    </strong>
                    <p className="text-slate-600 dark:text-slate-300">{doc.authorOrSource}</p>
                    <button
                      type="button"
                      onClick={() => {
                        downloadStudentDocument(
                          `${doc.id}_digital_pack.txt`,
                          `HI-TECH DIGITAL LIBRARY\nTitle: ${doc.title}\nSource: ${doc.authorOrSource}\nProgramme: ${doc.programme}\nAccess: ${doc.accessLevel}\n`
                        );
                        onNotify('ok', `Downloaded summary for "${doc.title}".`);
                      }}
                      className="px-3.5 py-1.5 bg-[#092c60] hover:bg-[#061f46] text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Download size={13} /> Download Resource
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 9. DIGITAL STUDENT ID CARD
  if (activeSection === 'student-id') {
    const qrSeed = regNo || 'HCA';
    const qrCells = Array.from(
      { length: 49 },
      (_, idx) => ((idx * 7 + qrSeed.charCodeAt(idx % qrSeed.length)) % 3) !== 0
    );
    return (
      <div className="space-y-5">
        {SectionShellHeader(
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-[#092c60] hover:bg-[#061f46] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Printer size={14} /> Print Student ID
          </button>
        )}

        <div className="max-w-md bg-[#092c60] text-white rounded-2xl p-6 space-y-5 border border-blue-900">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold tracking-wide text-amber-300">HIGHTECH INTERNATIONAL COLLEGE</span>
            <span className="font-mono">{sisProfile?.intakeName || 'OFFICIAL ID'}</span>
          </div>
          <div className="flex items-center gap-4">
            <img
              src={studentAvatarUrl}
              alt={studentName}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-xl object-cover border-2 border-amber-300 shrink-0"
            />
            <div className="space-y-1">
              <h3 className="text-lg font-bold">{studentName}</h3>
              <p className="text-xs font-mono text-amber-300 font-bold">{regNo}</p>
              <p className="text-xs text-blue-100">{studentProgramme}</p>
              <p className="text-xs text-blue-200">{studentCampus}</p>
            </div>
          </div>
          <div className="pt-4 border-t border-white/15 flex items-center justify-between">
            <div className="text-[11px] font-mono text-blue-100 space-y-0.5">
              <div>DEPARTMENT: {studentDept}</div>
              <div>STATUS: {sisProfile?.status ?? 'ACTIVE'}</div>
            </div>
            <div className="bg-white p-1.5 rounded-lg grid grid-cols-7 gap-0.5 shrink-0" aria-label="Student QR Verification">
              {qrCells.map((filled, idx) => (
                <span key={idx} className={`w-1.5 h-1.5 ${filled ? 'bg-[#092c60]' : 'bg-white'}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 10. DOCUMENTS & VERIFICATION UPLOADS
  if (activeSection === 'documents') {
    const officialDocs = [
      {
        title: 'Official Student Identity Record',
        file: `Identity_${regNo.replace(/\//g, '_')}.txt`,
        body: `HI-TECH COLLEGE STUDENT IDENTITY RECORD\nStudent: ${studentName}\nReg No: ${regNo}\nProgramme: ${studentProgramme}\nCampus: ${studentCampus}\nStatus: ${sisProfile?.status ?? 'ACTIVE'}`,
      },
      {
        title: 'Fee Balance Summary Sheet',
        file: `FeeSummary_${regNo.replace(/\//g, '_')}.txt`,
        body: `FEE SUMMARY\nStudent: ${studentName} (${regNo})\nBilled: KES ${feeOverview?.totalFees ?? 0}\nPaid: KES ${feeOverview?.totalPaid ?? 0}\nBalance: KES ${feeOverview?.outstandingBalance ?? 0}`,
      },
      {
        title: 'Examination Standing Record',
        file: `ExamStanding_${regNo.replace(/\//g, '_')}.txt`,
        body: `EXAMINATION STANDING\nStudent: ${studentName} (${regNo})\nAttendance: ${academicProgress?.attendanceRatePct ?? 0}%\nBalance: KES ${feeOverview?.outstandingBalance ?? 0}`,
      },
      {
        title: 'Student Academic Handbook & Integrity Code',
        file: 'HITECH_Student_Handbook.txt',
        body: 'HI-TECH COLLEGE ACADEMIC CODE: 75% minimum class attendance, full fee clearance prior to final examinations, zero tolerance for academic malpractice, Kenya Data Protection Act compliance.',
      },
    ];

    const filteredDocs = dmsDocuments.filter(
      (d) =>
        !docSearch.trim() ||
        d.title.toLowerCase().includes(docSearch.toLowerCase()) ||
        d.category.toLowerCase().includes(docSearch.toLowerCase()) ||
        (d.fileName ?? '').toLowerCase().includes(docSearch.toLowerCase())
    );

    return (
      <div className="space-y-5">
        {SectionShellHeader(
          <PortalButton onClick={() => setShowDocUpload((v) => !v)}>
            <UploadCloud size={15} /> {showDocUpload ? 'Close Upload Form' : 'Quick Registry Upload'}
          </PortalButton>
        )}

        <StudentAdmissionDocuments onNotify={onNotify} />

        <StudentDmsWorkspace onNotify={onNotify} />

        {showDocUpload && (
          <PortalCard
            title="Upload Admission / Compliance Document"
            description="PDF, JPG, PNG, or DOCX evidence stored directly in the institutional DMS."
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!uploadFile) return onNotify('err', 'Please choose a file to upload.');
                setUploadingDoc(true);
                try {
                  const contentBase64 = await fileToBase64(uploadFile);
                  await apiJson('/api/documents/upload', {
                    method: 'POST',
                    body: JSON.stringify({
                      title: uploadTitle.trim() || uploadFile.name,
                      fileName: uploadFile.name,
                      mimeType: uploadFile.type || 'application/pdf',
                      sizeBytes: uploadFile.size,
                      contentBase64,
                      category: uploadDocType,
                      recipientLabel: 'Academic Registrar',
                      description: `Student compliance upload by ${regNo}`,
                      moduleKey: 'STUDENT',
                      relatedEntityType: 'STUDENT_VERIFICATION',
                      relatedEntityId: sisProfile?.id,
                      submitNow: true,
                    }),
                  });
                  onNotify('ok', `Document "${uploadFile.name}" uploaded successfully.`);
                  setUploadFile(null);
                  setUploadTitle('');
                  setShowDocUpload(false);
                  await loadSectionData();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Upload failed.');
                } finally {
                  setUploadingDoc(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs"
            >
              <div>
                <label htmlFor="doc-category-select" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Document Category
                </label>
                <select
                  id="doc-category-select"
                  value={uploadDocType}
                  onChange={(e) => setUploadDocType(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                >
                  <option value="ADMISSION_VERIFICATION">KCSE / Admission Evidence</option>
                  <option value="IDENTIFICATION_COPY">National ID / Birth Certificate</option>
                  <option value="MEDICAL_CLEARANCE">Medical &amp; Fitness Form</option>
                  <option value="OTHER">General Compliance Document</option>
                </select>
              </div>
              <div>
                <label htmlFor="doc-title-input" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Document Title
                </label>
                <input
                  id="doc-title-input"
                  type="text"
                  required
                  placeholder="e.g. Certified KCSE Result Slip"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="doc-file-picker" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Choose File from Device
                </label>
                <input
                  id="doc-file-picker"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-[#092c60] file:text-white file:text-xs file:font-semibold"
                />
              </div>
              <PortalButton type="submit" disabled={uploadingDoc}>
                <UploadCloud size={15} /> {uploadingDoc ? 'Uploading...' : 'Submit to Registrar'}
              </PortalButton>
            </form>
          </PortalCard>
        )}

        <PortalCard
          title="Official Student Record Summaries"
          description="Download verified summaries built directly from your live academic and financial records."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {officialDocs.map((doc) => (
              <div
                key={doc.title}
                className="bg-[#F4F7FB] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {doc.title}
                  </h3>
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                    {doc.file}
                  </p>
                </div>
                <PortalButton
                  onClick={() => {
                    downloadStudentDocument(doc.file, doc.body);
                    onNotify('ok', `Downloaded ${doc.title}.`);
                  }}
                >
                  <Download size={14} /> Download
                </PortalButton>
              </div>
            ))}
          </div>
        </PortalCard>

        <PortalCard
          title="Submitted Verification &amp; DMS Documents"
          description="Monitor Registrar review status and download copies."
        >
          <PortalToolbar
            search={docSearch}
            onSearch={setDocSearch}
            placeholder="Filter documents by title, category, or filename..."
            isRefreshing={docsRefreshing}
            onRefresh={async () => {
              setDocsRefreshing(true);
              await loadSectionData();
              setDocsRefreshing(false);
              onNotify('ok', 'Verification document queue synchronized.');
            }}
            onAdd={() => setShowDocUpload(true)}
            addLabel="Upload Document"
          />

          {docsRefreshing ? (
            <SkeletonCardList
              items={3}
              columns={1}
              showMeta
              label="Refreshing verification documents..."
            />
          ) : filteredDocs.length === 0 ? (
            <PortalEmptyState
              title="No matching documents found"
              description="Try clearing your search filter or upload a compliance file."
              actionLabel="Upload New Document"
              onAction={() => setShowDocUpload(true)}
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredDocs.map((ud) => (
                <div
                  key={ud.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <strong className="text-sm text-slate-900 dark:text-slate-100 block truncate">
                      {ud.title}
                    </strong>
                    <p className="font-mono text-slate-600 dark:text-slate-300">
                      {ud.referenceNumber} · {ud.category}
                      {ud.issuedAt ? ` · ${new Date(ud.issuedAt).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <PortalStatus status={ud.status} />
                    <PortalButton
                      variant="secondary"
                      onClick={async () => {
                        try {
                          const signed = await apiJson<{ downloadUrl?: string }>(
                            `/api/documents/${encodeURIComponent(ud.id)}/download-url`
                          );
                          if (signed.downloadUrl && typeof window !== 'undefined') {
                            window.location.assign(signed.downloadUrl);
                            return;
                          }
                          downloadStudentDocument(
                            `${ud.referenceNumber}.txt`,
                            `${ud.title}\nReference: ${ud.referenceNumber}\nCategory: ${ud.category}\nStatus: ${ud.status}\n`
                          );
                        } catch (err) {
                          onNotify('err', err instanceof Error ? err.message : 'Download unavailable.');
                        }
                      }}
                    >
                      <Download size={13} /> Download
                    </PortalButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </PortalCard>
      </div>
    );
  }

  // 11. STUDENT SUPPORT, LECTURER INQUIRIES & HOSTELS/WELFARE
  if (activeSection === 'support') {
    const studentHostels = hostelsState.hostels.filter(
      (h) => h.active && h.occupancyPolicy !== 'STAFF_ONLY'
    );
    const enrolledUnits =
      officialUnitsData?.registrations?.flatMap((r) => r.units) ??
      sisData?.registeredUnits ??
      [];
    const lecturerMessages = supportTickets.filter(
      (t) =>
        t.subject.startsWith('[Lecturer Inquiry') ||
        t.category === 'EXAMS_RESULTS'
    );

    return (
      <div className="space-y-5">
        {SectionShellHeader(
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setSupportTab('tickets')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                supportTab === 'tickets'
                  ? 'bg-white dark:bg-slate-900 text-[#092c60] dark:text-white font-semibold shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Helpdesk Tickets
            </button>
            <button
              type="button"
              onClick={() => setSupportTab('lecturers')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                supportTab === 'lecturers'
                  ? 'bg-white dark:bg-slate-900 text-[#092c60] dark:text-white font-semibold shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Message Lecturer
            </button>
            <button
              type="button"
              onClick={() => setSupportTab('welfare')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                supportTab === 'welfare'
                  ? 'bg-white dark:bg-slate-900 text-[#092c60] dark:text-white font-semibold shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Hostels &amp; Welfare
            </button>
          </div>
        )}

        {supportTab === 'tickets' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const created = await apiJson<SupportTicket>('/api/support/tickets', {
                    method: 'POST',
                    body: JSON.stringify(ticketForm),
                  });
                  setTicketForm({ ...ticketForm, subject: '', description: '' });
                  onNotify('ok', `Support ticket ${created.ticketRef} created.`);
                  await loadSectionData();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Could not create ticket.');
                }
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Raise Student Helpdesk Ticket
              </h3>
              <select
                value={ticketForm.category}
                onChange={(e) =>
                  setTicketForm({ ...ticketForm, category: e.target.value as SupportTicketCategory })
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              >
                <option value="EXAMS_RESULTS">Examinations, CATs &amp; Results</option>
                <option value="FEES_INVOICING">Finance, Invoicing &amp; Fee Receipt</option>
                <option value="LIBRARY_ELEARNING">Digital Library &amp; E-Learning</option>
                <option value="PORTAL_TECH">Portal &amp; Technical Access</option>
                <option value="ACCOUNT_ACCESS">Account &amp; Password Access</option>
                <option value="HOSTEL_GENERAL">Hostel &amp; Student Services</option>
                <option value="DOCUMENTS">Letters &amp; Official Documents</option>
              </select>
              <input
                type="text"
                required
                placeholder="Ticket subject"
                value={ticketForm.subject}
                onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
              <textarea
                rows={3}
                required
                placeholder="Describe your request clearly..."
                value={ticketForm.description}
                onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
              <button type="submit" className="px-4 py-2 bg-[#092c60] text-white font-semibold rounded-lg">
                Submit Support Ticket
              </button>
            </form>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                My Support Tickets ({supportTickets.length})
              </h3>
              {supportTickets.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">
                  No helpdesk tickets opened yet.
                </p>
              ) : (
                supportTickets.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1"
                  >
                    <div className="flex justify-between font-mono text-slate-600 dark:text-slate-300">
                      <span className="font-bold text-[#092c60] dark:text-blue-300">{t.ticketRef}</span>
                      <span>{t.status} · Priority {t.priority}</span>
                    </div>
                    <strong className="text-slate-900 dark:text-slate-100 block">{t.subject}</strong>
                    <p className="text-slate-600 dark:text-slate-300">{t.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {supportTab === 'lecturers' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const unitPrefix = msgForm.unitCode ? `[Lecturer Inquiry · ${msgForm.unitCode}] ` : '[Lecturer Inquiry] ';
                  await apiJson('/api/support/tickets', {
                    method: 'POST',
                    body: JSON.stringify({
                      category: 'EXAMS_RESULTS',
                      subject: `${unitPrefix}${msgForm.subject}`,
                      description: msgForm.body,
                    }),
                  });
                  setMsgForm({ ...msgForm, subject: '', body: '' });
                  onNotify('ok', `Academic inquiry submitted for ${msgForm.unitCode || 'lecturer review'}.`);
                  await loadSectionData();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Could not send message.');
                }
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Message Academic Unit Desk
              </h3>
              <select
                value={msgForm.unitCode}
                onChange={(e) => setMsgForm({ ...msgForm, unitCode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              >
                {enrolledUnits.length === 0 ? (
                  <option value="">General Academic Department</option>
                ) : (
                  enrolledUnits.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.code} — {u.title}
                    </option>
                  ))
                )}
              </select>
              <input
                type="text"
                required
                placeholder="Subject"
                value={msgForm.subject}
                onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
              <textarea
                rows={3}
                required
                placeholder="Write your academic message..."
                value={msgForm.body}
                onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
              <button
                type="submit"
                className="w-full py-2 bg-[#092c60] text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Send size={13} /> Send Message
              </button>
            </form>

            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
              {lecturerMessages.length === 0 ? (
                <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                  No academic inquiries sent yet.
                </div>
              ) : (
                lecturerMessages.map((m) => (
                  <div key={m.id} className="p-4 space-y-1 text-xs">
                    <div className="flex justify-between font-mono text-slate-600 dark:text-slate-300">
                      <span>{m.ticketRef} · {m.status}</span>
                      <span>{new Date(m.createdAt).toLocaleDateString()}</span>
                    </div>
                    <strong className="text-sm text-slate-900 dark:text-slate-100 block">{m.subject}</strong>
                    <p className="text-slate-600 dark:text-slate-300">{m.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {supportTab === 'welfare' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!hostelApp.hostelId) {
                  return onNotify('err', 'No active hostel block selected.');
                }
                try {
                  await apiJson('/api/hostels/applications', {
                    method: 'POST',
                    body: JSON.stringify({
                      hostelId: hostelApp.hostelId,
                      branch: studentCampus,
                      startDate: hostelApp.startDate || undefined,
                      endDate: hostelApp.endDate || undefined,
                      reason: hostelApp.reason,
                    }),
                  });
                  setHostelApp((prev) => ({ ...prev, reason: '' }));
                  onNotify('ok', 'Hostel accommodation application submitted.');
                  await loadSectionData();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Application failed.');
                }
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Apply for Campus Accommodation
              </h3>
              <select
                value={hostelApp.hostelId}
                onChange={(e) => setHostelApp({ ...hostelApp, hostelId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              >
                {studentHostels.length === 0 ? (
                  <option value="">No hostels available</option>
                ) : (
                  studentHostels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.branch} · {h.occupancyPolicy})
                    </option>
                  ))
                )}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={hostelApp.startDate}
                  onChange={(e) => setHostelApp({ ...hostelApp, startDate: e.target.value })}
                  aria-label="Accommodation start date"
                  className="px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-mono"
                />
                <input
                  type="date"
                  value={hostelApp.endDate}
                  onChange={(e) => setHostelApp({ ...hostelApp, endDate: e.target.value })}
                  aria-label="Accommodation end date"
                  className="px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-mono"
                />
              </div>
              <textarea
                rows={2}
                required
                placeholder="Room preference or medical/proximity note..."
                value={hostelApp.reason}
                onChange={(e) => setHostelApp({ ...hostelApp, reason: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
              <button
                type="submit"
                disabled={studentHostels.length === 0}
                className="px-4 py-2 bg-[#092c60] text-white font-semibold rounded-lg disabled:opacity-50"
              >
                Submit Hostel Application
              </button>

              {(hostelsState.allocations.length > 0 || hostelsState.applications.length > 0) && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  {hostelsState.allocations.map((al) => {
                    const hostel = hostelsState.hostels.find((h) => h.id === al.hostelId);
                    const room = hostelsState.rooms.find((r) => r.id === al.roomId);
                    const bed = hostelsState.beds.find((b) => b.id === al.bedId);
                    return (
                      <div
                        key={al.id}
                        className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                      >
                        <strong>
                          {hostel?.name ?? al.hostelId} · Room {room?.roomCode ?? al.roomId} · Bed{' '}
                          {bed?.bedCode ?? al.bedId}
                        </strong>
                        <span className="block font-mono text-[11px]">
                          {al.status} · {al.startDate} to {al.endDate}
                        </span>
                      </div>
                    );
                  })}
                  {hostelsState.applications.map((ap) => (
                    <div
                      key={ap.id}
                      className="flex justify-between py-1 font-mono text-[11px] text-slate-700 dark:text-slate-200"
                    >
                      <span>{ap.reference}</span>
                      <span className="text-[#0866d7] dark:text-blue-400 font-bold">{ap.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiJson('/api/hostels/support-cases', {
                    method: 'POST',
                    body: JSON.stringify({
                      category: welfareForm.category,
                      restricted: true,
                      subject: welfareForm.subject,
                      description: welfareForm.description,
                    }),
                  });
                  setWelfareForm({ ...welfareForm, subject: '', description: '' });
                  onNotify('ok', 'Confidential welfare request sent to Student Services.');
                  await loadSectionData();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Submission failed.');
                }
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Confidential Counselling &amp; Welfare
              </h3>
              <select
                value={welfareForm.category}
                onChange={(e) =>
                  setWelfareForm({ ...welfareForm, category: e.target.value as SupportRequestCategory })
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              >
                <option value="COUNSELLING">Confidential Counselling Appointment</option>
                <option value="ACCOMMODATION_WELFARE">Accommodation &amp; Residence Welfare</option>
                <option value="FINANCIAL_AID">Financial Aid / Bursary Support</option>
                <option value="HEALTH_REFERRAL">Health &amp; Medical Referral</option>
                <option value="GENERAL_SUPPORT">General Welfare Support</option>
              </select>
              <input
                type="text"
                required
                placeholder="Confidential request subject"
                value={welfareForm.subject}
                onChange={(e) => setWelfareForm({ ...welfareForm, subject: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
              <textarea
                rows={2}
                required
                placeholder="Private note for college counsellor..."
                value={welfareForm.description}
                onChange={(e) => setWelfareForm({ ...welfareForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
              />
              <button type="submit" className="px-4 py-2 bg-[#092c60] text-white font-semibold rounded-lg">
                Submit Confidential Request
              </button>

              {hostelsState.supportRequests.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  {hostelsState.supportRequests.map((w) => (
                    <div
                      key={w.id}
                      className="flex justify-between font-mono text-[11px] text-slate-700 dark:text-slate-200"
                    >
                      <span>{w.caseRef} · {w.subject}</span>
                      <span className="font-bold text-[#092c60] dark:text-blue-300">{w.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>

            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                  Restricted Counselling &amp; Welfare Document Upload (Admin Blocked)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Attach referral letters, medical notes, or bursary welfare evidence directly to the Student Welfare &amp; Counselling Desk under RESTRICTED access.
                </p>
              </div>
              <UniversalDocumentUploader
                moduleKey="STUDENT"
                fixedCategory="STUDENT_WELFARE_CONFIDENTIAL"
                isStudent={true}
                lockConfidentiality={true}
                compact={true}
                defaultRecipient="Student Counsellor / Welfare Desk"
                relatedEntityType="WELFARE_SUPPORT"
                onUploaded={(res) => {
                  onNotify(
                    'ok',
                    `Confidential welfare document "${res.document.title}" uploaded securely (RESTRICTED).`
                  );
                }}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // 12. NOTIFICATIONS CENTER
  if (activeSection === 'notifications') {
    const getNotificationTarget = (category: string, title: string): StudentPortalSection => {
      const lower = title.toLowerCase();
      if (category === 'FINANCE' || lower.includes('fee') || lower.includes('receipt')) return 'finance';
      if (category === 'CAREERS' || lower.includes('attachment')) return 'attachment';
      if (category === 'WELFARE' || lower.includes('hostel')) return 'support';
      if (category === 'SECURITY') return 'settings';
      if (lower.includes('exam') || lower.includes('cat') || lower.includes('practical')) return 'examinations';
      return 'timetable';
    };

    return (
      <div className="space-y-5">
        {SectionShellHeader(
          <div className="flex flex-wrap items-center gap-2">
            <PortalButton variant="secondary" onClick={() => void loadSectionData()}>
              <RefreshCw size={14} /> Refresh
            </PortalButton>
            <button
              type="button"
              onClick={async () => {
                try {
                  await apiJson('/api/notifications/read-all', { method: 'POST' });
                  onNotify('ok', 'All notifications marked read.');
                  await loadSectionData();
                  onRefresh();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Unable to mark read.');
                }
              }}
              className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              Mark All Read
            </button>
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {sectionLoading ? (
            <div className="p-4">
              <SkeletonCardList items={3} columns={1} showMeta showAction={false} label="Loading notifications..." />
            </div>
          ) : notificationsList.length === 0 ? (
            <div className="p-6">
              <PortalEmptyState
                title="No notifications yet"
                description="Academic updates, financial receipts, and registry notices appear here."
              />
            </div>
          ) : (
            notificationsList.map((n) => {
              const targetSection = getNotificationTarget(n.category, n.title);
              const isRead = Boolean(n.readAt);
              return (
                <div
                  key={n.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <p className="font-mono text-slate-600 dark:text-slate-300">
                      <span className="font-bold text-[#1769AA] dark:text-blue-400">{n.category}</span> ·{' '}
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                    <strong
                      className={`block mt-0.5 text-sm ${
                        isRead ? 'text-slate-700 dark:text-slate-200' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {n.title}
                    </strong>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!isRead) {
                          await apiJson(`/api/notifications/${encodeURIComponent(n.id)}/read`, {
                            method: 'POST',
                          }).catch(() => null);
                        }
                        onNavigate(targetSection);
                      }}
                      className="px-3 py-1.5 bg-[#102D50] hover:bg-[#1769AA] text-white rounded-lg font-semibold whitespace-nowrap"
                    >
                      Open Section
                    </button>
                    {!isRead && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiJson(`/api/notifications/${encodeURIComponent(n.id)}/read`, {
                            method: 'POST',
                          }).catch(() => null);
                          await loadSectionData();
                          onRefresh();
                        }}
                        className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg font-semibold whitespace-nowrap"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // 13. SETTINGS, APPEARANCE, PASSWORD & GUARDIAN LINKING
  if (activeSection === 'settings') {
    const guardians = sisData?.guardians ?? [];
    const securityEvents = securityStatus?.recentEvents ?? [];

    return (
      <div className="space-y-5">
        {SectionShellHeader()}

        <PortalCard
          title="Portal Appearance & Accessibility"
          description="Switch cleanly between Light and Dark themes, adjust reading text scale, or reduce motion animations across all modules."
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => setTheme('light')}
                className={`p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${
                  theme === 'light'
                    ? 'border-[#1769AA] bg-[#eef4fd] text-[#102D50]'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white text-[#E8B44A] border border-slate-200 flex items-center justify-center">
                    <Sun size={18} />
                  </div>
                  <div>
                    <strong className="block text-sm font-bold">Light Mode</strong>
                    <span className="text-[11px] opacity-85">Bright crisp university workspace</span>
                  </div>
                </div>
                {theme === 'light' && <PortalStatus status="Approved" />}
              </button>

              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme('dark')}
                className={`p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${
                  theme === 'dark'
                    ? 'border-[#1769AA] bg-slate-800 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#102D50] text-[#E8B44A] flex items-center justify-center">
                    <Moon size={18} />
                  </div>
                  <div>
                    <strong className="block text-sm font-bold">Dark Mode</strong>
                    <span className="text-[11px] opacity-85">Reduced-glare evening study theme</span>
                  </div>
                </div>
                {theme === 'dark' && <PortalStatus status="Approved" />}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <strong className="block text-slate-900 dark:text-white">Portal Text Size</strong>
                  <span className="text-slate-600 dark:text-slate-300">Adjust base reading scale</span>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl">
                  {(
                    [
                      { id: 'standard', label: 'Standard' },
                      { id: 'comfortable', label: 'Comfortable' },
                      { id: 'large', label: 'Large' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={textScale === opt.id}
                      onClick={() => {
                        setTextScale(opt.id);
                        onNotify('ok', `Text scale updated to ${opt.label}.`);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                        textScale === opt.id
                          ? 'bg-[#102D50] text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 cursor-pointer">
                <span>
                  <strong className="block text-slate-900 dark:text-white">Reduce Portal Motion</strong>
                  <span className="text-slate-600 dark:text-slate-300">
                    Disable smooth scrolling and UI transitions for accessibility
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={reducedMotion}
                  onChange={(e) => {
                    setReducedMotion(e.target.checked);
                    onNotify('ok', `Reduced motion ${e.target.checked ? 'enabled' : 'disabled'}.`);
                  }}
                />
              </label>
            </div>
          </div>
        </PortalCard>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#1769AA] dark:text-blue-400" /> Password &amp; Session Security
            </h3>

            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Email Verification</span>
                <strong className="text-slate-900 dark:text-white">
                  {securityStatus?.emailVerified ? 'Verified' : 'Pending / Unverified'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">MFA Status</span>
                <strong className="text-slate-900 dark:text-white">
                  {securityStatus?.mfaEnabled ? 'Enabled' : 'Standard Password'}
                </strong>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newPassword.length < 8) {
                  return onNotify('err', 'New password must be at least 8 characters long.');
                }
                try {
                  await apiJson('/api/auth/password/change', {
                    method: 'POST',
                    body: JSON.stringify({ currentPassword, newPassword }),
                  });
                  setCurrentPassword('');
                  setNewPassword('');
                  onNotify('ok', 'Portal password updated cleanly.');
                  await loadSectionData();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Password change failed.');
                }
              }}
              className="space-y-2.5 pt-1"
            >
              <input
                type="password"
                required
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
              <div className="flex gap-2">
                <input
                  type="password"
                  required
                  placeholder="New password (min 8 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
                <PortalButton type="submit">Update Password</PortalButton>
              </div>
            </form>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users size={16} className="text-[#1769AA] dark:text-blue-400" /> Student-Authorized Guardian Access
            </h3>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!sisProfile) return onNotify('err', 'Student master profile unavailable.');
                try {
                  await apiJson(`/api/sis/students/${encodeURIComponent(sisProfile.id)}/guardians`, {
                    method: 'POST',
                    body: JSON.stringify({
                      fullName: guardianForm.fullName,
                      relationship: guardianForm.relationship,
                      phoneNumber: guardianForm.phoneNumber,
                      email: guardianForm.email,
                      portalAccess: true,
                    }),
                  });
                  setGuardianForm({
                    fullName: '',
                    relationship: 'Parent / Guardian',
                    phoneNumber: '',
                    email: '',
                  });
                  onNotify('ok', 'Guardian linked and portal consent granted.');
                  await loadSectionData();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Could not link guardian.');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            >
              <input
                type="text"
                required
                placeholder="Guardian full name"
                value={guardianForm.fullName}
                onChange={(e) => setGuardianForm({ ...guardianForm, fullName: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
              <input
                type="email"
                required
                placeholder="guardian.email@example.com"
                value={guardianForm.email}
                onChange={(e) => setGuardianForm({ ...guardianForm, email: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                required
                placeholder="Guardian phone"
                value={guardianForm.phoneNumber}
                onChange={(e) => setGuardianForm({ ...guardianForm, phoneNumber: e.target.value })}
                className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono"
              />
              <PortalButton type="submit">Link Guardian</PortalButton>
            </form>

            <div className="space-y-1.5">
              {guardians.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">
                  No guardians linked to your portal access yet.
                </p>
              ) : (
                guardians.map((g) => {
                  const hasConsent = g.consentPref ? Boolean(g.consentPref.portalAccess) : g.portalAccess;
                  return (
                    <div
                      key={g.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                    >
                      <span>
                        <strong className="text-slate-900 dark:text-white">{g.fullName}</strong> ({g.relationship} ·{' '}
                        {hasConsent ? 'Active Access' : 'Revoked'})
                      </span>
                      {hasConsent ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRevokeGuardianTarget({ id: g.id, parentName: g.fullName })
                          }
                          className="text-red-600 dark:text-red-400 font-semibold hover:underline"
                        >
                          Revoke
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!sisProfile) return;
                            await apiJson(
                              `/api/sis/students/${encodeURIComponent(sisProfile.id)}/guardians/${encodeURIComponent(g.id)}/consent`,
                              {
                                method: 'PATCH',
                                body: JSON.stringify({
                                  portalAccess: true,
                                  canViewAttendance: true,
                                  canViewFees: true,
                                  canViewResults: true,
                                  canReceiveNotices: true,
                                  guardianName: g.fullName,
                                }),
                              }
                            ).catch(() => null);
                            await loadSectionData();
                          }}
                          className="text-[#1769AA] dark:text-blue-400 font-semibold hover:underline"
                        >
                          Restore Access
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Lock size={15} className="text-[#1769AA] dark:text-blue-400" /> Account Security Events
          </h3>
          {securityEvents.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No recent security audit events recorded.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-52 overflow-y-auto text-xs font-mono">
              {securityEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-1.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-2 text-slate-600 dark:text-slate-300"
                >
                  <span className="tabular-nums">{new Date(ev.createdAt).toLocaleString()}</span>
                  <span className="font-bold text-[#102D50] dark:text-blue-400">{ev.eventType}</span>
                  {ev.summary && <span>— {ev.summary}</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        <PortalConfirmDialog
          isOpen={Boolean(revokeGuardianTarget)}
          title="Revoke Guardian Portal Access?"
          message={`Are you sure you want to revoke portal visibility for ${revokeGuardianTarget?.parentName}? They will no longer view your fees, grades, or attendance unless restored.`}
          confirmLabel="Revoke Access"
          cancelLabel="Keep Access"
          onConfirm={async () => {
            if (revokeGuardianTarget && sisProfile) {
              try {
                await apiJson(
                  `/api/sis/students/${encodeURIComponent(sisProfile.id)}/guardians/${encodeURIComponent(revokeGuardianTarget.id)}/consent`,
                  {
                    method: 'PATCH',
                    body: JSON.stringify({
                      portalAccess: false,
                      canViewAttendance: false,
                      canViewFees: false,
                      canViewResults: false,
                      canReceiveNotices: false,
                      guardianName: revokeGuardianTarget.parentName,
                    }),
                  }
                );
                onNotify('ok', `Revoked guardian access for ${revokeGuardianTarget.parentName}.`);
                await loadSectionData();
              } catch (err) {
                onNotify('err', err instanceof Error ? err.message : 'Unable to revoke consent.');
              }
            }
            setRevokeGuardianTarget(null);
          }}
          onCancel={() => setRevokeGuardianTarget(null)}
        />
      </div>
    );
  }

  // 14. COLLEGE INFORMATION
  return (
    <div className="space-y-5">
      {SectionShellHeader()}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-2">
        <div className="min-h-[240px]">
          <img
            src={campusHeroUrl}
            alt="HIGHTECH INTERNATIONAL COLLEGE Nairobi Main Campus"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="p-6 space-y-3 text-xs">
          <p className="font-semibold text-[#0866d7] dark:text-blue-400">
            Nairobi Main Campus · Innovation &amp; ICT Centre
          </p>
          <h3 className="text-lg font-bold text-[#092c60] dark:text-white">
            HIGHTECH INTERNATIONAL COLLEGE Academic &amp; Student Services
          </h3>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            TVET-registered and KNEC/CDACC/KASNEB accredited examination centre equipping learners in Software Engineering, Cybersecurity, Cloud Computing, and Business Systems.
          </p>
          <div className="pt-2 space-y-1.5 text-slate-700 dark:text-slate-200 font-medium">
            <div className="flex items-center gap-2">
              <Clock size={14} className="text-[#0866d7] dark:text-blue-400" /> Mon – Sat: 07:30 AM – 08:30 PM EAT
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={14} className="text-[#0866d7] dark:text-blue-400" /> Innovation Hub, Academic Wing, Nairobi
            </div>
            <div className="flex items-center gap-2">
              <Mail size={14} className="text-[#0866d7] dark:text-blue-400" /> registrar@hitech.ac.ke
            </div>
          </div>
        </div>
      </div>
      <CampusDirections />
    </div>
  );
}
