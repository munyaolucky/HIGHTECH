import type { StaffOperationalEntry } from '../../../src/services/staffPortalService.ts';
import type {
  AISupportConversation,
  AISupportKnowledgeArticle,
  AISupportQuotaTracker,
  GeneralSupportTicket,
  SupportAuditEntry,
} from '../../../src/types/aiSupportCentre.ts';
import type {
  DocumentAccessPolicy,
  DocumentCategory,
  InstitutionalDocument,
  QualityEvidence,
  QualityFinding,
  QualityFramework,
  QualityReviewCycle,
} from '../../../src/types/campusOps.ts';
import type {
  AdmissionsEnquiry,
  CampusAppointment,
  CampusServiceDefinition,
  ComplianceObligation,
  DataQualityFinding,
  DigitalCredential,
  InstitutionalPolicy,
} from '../../../src/types/campusServices.ts';
import type {
  AlumniProfile,
  ClubMembership,
  CommunityEvent,
  ElectionBallot,
  ElectionCandidate,
  ElectionDispute,
  ElectionParticipation,
  ElectionVote,
  StudentClub,
  StudentElection,
  VolunteerProject,
} from '../../../src/types/community.ts';
import type {
  Hostel,
  HostelAllocation,
  HostelAnnouncement,
  HostelApplication,
  HostelBed,
  HostelCharge,
  HostelMaintenanceRequest,
  HostelRoom,
  HostelVisitor,
  StudentServiceRequest,
} from '../../../src/types/hostels.ts';
import type {
  StaffAttendanceRecord,
  StaffContract,
  StaffLeaveRequest,
  StaffMember,
  StaffWorkload,
} from '../../../src/types/hr.ts';
import type { BookLoan, DigitalResource, LibraryBook } from '../../../src/types/index.ts';

export interface HrModuleState {
  staff: StaffMember[];
  contracts: StaffContract[];
  leaveRequests: StaffLeaveRequest[];
  attendance: StaffAttendanceRecord[];
  workloads: StaffWorkload[];
  auditLog: { id: string; actor: string; action: string; timestamp: string }[];
}

export interface LibraryReservationRecord {
  id: string;
  barcode: string;
  bookTitle: string;
  studentRegNo: string;
  studentName: string;
  status: 'PENDING' | 'READY' | 'FULFILLED' | 'CANCELLED';
  createdAt: string;
}

export interface LibraryModuleState {
  books: LibraryBook[];
  loans: BookLoan[];
  reservations: LibraryReservationRecord[];
  digitalResources: DigitalResource[];
  auditLog: { id: string; actor: string; action: string; timestamp: string }[];
}

export interface HostelsModuleState {
  hostels: Hostel[];
  rooms: HostelRoom[];
  beds: HostelBed[];
  applications: HostelApplication[];
  allocations: HostelAllocation[];
  maintenance: HostelMaintenanceRequest[];
  visitors: HostelVisitor[];
  charges: HostelCharge[];
  supportRequests: StudentServiceRequest[];
  announcements: HostelAnnouncement[];
  auditLog: { id: string; actor: string; action: string; timestamp: string }[];
}

export interface CampusServicesModuleState {
  credentials: DigitalCredential[];
  enquiries: AdmissionsEnquiry[];
  lastPublicEnquiryMs: number;
  services: CampusServiceDefinition[];
  appointments: CampusAppointment[];
  policies: InstitutionalPolicy[];
  obligations: ComplianceObligation[];
  dataQualityFindings: DataQualityFinding[];
}

export interface CommunityModuleState {
  elections: StudentElection[];
  candidates: ElectionCandidate[];
  participations: ElectionParticipation[];
  ballots: ElectionBallot[];
  votes: ElectionVote[];
  disputes: ElectionDispute[];
  clubs: StudentClub[];
  memberships: ClubMembership[];
  events: CommunityEvent[];
  projects: VolunteerProject[];
  alumni: AlumniProfile[];
}

export interface QualityModuleState {
  documents: InstitutionalDocument[];
  frameworks: QualityFramework[];
  reviews: QualityReviewCycle[];
  evidence: QualityEvidence[];
  findings: QualityFinding[];
}

export interface SupportModuleState {
  articles: AISupportKnowledgeArticle[];
  conversations: AISupportConversation[];
  quota: AISupportQuotaTracker;
  tickets: GeneralSupportTicket[];
  auditLog: SupportAuditEntry[];
}

export type StaffOperationalEntryRecord = StaffOperationalEntry & {
  createdById?: string;
  createdByRole?: string;
  updatedAt?: string;
  reviewedByName?: string;
};

export const BROAD_DOC_POLICY_ALLOWED_CATEGORIES: DocumentCategory[] = [
  'academics',
  'library',
  'website-media',
  'policies-forms',
];

export const PUBLIC_DOC_POLICY_ALLOWED_CATEGORIES: DocumentCategory[] = [
  'library',
  'website-media',
  'policies-forms',
];

export function isBroadDocPolicy(policy: DocumentAccessPolicy): boolean {
  return policy === 'AUTHENTICATED' || policy === 'STAFF_ONLY' || policy === 'PUBLIC';
}

export function getNairobiTodayDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function computeChecksumChar(payload: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let sum = 0;
  for (let i = 0; i < payload.length; i++) {
    sum = (sum + payload.charCodeAt(i) * (i + 7)) % alphabet.length;
  }
  return alphabet[sum];
}

export function generateChecksummedCredentialCode(year: number, seq: number): string {
  const core = `HTC-${year}-${String(seq).padStart(4, '0')}`;
  return `${core}-${computeChecksumChar(core)}7`;
}

export function createHrModuleSeed(): HrModuleState {
  return {
    staff: [
      {
        id: 'stf-1',
        userId: 'usr-lecturer-kamau',
        employeeNumber: 'HCA/STAFF/2026/001',
        fullName: 'Eng. Peter Kamau Njoroge',
        email: 'pkamau@hitech.ac.ke',
        branch: 'Nairobi Main Campus',
        department: 'School of Computing & Informatics',
        jobTitle: 'Senior ICT & AI Lecturer',
        employmentType: 'FULL_TIME',
        status: 'ACTIVE',
        joiningDate: '2024-01-08',
        workLocation: 'Academic Towers Floor 4, Lab 3',
        linkedDocumentRefs: ['DOC-HR-2026-001 (Academic Credentials)', 'DOC-HR-2026-004 (TVETA Trainer License)'],
      },
      {
        id: 'stf-2',
        userId: 'usr-hr-primary',
        employeeNumber: 'HCA/STAFF/2026/002',
        fullName: 'Beatrice Wanjiku Mwangi',
        email: 'bwmwangi@hitech.ac.ke',
        branch: 'Nairobi Main Campus',
        department: 'Human Resources & Administration',
        jobTitle: 'Human Resources Officer',
        employmentType: 'FULL_TIME',
        status: 'ACTIVE',
        joiningDate: '2023-06-01',
        workLocation: 'Admin Suite 2B',
        linkedDocumentRefs: ['DOC-HR-2026-007 (IHRM Practising Certificate)'],
      },
      {
        id: 'stf-3',
        userId: 'usr-trainer-aisha',
        employeeNumber: 'HCA/STAFF/2026/003',
        fullName: 'Aisha Hassan Mohamed',
        email: 'amohamed@hitech.ac.ke',
        branch: 'Mombasa Coastal Campus',
        department: 'School of Business Studies',
        jobTitle: 'KASNEB & Business Trainer',
        employmentType: 'CONTRACT',
        status: 'PROBATION',
        joiningDate: '2026-08-01',
        probationEndDate: '2027-01-31',
        workLocation: 'Mombasa Moi Avenue Block',
        linkedDocumentRefs: ['DOC-HR-2026-012 (CPA-K Certificate)'],
      },
    ],
    contracts: [
      {
        id: 'cnt-1',
        contractNumber: 'CNT-2026-001',
        staffId: 'stf-1',
        staffName: 'Eng. Peter Kamau Njoroge',
        position: 'Senior ICT & AI Lecturer',
        employmentType: 'FULL_TIME',
        startDate: '2026-01-01',
        endDate: '2027-12-31',
        monthlySalaryKes: 145000,
        status: 'ACTIVE',
        createdByUserId: 'usr-hr-primary',
        createdByName: 'Beatrice Wanjiku (HR Officer)',
        reviewedByUserId: 'usr-principal-001',
        reviewedByName: 'Dr. Samuel Karanja (Principal)',
        reviewNote: 'Verified workload alignment and TVETA accreditation.',
      },
      {
        id: 'cnt-2',
        contractNumber: 'CNT-2026-008',
        staffId: 'stf-3',
        staffName: 'Aisha Hassan Mohamed',
        position: 'KASNEB & Business Trainer',
        employmentType: 'CONTRACT',
        startDate: '2026-08-01',
        endDate: '2027-07-31',
        monthlySalaryKes: 98000,
        status: 'SUBMITTED',
        createdByUserId: 'usr-hr-primary',
        createdByName: 'Beatrice Wanjiku (HR Officer)',
      },
    ],
    leaveRequests: [
      {
        id: 'lv-1',
        reference: 'LVE-2026-014',
        staffId: 'stf-1',
        staffName: 'Eng. Peter Kamau Njoroge',
        leaveType: 'ANNUAL',
        startDate: '2026-12-14',
        endDate: '2026-12-18',
        requestedDays: 5,
        reason: 'Post-trimester family travel after exam moderation',
        status: 'SUBMITTED',
        createdAt: '2026-11-01T08:00:00Z',
      },
    ],
    attendance: [
      {
        id: 'att-1',
        staffId: 'stf-1',
        staffName: 'Eng. Peter Kamau Njoroge',
        date: getNairobiTodayDate(),
        status: 'PRESENT',
        checkIn: '07:52',
        checkOut: '16:45',
        note: 'Morning DICT-L6 lab practicals + afternoon project supervision',
      },
    ],
    workloads: [
      {
        id: 'wkl-1',
        staffId: 'stf-1',
        staffName: 'Eng. Peter Kamau Njoroge',
        workloadType: 'TEACHING',
        courseOfferingCode: 'DICT-L6 / CS-204',
        title: 'Web Applications & Relational Databases (DICT Term 2)',
        weeklyHours: 16,
        startDate: '2026-09-01',
        endDate: '2026-12-15',
        status: 'ACTIVE',
      },
      {
        id: 'wkl-2',
        staffId: 'stf-1',
        staffName: 'Eng. Peter Kamau Njoroge',
        workloadType: 'SUPERVISION',
        courseOfferingCode: 'ICT-PRJ-301',
        title: 'Final Year Diploma Capstone Industrial Attachment Supervision',
        weeklyHours: 6,
        startDate: '2026-09-01',
        endDate: '2026-12-15',
        status: 'ACTIVE',
      },
    ],
    auditLog: [
      {
        id: 'hraud-1',
        actor: 'Beatrice Wanjiku (HR Officer)',
        action: 'Submitted contract CNT-2026-008 for Aisha Hassan Mohamed (awaiting independent review).',
        timestamp: '2026-11-01T08:15:00Z',
      },
    ],
  };
}

export function createLibraryModuleSeed(): LibraryModuleState {
  return {
    books: [
      {
        id: 'book-01',
        isbn: '978-0134685991',
        barcode: 'BC-LIB-10029',
        title: 'Effective Java (3rd Edition)',
        author: 'Joshua Bloch',
        publisher: 'Addison-Wesley',
        edition: '3rd Edition',
        year: 2018,
        category: 'Computer Science',
        classificationNumber: '005.133 BLO',
        shelfLocation: 'Level 2, Bay C, Shelf 4',
        campus: 'Nairobi Main Campus',
        totalCopies: 8,
        availableCopies: 5,
      },
      {
        id: 'book-02',
        isbn: '978-0262033848',
        barcode: 'BC-LIB-10034',
        title: 'Introduction to Algorithms (CLRS)',
        author: 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest',
        publisher: 'MIT Press',
        edition: '3rd Edition',
        year: 2009,
        category: 'Computer Science',
        classificationNumber: '005.1 COR',
        shelfLocation: 'Level 2, Bay A, Shelf 1',
        campus: 'Nairobi Main Campus',
        totalCopies: 12,
        availableCopies: 7,
      },
      {
        id: 'book-03',
        isbn: '978-1449331818',
        barcode: 'BC-LIB-10042',
        title: 'Learning React: Modern Patterns for Developing React Apps',
        author: 'Alex Banks & Eve Porcello',
        publisher: "O'Reilly Media",
        edition: '2nd Edition',
        year: 2020,
        category: 'Software Engineering',
        classificationNumber: '005.276 BAN',
        shelfLocation: 'Level 2, Bay B, Shelf 3',
        campus: 'Nairobi Main Campus',
        totalCopies: 6,
        availableCopies: 4,
      },
      {
        id: 'book-04',
        isbn: '978-0133594140',
        barcode: 'BC-LIB-10051',
        title: 'Computer Networks: A Systems Approach',
        author: 'Larry L. Peterson, Bruce S. Davie',
        publisher: 'Morgan Kaufmann',
        edition: '5th Edition',
        year: 2019,
        category: 'Networking',
        classificationNumber: '004.6 PET',
        shelfLocation: 'Level 3, Bay E, Shelf 2',
        campus: 'Nairobi Main Campus',
        totalCopies: 10,
        availableCopies: 8,
      },
      {
        id: 'book-05',
        isbn: '978-0132350884',
        barcode: 'BC-LIB-10060',
        title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
        author: 'Robert C. Martin',
        publisher: 'Prentice Hall',
        edition: '1st Edition',
        year: 2008,
        category: 'Software Engineering',
        classificationNumber: '005.1 MAR',
        shelfLocation: 'Level 2, Bay C, Shelf 2',
        campus: 'Nairobi Main Campus',
        totalCopies: 7,
        availableCopies: 2,
      },
    ],
    loans: [
      {
        id: 'loan-001',
        barcode: 'BC-LIB-10029',
        bookTitle: 'Effective Java (3rd Edition)',
        borrowerName: 'Amina Wanjiku Kamau',
        borrowerRegNo: 'HCA/STU/2026/001',
        borrowDate: '2026-02-15',
        dueDate: '2027-03-01',
        status: 'BORROWED',
        fineAmount: 0,
      },
      {
        id: 'loan-002',
        barcode: 'BC-LIB-10060',
        bookTitle: 'Clean Code: A Handbook of Agile Software Craftsmanship',
        borrowerName: 'Faith Wanjiru Kamau',
        borrowerRegNo: 'HCA/STU/2026/002',
        borrowDate: '2026-02-10',
        dueDate: '2027-02-24',
        status: 'BORROWED',
        fineAmount: 0,
      },
      {
        id: 'loan-003',
        barcode: 'BC-LIB-10042',
        bookTitle: 'Learning React: Modern Patterns',
        borrowerName: 'Dennis Mutiso',
        borrowerRegNo: 'HCA/STU/2025/142',
        borrowDate: '2026-01-20',
        dueDate: '2026-02-03',
        status: 'OVERDUE',
        fineAmount: 450,
      },
    ],
    reservations: [],
    digitalResources: [
      {
        id: 'dig-01',
        title: 'Cloud-Native Microservices in East Africa: Case Study 2026',
        author: 'Dr. Peter Otieno, Eng. Grace Njeri',
        type: 'RESEARCH_PAPER',
        fileFormat: 'PDF',
        fileSize: '4.8 MB',
        programme: 'BSc Computer Science',
        downloadsCount: 342,
        publishYear: 2026,
        description: 'Peer-reviewed empirical study on microservice deployment architectures in regional banking.',
      },
      {
        id: 'dig-02',
        title: 'Kenya Data Protection Act (2019) Compliance Handbook for Developers',
        author: 'HIGHTECH COLLEGE Legal & Informatics Department',
        type: 'E-BOOK',
        fileFormat: 'PDF',
        fileSize: '2.1 MB',
        programme: 'Cybersecurity & Forensics',
        downloadsCount: 890,
        publishYear: 2025,
        description: 'Practical guide to privacy by design, consent logging, and statutory notification obligations.',
      },
      {
        id: 'dig-03',
        title: 'KASNEB Financial Accounting Revision Pack (2026 Edition)',
        author: 'CPA Joyce Achieng',
        type: 'LECTURE_NOTES',
        fileFormat: 'PDF',
        fileSize: '3.4 MB',
        programme: 'Accountancy & Financial Management',
        downloadsCount: 615,
        publishYear: 2026,
        description: 'Worked solutions for IFRS financial statements and partnership accounts.',
      },
    ],
    auditLog: [],
  };
}

export function createHostelsModuleSeed(): HostelsModuleState {
  return {
    hostels: [
      {
        id: 'hst-nyayo',
        code: 'HST-NRB-01',
        name: 'Nyayo Innovation Hall',
        branch: 'Nairobi Main Campus',
        occupancyPolicy: 'DESIGNATED_STUDENT_GROUP',
        shortDescription: 'Quiet study wing near Nairobi CBD labs with 24/7 fibre Wi-Fi and CCTV.',
        wardenName: 'Mr. Peter Kariuki',
        active: true,
      },
      {
        id: 'hst-westlands',
        code: 'HST-WST-01',
        name: 'Parklands Scholars Residence',
        branch: 'Westlands Technology Park Campus',
        occupancyPolicy: 'ACCESSIBILITY_FOCUSED',
        shortDescription: 'Step-free accessible residence adjacent to the AI & Innovation Hub.',
        wardenName: 'Ms. Grace Wanjiru',
        active: true,
      },
      {
        id: 'hst-staff',
        code: 'HST-STF-01',
        name: 'Senior Visiting Faculty Annex',
        branch: 'Nairobi Main Campus',
        occupancyPolicy: 'STAFF_ONLY',
        shortDescription: 'Restricted staff quarters for visiting trainers and examiners.',
        wardenName: 'HR Facilities Desk',
        active: true,
      },
    ],
    rooms: [
      { id: 'rm-101', hostelId: 'hst-nyayo', roomCode: 'A-101', floor: 'Floor 1', capacity: 2 },
      { id: 'rm-102', hostelId: 'hst-nyayo', roomCode: 'A-102', floor: 'Floor 1', capacity: 2 },
      { id: 'rm-201', hostelId: 'hst-westlands', roomCode: 'W-201', floor: 'Floor 2', capacity: 2 },
      { id: 'rm-s01', hostelId: 'hst-staff', roomCode: 'S-01', floor: 'Ground', capacity: 1 },
    ],
    beds: [
      { id: 'bed-101a', hostelId: 'hst-nyayo', roomId: 'rm-101', bedCode: 'A-101-B1', status: 'OCCUPIED' },
      { id: 'bed-101b', hostelId: 'hst-nyayo', roomId: 'rm-101', bedCode: 'A-101-B2', status: 'AVAILABLE' },
      { id: 'bed-102a', hostelId: 'hst-nyayo', roomId: 'rm-102', bedCode: 'A-102-B1', status: 'RESERVED' },
      { id: 'bed-102b', hostelId: 'hst-nyayo', roomId: 'rm-102', bedCode: 'A-102-B2', status: 'AVAILABLE' },
      { id: 'bed-201a', hostelId: 'hst-westlands', roomId: 'rm-201', bedCode: 'W-201-B1', status: 'AVAILABLE' },
      { id: 'bed-201b', hostelId: 'hst-westlands', roomId: 'rm-201', bedCode: 'W-201-B2', status: 'MAINTENANCE' },
      { id: 'bed-s01a', hostelId: 'hst-staff', roomId: 'rm-s01', bedCode: 'S-01-B1', status: 'AVAILABLE' },
    ],
    applications: [
      {
        id: 'happ-1',
        reference: 'HAPP-2026-011',
        studentRegNo: 'HCA/STU/2026/001',
        studentName: 'Amina Wanjiku Kamau',
        branch: 'Nairobi Main Campus',
        hostelId: 'hst-nyayo',
        startDate: '2026-01-10',
        endDate: '2026-12-20',
        reason: 'Full-year DICT Level 6 lab residency',
        status: 'ALLOCATED',
        reviewedBy: 'Hostel Officer (J. Mutua)',
        createdAt: '2026-01-05T08:30:00Z',
      },
      {
        id: 'happ-2',
        reference: 'HAPP-2026-019',
        studentRegNo: 'HCA/STU/2026/014',
        studentName: 'Faith Chebet Korir',
        branch: 'Nairobi Main Campus',
        hostelId: 'hst-nyayo',
        startDate: '2026-05-01',
        endDate: '2026-12-18',
        reason: 'Trimester 2/3 evening & Saturday lab sessions',
        status: 'APPROVED',
        reviewedBy: 'Hostel Officer (J. Mutua)',
        createdAt: '2026-04-12T10:15:00Z',
      },
    ],
    allocations: [
      {
        id: 'halloc-1',
        applicationId: 'happ-1',
        studentRegNo: 'HCA/STU/2026/001',
        studentName: 'Amina Wanjiku Kamau',
        hostelId: 'hst-nyayo',
        roomId: 'rm-101',
        bedId: 'bed-101a',
        startDate: '2026-01-10',
        endDate: '2026-12-20',
        status: 'CHECKED_IN',
        checkedInBy: 'Hostel Officer (J. Mutua)',
        checkedInAt: '2026-01-10T11:20:00Z',
      },
      {
        id: 'halloc-2',
        applicationId: 'happ-3',
        studentRegNo: 'HCA/STU/2026/022',
        studentName: 'Samuel Mwangi Njoroge',
        hostelId: 'hst-nyayo',
        roomId: 'rm-102',
        bedId: 'bed-102a',
        startDate: '2026-05-01',
        endDate: '2026-12-20',
        status: 'RESERVED',
      },
    ],
    maintenance: [
      {
        id: 'hmnt-1',
        reference: 'MNT-2026-004',
        hostelId: 'hst-westlands',
        roomId: 'rm-201',
        bedId: 'bed-201b',
        reportedByRegNo: 'STAFF-WST',
        reportedByName: 'Warden Grace Wanjiru',
        issueTitle: 'Adjustable desk lamp & reading socket replacement',
        priority: 'MEDIUM',
        status: 'IN_PROGRESS',
        createdAt: '2026-10-20T09:00:00Z',
      },
    ],
    visitors: [
      {
        id: 'hvis-1',
        hostelId: 'hst-nyayo',
        allocationId: 'halloc-1',
        residentRegNo: 'HCA/STU/2026/001',
        residentName: 'Amina Wanjiku Kamau',
        visitorName: 'Mary Achieng Kamau',
        visitorIdNo: 'ID-29844120',
        expectedDate: getNairobiTodayDate(),
        purpose: 'Parent weekend check-in & study supplies drop-off',
        status: 'EXPECTED',
      },
    ],
    charges: [
      {
        id: 'hchg-1',
        chargeRef: 'HCHG-2026-010',
        allocationId: 'halloc-1',
        studentRegNo: 'HCA/STU/2026/001',
        studentName: 'Amina Wanjiku Kamau',
        description: 'Nyayo Innovation Hall — Term 3 Accommodation Fee',
        amount: 14500,
        currency: 'KES',
        status: 'DRAFT',
        createdByActorId: 'usr-hostel-001',
        createdByName: 'J. Mutua (Hostel Officer)',
        createdAt: '2026-10-25T14:00:00Z',
      },
    ],
    supportRequests: [
      {
        id: 'wsr-1',
        caseRef: 'WEL-2026-041',
        studentRegNo: 'HCA/STU/2026/001',
        studentName: 'Amina Wanjiku Kamau',
        branch: 'Nairobi Main Campus',
        category: 'COUNSELLING',
        restricted: true,
        subject: 'Confidential wellness counselling check-in',
        description: 'Requesting a private session with campus counsellor regarding exam workload anxiety.',
        status: 'OPEN',
        updates: [],
        createdAt: '2026-11-01T10:15:00Z',
      },
      {
        id: 'wsr-2',
        caseRef: 'WEL-2026-038',
        studentRegNo: 'HCA/STU/2026/014',
        studentName: 'Faith Chebet Korir',
        branch: 'Nairobi Main Campus',
        category: 'ACCOMMODATION_WELFARE',
        restricted: false,
        subject: 'Late lab shuttle escort pass inquiry',
        description: 'Requesting security escort schedule information after 8pm Cisco practicals.',
        status: 'ASSIGNED',
        assignedToActorId: 'usr-welfare',
        assignedToName: 'L. Wambui (Student Affairs)',
        updates: [
          {
            id: 'wupd-1',
            author: 'L. Wambui (Student Affairs)',
            note: 'Security desk walk-safe escort hours confirmed: 7:30 PM – 10:00 PM daily.',
            createdAt: '2026-10-28T13:10:00Z',
          },
        ],
        createdAt: '2026-10-28T09:00:00Z',
      },
    ],
    announcements: [
      {
        id: 'hann-1',
        title: 'Nyayo Innovation Hall Fibre Maintenance Window',
        body: 'Scheduled router upgrade on Saturday 06:00–07:00 EAT. Backup study lounge remains open.',
        branch: 'Nairobi Main Campus',
        hostelId: 'hst-nyayo',
        audience: 'HOSTEL_RESIDENTS',
        active: true,
        publishedBy: 'J. Mutua (Hostel Officer)',
        publishedAt: '2026-10-30T08:00:00Z',
      },
      {
        id: 'hann-2',
        title: 'Nairobi Campus Wellness Drop-In Hours',
        body: 'Student counselling & health referral desk open Mon–Fri 08:30–16:30 EAT at Block B.',
        branch: 'Nairobi Main Campus',
        audience: 'ALL_STUDENTS',
        active: true,
        publishedBy: 'L. Wambui (Student Affairs)',
        publishedAt: '2026-10-24T09:00:00Z',
      },
    ],
    auditLog: [
      {
        id: 'haud-1',
        actor: 'J. Mutua (Hostel Officer)',
        action: 'Created accommodation charge draft HCHG-2026-010 (pending independent Finance approval).',
        timestamp: '2026-10-25T14:00:00Z',
      },
    ],
  };
}

export function createCampusServicesModuleSeed(): CampusServicesModuleState {
  return {
    credentials: [
      {
        id: 'cred-1',
        verificationCode: generateChecksummedCredentialCode(2026, 8419),
        studentRegNo: 'HCA/STU/2026/001',
        firstName: 'Amina',
        lastName: 'Kamau',
        programme: 'Diploma in ICT (DICT Level 6)',
        awardType: 'OFFICIAL_TRANSCRIPT',
        issueDate: '2026-10-12',
        completionDate: '2026-10-05',
        status: 'ISSUED',
        requestedByUserId: 'usr-adm-001',
        requestedByName: 'M. Kariuki (Admissions / Records)',
        approvedByUserId: 'usr-reg-001',
        approvedByName: 'H. Oduor (Chief Registrar)',
        verificationCount: 7,
        lastVerifiedAt: '2026-11-08T13:15:00Z',
      },
      {
        id: 'cred-2',
        verificationCode: generateChecksummedCredentialCode(2026, 8422),
        studentRegNo: 'HCA/ALU/2024/089',
        firstName: 'Kevin',
        lastName: 'Tanui',
        programme: 'Diploma in Cyber Security & Digital Forensics',
        awardType: 'DIPLOMA_CERTIFICATE',
        issueDate: '2026-09-20',
        completionDate: '2026-08-30',
        status: 'ISSUED',
        requestedByUserId: 'usr-adm-001',
        requestedByName: 'M. Kariuki (Admissions / Records)',
        approvedByUserId: 'usr-reg-001',
        approvedByName: 'H. Oduor (Chief Registrar)',
        verificationCount: 12,
        lastVerifiedAt: '2026-11-10T09:20:00Z',
      },
      {
        id: 'cred-3',
        verificationCode: generateChecksummedCredentialCode(2026, 8451),
        studentRegNo: 'HCA/STU/2026/014',
        firstName: 'Faith',
        lastName: 'Korir',
        programme: 'Diploma in Artificial Intelligence & Machine Learning',
        awardType: 'CDACC_COMPETENCY',
        issueDate: '2026-11-05',
        completionDate: '2026-10-30',
        status: 'REQUESTED',
        requestedByUserId: 'usr-adm-001',
        requestedByName: 'M. Kariuki (Admissions / Records)',
        verificationCount: 0,
      },
    ],
    enquiries: [
      {
        id: 'enq-1',
        reference: 'ENQ-2026-0301',
        fullName: 'Daniel Kipchoge',
        email: 'dkipchoge@example.co.ke',
        phone: '+254712889900',
        programmeInterest: 'Diploma in Artificial Intelligence & Machine Learning',
        preferredCampus: 'Westlands Technology Park Campus',
        intake: 'January 2027 Intake',
        message: 'Seeking evening schedule and KASNEB/AI tuition installment structure.',
        consentGiven: true,
        stage: 'FOLLOW_UP',
        followUpDate: '2026-11-18',
        contactLogs: [
          {
            id: 'cl-1',
            actor: 'Admissions Advisor (A. Mutua)',
            note: 'Shared fee prospectus & Westlands lab tour invite.',
            createdAt: '2026-11-06T11:20:00Z',
          },
        ],
        createdAt: '2026-11-05T14:10:00Z',
      },
    ],
    lastPublicEnquiryMs: 0,
    services: [
      {
        id: 'srv-reg',
        code: 'SRV-REG-01',
        name: 'Transcript Collection & Academic Clearance',
        office: 'Registrar Desk — Academic Towers Ground Floor',
        campus: 'Nairobi Main Campus',
        officeHoursEAT: '08:30 – 16:00 EAT',
        slotMinutes: 30,
        dailyLimitPerStudent: 1,
        availableSlots: ['09:00 EAT', '09:30 EAT', '10:30 EAT', '14:00 EAT', '15:00 EAT'],
      },
      {
        id: 'srv-fin',
        code: 'SRV-FIN-02',
        name: 'HELB / CDF Bursary & Fee Reconciliation Clinic',
        office: 'Finance Bursar Suite 1A',
        campus: 'Nairobi Main Campus',
        officeHoursEAT: '09:00 – 15:30 EAT',
        slotMinutes: 30,
        dailyLimitPerStudent: 1,
        availableSlots: ['09:00 EAT', '11:00 EAT', '14:30 EAT'],
      },
    ],
    appointments: [
      {
        id: 'apt-1',
        bookingRef: 'APT-2026-0092',
        serviceId: 'srv-reg',
        serviceName: 'Transcript Collection & Academic Clearance',
        studentRegNo: 'HCA/STU/2026/001',
        studentName: 'Amina Wanjiku Kamau',
        date: '2026-11-19',
        timeSlot: '09:30 EAT',
        status: 'BOOKED',
      },
    ],
    policies: [
      {
        id: 'pol-1',
        code: 'POL-ODPC-2026',
        title: 'Student & Guardian Data Protection & Retention Policy (DPA 2019)',
        ownerRole: 'Data Protection / Registrar Office',
        version: 'v2.1',
        status: 'APPROVED',
        creatorUserId: 'usr-reg-001',
        approvedByName: 'Dr. Samuel Karanja (Principal)',
        acknowledgements: [
          {
            userId: 'stu-001',
            userName: 'Amina Wanjiku Kamau',
            acknowledgedAt: '2026-10-01T08:00:00Z',
          },
        ],
      },
      {
        id: 'pol-2',
        code: 'POL-AI-GOV-2026',
        title: 'Academic Integrity & Authorized AI Tools Assessment Charter',
        ownerRole: 'Examination Board',
        version: 'v1.0',
        status: 'PENDING_APPROVAL',
        creatorUserId: 'usr-exam-001',
        acknowledgements: [],
      },
    ],
    obligations: [
      {
        id: 'obl-1',
        regulator: 'TVETA',
        obligationTitle: 'Annual Computing Lab Safety & Trainer License Renewal',
        dueDate: '2026-12-31',
        status: 'COMPLIANT',
        evidenceRef: 'DOC-2026-001 (QMS Manual)',
      },
      {
        id: 'obl-2',
        regulator: 'ODPC_KENYA',
        obligationTitle: 'Annual Data Protection Registration & Privacy Notice Review',
        dueDate: '2026-12-15',
        status: 'UNDER_REVIEW',
        evidenceRef: 'COOKIE-POLICY-2026-11-v1',
      },
    ],
    dataQualityFindings: [
      {
        id: 'dq-1',
        severity: 'WARNING',
        ruleName: 'Missing Next-of-Kin Phone Formatting (+254)',
        recordRef: 'HCA/STU/2026/019',
        detail: 'Guardian telephone uses 9-digit local format without country prefix.',
      },
      {
        id: 'dq-2',
        severity: 'CRITICAL',
        ruleName: 'Potential Duplicate National ID Across Applicant & Active Student',
        recordRef: 'APP-2026-0842 / HCA/STU/2026/014',
        detail: 'Read-only inspection flagged matching National ID across intake cohorts; verify before merge.',
      },
    ],
  };
}

export function createCommunityModuleSeed(): CommunityModuleState {
  return {
    elections: [
      {
        id: 'elc-2026-src',
        title: 'HIGHTECH Students Representative Council (SRC) General Election 2026',
        branch: 'Nairobi Main Campus',
        description: 'Annual secret-ballot student union leadership election across computing and business schools.',
        nominationStart: '2026-10-15',
        nominationEnd: '2026-10-25',
        votingStart: '2026-11-01',
        votingEnd: '2026-11-20',
        stage: 'VOTING_OPEN',
        eligibleVotersSnapshot: ['HCA/STU/2026/001', 'HCA/STU/2026/002', 'HCA/STU/2026/014', 'HCA/STU/2026/022', 'HCA/STU/2026/031'],
        positions: [
          { id: 'pos-pres', title: 'SRC President', seats: 1 },
          { id: 'pos-tech', title: 'Academic & Innovation Secretary', seats: 1 },
        ],
      },
    ],
    candidates: [
      {
        id: 'cand-1',
        electionId: 'elc-2026-src',
        positionId: 'pos-pres',
        studentRegNo: 'HCA/STU/2026/014',
        studentName: 'Faith Chebet Korir',
        manifesto: 'Expanded 24-hour weekend robotics & cybersecurity lab access plus transparent club grants.',
        status: 'APPROVED',
      },
      {
        id: 'cand-2',
        electionId: 'elc-2026-src',
        positionId: 'pos-pres',
        studentRegNo: 'HCA/STU/2026/022',
        studentName: 'Samuel Mwangi Njoroge',
        manifesto: 'Industry mentorship sprints, inter-campus hackathons, and streamlined welfare desks.',
        status: 'APPROVED',
      },
      {
        id: 'cand-3',
        electionId: 'elc-2026-src',
        positionId: 'pos-tech',
        studentRegNo: 'HCA/STU/2026/031',
        studentName: 'Mercy Wanjala',
        manifesto: 'Open GitHub campus workshops and peer CDACC practical clinics.',
        status: 'APPROVED',
      },
    ],
    participations: [
      { electionId: 'elc-2026-src', voterStudentRegNo: 'HCA/STU/2026/001', hasVoted: false },
      { electionId: 'elc-2026-src', voterStudentRegNo: 'HCA/STU/2026/002', hasVoted: false },
      { electionId: 'elc-2026-src', voterStudentRegNo: 'HCA/STU/2026/014', hasVoted: true },
      { electionId: 'elc-2026-src', voterStudentRegNo: 'HCA/STU/2026/022', hasVoted: true },
      { electionId: 'elc-2026-src', voterStudentRegNo: 'HCA/STU/2026/031', hasVoted: false },
    ],
    ballots: [
      { ballotId: 'anon-9a8f102c3d4e', electionId: 'elc-2026-src' },
      { ballotId: 'anon-7b6e221a9f0c', electionId: 'elc-2026-src' },
    ],
    votes: [
      { id: 'v1', ballotId: 'anon-9a8f102c3d4e', electionId: 'elc-2026-src', positionId: 'pos-pres', candidateId: 'cand-1' },
      { id: 'v2', ballotId: 'anon-9a8f102c3d4e', electionId: 'elc-2026-src', positionId: 'pos-tech', candidateId: 'cand-3' },
      { id: 'v3', ballotId: 'anon-7b6e221a9f0c', electionId: 'elc-2026-src', positionId: 'pos-pres', candidateId: 'cand-2' },
      { id: 'v4', ballotId: 'anon-7b6e221a9f0c', electionId: 'elc-2026-src', positionId: 'pos-tech', candidateId: 'cand-3' },
    ],
    disputes: [],
    clubs: [
      {
        id: 'clb-ai',
        code: 'CLB-AI-NRB',
        name: 'HIGHTECH AI, Robotics & Cloud Society',
        branch: 'Nairobi Main Campus',
        category: 'Technology & Research',
        description: 'Weekly Python, PyTorch, and Raspberry Pi hardware sprints.',
        active: true,
      },
      {
        id: 'clb-biz',
        code: 'CLB-ENACT-NRB',
        name: 'Entrepreneurs & KASNEB Finance Circle',
        branch: 'Nairobi Main Campus',
        category: 'Business & Leadership',
        description: 'Case competitions, SME financial modelling, and career clinics.',
        active: true,
      },
    ],
    memberships: [
      {
        id: 'mbr-1',
        clubId: 'clb-ai',
        studentRegNo: 'HCA/STU/2026/001',
        studentName: 'Amina Wanjiku Kamau',
        status: 'APPROVED',
      },
    ],
    events: [
      {
        id: 'evt-hack',
        title: 'Annual East Africa TVET AI Hackathon',
        branch: 'Westlands Technology Park Campus',
        category: 'Innovation Challenge',
        location: 'Westlands AI Hub Auditorium',
        startDateTime: '2026-11-28 09:00 EAT',
        capacity: 40,
        status: 'PUBLISHED',
        registrations: [
          { studentRegNo: 'HCA/STU/2026/014', studentName: 'Faith Chebet Korir', status: 'REGISTERED' },
        ],
      },
    ],
    projects: [
      {
        id: 'prj-digital',
        title: 'County Primary Schools Digital Literacy Outreach',
        branch: 'Nairobi Main Campus',
        schedule: 'Saturdays 09:00–13:00 EAT',
        description: 'Trainers and DICT students teaching foundational computing and cyber safety.',
        status: 'OPEN',
        volunteers: [],
      },
    ],
    alumni: [
      {
        id: 'alm-1',
        studentRegNo: 'HCA/ALU/2024/089',
        fullName: 'Kevin Kiprop Tanui',
        graduationYear: 2024,
        programme: 'Diploma in ICT (DICT Level 6)',
        currentRole: 'Cloud Infrastructure Engineer',
        employer: 'Safaricom PLC',
        publicConsent: true,
        staffApproved: true,
      },
      {
        id: 'alm-2',
        studentRegNo: 'HCA/ALU/2025/041',
        fullName: 'Sharon Muthoni',
        graduationYear: 2025,
        programme: 'Diploma in Business Management',
        currentRole: 'Financial Operations Associate',
        employer: 'KCB Bank Group',
        publicConsent: false,
        staffApproved: true,
      },
    ],
  };
}

export function createQualityModuleSeed(): QualityModuleState {
  return {
    documents: [
      {
        id: 'doc-1',
        reference: 'DOC-2026-001',
        title: 'HIGHTECH Quality Management Policy Manual v4.2',
        category: 'policies-forms',
        branch: 'Nairobi Main Campus',
        fileName: 'hitech-qms-manual-v4.2.pdf',
        mimeType: 'application/pdf',
        fileSizeKb: 1420,
        version: 2,
        accessPolicy: 'PUBLIC',
        status: 'APPROVED',
        ownerUserId: 'usr-qa-001',
        ownerName: 'C. Mwenda (QA Officer)',
        uploaderUserId: 'usr-qa-001',
        reviewedByName: 'Dr. Samuel Karanja (Principal)',
        grants: [],
        createdAt: '2026-09-12T10:00:00Z',
      },
      {
        id: 'doc-2',
        reference: 'DOC-2026-019',
        title: 'Private Student Counselling & Medical Intake Form',
        category: 'hostel-welfare',
        branch: 'Nairobi Main Campus',
        fileName: 'student-counselling-intake.pdf',
        mimeType: 'application/pdf',
        fileSizeKb: 380,
        version: 1,
        accessPolicy: 'OWNER_ONLY',
        status: 'APPROVED',
        ownerUserId: 'usr-welfare',
        ownerName: 'L. Wambui (Student Services)',
        uploaderUserId: 'usr-welfare',
        reviewedByName: 'Dr. Samuel Karanja (Principal)',
        grants: [],
        createdAt: '2026-10-03T11:30:00Z',
      },
      {
        id: 'doc-3',
        reference: 'DOC-2026-024',
        title: 'TVETA Computing Lab Equipment & Safety Inspection Checklist',
        category: 'academics',
        branch: 'Nairobi Main Campus',
        fileName: 'tveta-lab-audit-2026.pdf',
        mimeType: 'application/pdf',
        fileSizeKb: 890,
        version: 1,
        accessPolicy: 'AUTHENTICATED',
        status: 'PENDING_REVIEW',
        ownerUserId: 'usr-qa-001',
        ownerName: 'C. Mwenda (QA Officer)',
        uploaderUserId: 'usr-qa-001',
        grants: [],
        createdAt: '2026-11-01T08:45:00Z',
      },
    ],
    frameworks: [
      {
        id: 'qfw-tveta',
        code: 'TVETA-STD-2026',
        title: 'TVETA Institutional Accreditation & CDACC Assessment Compliance Framework',
        authority: 'TVETA / KNQA Kenya',
        version: '2026.1',
        effectiveFrom: '2026-01-01',
        effectiveTo: '2028-12-31',
        status: 'APPROVED',
        createdByUserId: 'usr-qa-001',
        createdByName: 'C. Mwenda (QA Officer)',
        reviewedByName: 'Dr. Samuel Karanja (Principal)',
        standards: [
          {
            id: 'std-1',
            code: 'TVETA-S1',
            statement: 'Workshop & computing laboratories meet trainer-to-trainee workstation ratios and electrical safety standards.',
          },
          {
            id: 'std-2',
            code: 'TVETA-S2',
            statement: 'All CBT and practical assessment instruments undergo independent moderation prior to examination window.',
          },
        ],
      },
    ],
    reviews: [
      {
        id: 'qrev-1',
        code: 'AUD-NRB-2026-Q4',
        frameworkId: 'qfw-tveta',
        branch: 'Nairobi Main Campus',
        title: 'Nairobi Main Campus Q4 ICT Lab & CBT Accreditation Readiness Audit',
        leadUserId: 'usr-qa-001',
        leadName: 'C. Mwenda (QA Officer)',
        creatorUserId: 'usr-qa-001',
        startDate: '2026-10-15',
        dueDate: '2026-12-10',
        status: 'IN_PROGRESS',
      },
    ],
    evidence: [
      {
        id: 'qev-1',
        reviewId: 'qrev-1',
        standardCode: 'TVETA-S1',
        documentId: 'doc-1',
        documentTitle: 'HIGHTECH Quality Management Policy Manual v4.2',
        summary: 'Approved institutional QMS manual establishing periodic lab safety audit schedules.',
        submittedByUserId: 'usr-qa-001',
        submittedByName: 'C. Mwenda (QA Officer)',
        status: 'PENDING',
      },
    ],
    findings: [
      {
        id: 'qfnd-1',
        reviewId: 'qrev-1',
        standardCode: 'TVETA-S1',
        severity: 'MODERATE',
        description: 'Lab 2 emergency UPS battery bank replacement overdue by 14 days.',
        rootCause: 'Procurement vendor delivery rescheduling during mid-trimester assessment week.',
        status: 'IN_REMEDIATION',
        actions: [
          {
            id: 'qact-1',
            title: 'Install & load-test 6kVA UPS battery rack in Computing Lab 2',
            ownerName: 'Eng. Peter Kamau',
            dueDate: '2026-11-25',
            status: 'SUBMITTED_FOR_VERIFICATION',
            creatorUserId: 'usr-qa-001',
            completionNote: 'Replaced 4 batteries and logged 45-minute full load test.',
          },
        ],
      },
    ],
  };
}

export function createSupportModuleSeed(): SupportModuleState {
  return {
    articles: [
      {
        id: 'kba-1',
        slug: 'student-cdacc-knec-exam-registration',
        title: 'TVET CDACC & KNEC Examination Registration & Moderation Policy',
        summary: 'Eligibility, practical attendance threshold, and moderation controls for external examinations.',
        body: 'Students must maintain at least 80% attendance and complete Unit Registration before examination scheduling. All CAT and CBT results undergo independent Chief Examiner moderation before official release to the Student Portal and Transcript engine (TRX).',
        category: 'Academics & Exams',
        visibility: 'ALL_AUTHENTICATED',
        allowedRoles: ['STUDENT', 'LECTURER', 'REGISTRAR'],
        effectiveFrom: '2026-01-01',
        effectiveTo: '2027-12-31',
        keywords: ['cdacc', 'knec', 'exam', 'cbc', 'cbt', 'registration', 'moderation', 'results'],
        citations: ['HIGHTECH Academic Examination Handbook §4.2', 'TVETA Assessment SOP 2026'],
        status: 'PUBLISHED',
        authorUserId: 'usr-reg-001',
        authorName: 'H. Oduor (Registrar)',
        reviewedByUserId: 'usr-lecturer-kamau',
        reviewedByName: 'Eng. Peter Kamau',
        updatedAt: '2026-10-18T09:00:00Z',
      },
      {
        id: 'kba-2',
        slug: 'mpesa-fees-and-maker-checker-billing',
        title: 'M-Pesa Fee Settlement, Official Receipts & Maker-Checker Separation',
        summary: 'Paybill settlement workflow, multi-currency segregation, and accommodation billing approval.',
        body: 'Fee payments via M-Pesa STK Push or Paybill generate an immutable receipt (RCT-2026-XXXX) matched against student registration numbers. Hostel accommodation charges created by Hostel Officers require approval by a separate Finance Officer before generating draft invoices. Executive financial summaries strictly separate KES and USD currency groups.',
        category: 'Finance & Billing',
        visibility: 'ALL_AUTHENTICATED',
        allowedRoles: ['STUDENT', 'FINANCE_OFFICER', 'REGISTRAR'],
        effectiveFrom: '2026-01-01',
        effectiveTo: '2027-12-31',
        keywords: ['mpesa', 'fee', 'fees', 'receipt', 'invoice', 'kes', 'usd', 'maker', 'checker', 'currency'],
        citations: ['Finance Operations Manual §2.4', 'Hostels Billing Control §6.1'],
        status: 'PUBLISHED',
        authorUserId: 'usr-fin-001',
        authorName: 'D. Kiprop (Finance Officer)',
        reviewedByUserId: 'usr-reg-001',
        reviewedByName: 'H. Oduor (Registrar)',
        updatedAt: '2026-10-20T10:30:00Z',
      },
      {
        id: 'kba-3',
        slug: 'library-borrowing-and-document-policies',
        title: 'Digital Library Licensing & Document Centre Category Allowlists',
        summary: 'Loan rules, digital downloads, and strict Document Centre broad/public visibility boundaries.',
        body: 'Physical books use barcode circulation tracking (14-day student loan period). In the Document Centre, uploads default to OWNER_ONLY and PENDING_REVIEW. Broad policies (AUTHENTICATED, STAFF_ONLY) are permitted only in academics, library, website-media, and policies-forms; PUBLIC is restricted strictly to library, website-media, and policies-forms.',
        category: 'Library & Documents',
        visibility: 'ALL_AUTHENTICATED',
        allowedRoles: ['STUDENT', 'LIBRARIAN', 'LECTURER', 'REGISTRAR'],
        effectiveFrom: '2026-01-01',
        effectiveTo: '2027-12-31',
        keywords: ['library', 'ebook', 'borrow', 'loan', 'document', 'public', 'owner_only', 'allowlist'],
        citations: ['Library Circulation Rules §3', 'Document Centre Policy §5'],
        status: 'PUBLISHED',
        authorUserId: 'usr-lib-001',
        authorName: 'R. Achieng (Librarian)',
        reviewedByUserId: 'usr-reg-001',
        reviewedByName: 'H. Oduor (Registrar)',
        updatedAt: '2026-10-21T11:15:00Z',
      },
      {
        id: 'kba-4',
        slug: 'lecturer-cbt-moderation-and-attendance-formula',
        title: 'Lecturer Assessment Moderation & Attendance Rate Formula (Staff Guide)',
        summary: 'Competency rubric standards, CBT question versioning, and institutional attendance KPI calculation.',
        body: 'Trainers must submit CBT questions and practical rubrics through independent peer review before exam scheduling. Attendance percentage across the institution is calculated on records as (PRESENT + LATE) / (Total records minus EXCUSED), computed against Africa/Nairobi calendar dates.',
        category: 'Faculty & Academics',
        visibility: 'STAFF_ONLY',
        allowedRoles: ['LECTURER', 'REGISTRAR', 'IT_SUPPORT'],
        effectiveFrom: '2026-01-01',
        effectiveTo: '2027-12-31',
        keywords: ['lecturer', 'trainer', 'cbt', 'rubric', 'moderation', 'attendance', 'present', 'late', 'excused'],
        citations: ['Faculty Quality Guidelines §7.1'],
        status: 'PUBLISHED',
        authorUserId: 'usr-lecturer-kamau',
        authorName: 'Eng. Peter Kamau',
        reviewedByUserId: 'usr-reg-001',
        reviewedByName: 'H. Oduor (Registrar)',
        updatedAt: '2026-10-22T08:40:00Z',
      },
      {
        id: 'kba-5',
        slug: 'registrar-admissions-checklist-and-hca-numbering',
        title: 'Admissions Document Verification Gate & Central HCA Numbering Standard',
        summary: 'Checklist waiver controls and atomic HCA/<TYPE>/<YEAR>/<SEQ> issuance rules.',
        body: 'Applicants cannot transition to an admission offer until every required KCSE/National ID checklist item is verified or formally waived with an audited reason. Upon acceptance and activation, Central Registration Generator issues sequential atomic identifiers matching HCA/STU/2026/XXX, HCA/STAFF/2026/XXX, or TRX-2026-XXXX.',
        category: 'Admissions & Records',
        visibility: 'ROLE_RESTRICTED',
        allowedRoles: ['REGISTRAR', 'IT_SUPPORT'],
        effectiveFrom: '2026-01-01',
        effectiveTo: '2027-12-31',
        keywords: ['admissions', 'checklist', 'waive', 'offer', 'hca', 'numbering', 'trx', 'transcript'],
        citations: ['Registrar Standards Manual §1.2'],
        status: 'PUBLISHED',
        authorUserId: 'usr-reg-001',
        authorName: 'H. Oduor (Registrar)',
        reviewedByUserId: 'usr-it-001',
        reviewedByName: 'K. Mutiso (IT Support)',
        updatedAt: '2026-10-24T13:00:00Z',
      },
      {
        id: 'kba-6',
        slug: 'hr-contracts-leave-and-termination-cascade',
        title: 'HR Independent Contract Review, Leave Overlap & Termination Cascade',
        summary: 'Confidential HR compliance rules separating creator, employee, and reviewer.',
        body: 'Neither the contract creator nor the employee concerned may approve or reject an employment contract. Leave requests operate in half-day (0.5) increments and reject overlaps against submitted or approved leave. Marking a staff profile as TERMINATED immediately transitions all ACTIVE contracts for that employee to TERMINATED.',
        category: 'Human Resources',
        visibility: 'ROLE_RESTRICTED',
        allowedRoles: ['HR_OFFICER', 'REGISTRAR'],
        effectiveFrom: '2026-01-01',
        effectiveTo: '2027-12-31',
        keywords: ['hr', 'contract', 'reviewer', 'leave', 'half-day', 'overlap', 'terminated', 'staff'],
        citations: ['HR Policy Manual §3.8'],
        status: 'PUBLISHED',
        authorUserId: 'usr-hr-primary',
        authorName: 'Beatrice Wanjiku (HR Officer)',
        reviewedByUserId: 'usr-reg-001',
        reviewedByName: 'H. Oduor (Registrar)',
        updatedAt: '2026-10-25T15:00:00Z',
      },
      {
        id: 'kba-7',
        slug: 'it-support-internal-notes-and-pii-redaction',
        title: 'Help Centre Internal Notes Filtering & AI PII Redaction Guardrails',
        summary: 'Privacy rules for support tickets, ticket priority assignment, and redaction of sensitive strings.',
        body: 'General Help Centre tickets automatically compute priority on the server; requesters cannot self-assign URGENT priority. Internal staff notes attached to a ticket are stripped from requester API responses. Before dispatching questions to AI models, the AI Support Centre redacts emails, Kenyan phone numbers, and National ID digit strings.',
        category: 'IT & Security',
        visibility: 'ROLE_RESTRICTED',
        allowedRoles: ['IT_SUPPORT', 'REGISTRAR'],
        effectiveFrom: '2026-01-01',
        effectiveTo: '2027-12-31',
        keywords: ['internal', 'notes', 'ticket', 'priority', 'redact', 'pii', 'email', 'id', 'phone'],
        citations: ['Information Security & Support SOP §9'],
        status: 'PUBLISHED',
        authorUserId: 'usr-it-001',
        authorName: 'K. Mutiso (IT Support)',
        reviewedByUserId: 'usr-reg-001',
        reviewedByName: 'H. Oduor (Registrar)',
        updatedAt: '2026-10-26T16:10:00Z',
      },
      {
        id: 'kba-8',
        slug: 'draft-hostel-winter-policy',
        title: 'Draft: Peak Trimester Hostel Key-Return Compliance Addendum',
        summary: 'Draft update pending independent review before publication to student knowledge base.',
        body: 'Residents checking out at trimester close must return room keys to the block warden before final clearance.',
        category: 'Campus Operations',
        visibility: 'ALL_AUTHENTICATED',
        allowedRoles: ['STUDENT', 'IT_SUPPORT'],
        effectiveFrom: '2026-01-01',
        effectiveTo: '2027-12-31',
        keywords: ['hostel', 'key', 'checkout'],
        citations: ['Hostel SOP Draft'],
        status: 'PENDING_REVIEW',
        authorUserId: 'usr-it-001',
        authorName: 'K. Mutiso (IT Support)',
        updatedAt: '2026-11-05T10:00:00Z',
      },
    ],
    conversations: [
      {
        id: 'conv-stu-1',
        ownerUserId: 'stu-001',
        ownerName: 'Amina Wanjiku Kamau',
        ownerRole: 'STUDENT',
        title: 'CDACC Examination & Library Loan Rules',
        status: 'OPEN',
        messages: [
          {
            id: 'm1',
            role: 'USER',
            content: 'How do I prepare and register for TVET CDACC & KNEC examinations?',
            redactedQuery: 'How do I prepare and register for TVET CDACC & KNEC examinations?',
            redactionsApplied: [],
            mode: 'KNOWLEDGE_ONLY',
            createdAt: '2026-11-10T09:15:00Z',
          },
          {
            id: 'm2',
            role: 'ASSISTANT',
            content: 'Based on approved institutional policy: Students must maintain at least 80% attendance and complete Unit Registration before examination scheduling. All CAT and CBT results undergo independent Chief Examiner moderation before official release to the Student Portal and Transcript engine (TRX).',
            citedArticles: [
              {
                id: 'kba-1',
                slug: 'student-cdacc-knec-exam-registration',
                title: 'TVET CDACC & KNEC Examination Registration & Moderation Policy',
              },
            ],
            mode: 'KNOWLEDGE_ONLY',
            createdAt: '2026-11-10T09:15:01Z',
          },
        ],
        createdAt: '2026-11-10T09:15:00Z',
        updatedAt: '2026-11-10T09:15:01Z',
      },
    ],
    quota: {
      monthKey: getCurrentMonthKey(),
      monthlyLimitPerUser: 300,
      usedCounts: {
        STUDENT: 4,
        LECTURER: 2,
        REGISTRAR: 1,
        FINANCE_OFFICER: 1,
        HR_OFFICER: 1,
        LIBRARIAN: 0,
        IT_SUPPORT: 3,
      },
    },
    tickets: [
      {
        id: 'tkt-1',
        ticketRef: 'SUP-2026-0104',
        requesterUserId: 'stu-001',
        requesterName: 'Amina Wanjiku Kamau (HCA/STU/2026/001)',
        requesterRole: 'STUDENT',
        category: 'PORTAL_TECH',
        priority: 'NORMAL',
        status: 'IN_PROGRESS',
        subject: 'Cannot download DICT-L6 Lab Manual EPUB from offline mirror',
        description: 'Clicking the offline EPUB reader returns a timeout on the Nairobi campus Wi-Fi VLAN.',
        assignedToName: 'K. Mutiso (IT Support)',
        transcriptIncluded: false,
        messages: [
          {
            id: 'tm-1',
            authorUserId: 'usr-it-001',
            authorName: 'K. Mutiso (IT Support)',
            authorRole: 'IT_SUPPORT',
            body: 'We are refreshing the Nairobi campus local digital library CDN cache now.',
            isInternalNote: false,
            createdAt: '2026-11-11T10:15:00Z',
          },
          {
            id: 'tm-2',
            authorUserId: 'usr-it-001',
            authorName: 'K. Mutiso (IT Support)',
            authorRole: 'IT_SUPPORT',
            body: 'INTERNAL: Reverse-proxy nginx buffer limit bumped from 16m to 64m on vlan-14; monitor 30 mins before closing.',
            isInternalNote: true,
            createdAt: '2026-11-11T10:18:00Z',
          },
        ],
        createdAt: '2026-11-11T09:40:00Z',
        updatedAt: '2026-11-11T10:18:00Z',
      },
    ],
    auditLog: [
      {
        id: 'saud-1',
        actor: 'System Support Engine',
        action: 'Ticket SUP-2026-0104 created with system-assigned NORMAL priority (zero PII logged).',
        timestamp: '2026-11-11T09:40:00Z',
      },
    ],
  };
}

export function createOperationsEntriesSeed(): StaffOperationalEntryRecord[] {
  return [
    {
      id: 'op-seed-proc-1',
      category: 'PROCUREMENT_ORDER',
      reference: 'PO-2026-001',
      title: 'Computing Lab 2 UPS Battery Bank & Surge Arrestors',
      detail: '6kVA online UPS battery replacement per TVETA QA audit finding qfnd-1.',
      campus: 'Nairobi Main Campus',
      status: 'APPROVED',
      createdBy: 'Procurement Officer',
      createdById: 'usr-proc-001',
      createdByRole: 'PROCUREMENT_OFFICER',
      createdAt: '2026-11-02T09:00:00Z',
    },
    {
      id: 'op-seed-sto-1',
      category: 'STORES_STOCK',
      reference: 'STR-2026-001',
      title: 'Cat6A Shielded Cable Drums & RJ45 Connectors Re-Order',
      detail: 'Issued 4 drums to ICT Workshop practical racks; minimum threshold restock triggered.',
      campus: 'Nairobi Main Campus',
      status: 'OPEN',
      createdBy: 'Stores & Inventory Officer',
      createdById: 'usr-stores-001',
      createdByRole: 'STORES_OFFICER',
      createdAt: '2026-11-03T10:30:00Z',
    },
    {
      id: 'op-seed-it-1',
      category: 'IT_ASSET',
      reference: 'AST-2026-001',
      title: 'Core Router & VLAN-14 Campus Switch Firmware Audit',
      detail: 'Scheduled maintenance for Nairobi Main Academic Towers core rack.',
      campus: 'Nairobi Main Campus',
      status: 'IN_PROGRESS',
      createdBy: 'IT Support',
      createdById: 'usr-it-001',
      createdByRole: 'IT_SUPPORT',
      createdAt: '2026-11-04T08:15:00Z',
    },
  ];
}
