/**
 * Production data policy: a production deployment starts with the institution's
 * STRUCTURE (campuses, departments, programmes, intakes, document categories,
 * awarding bodies, curriculum content, settings) and ONE administrator taken from
 * the environment. All demo people and demo transactions are removed.
 *
 * Opt out for staging/demo environments with ALLOW_DEMO_DATA=true.
 * Pure functions: they take the seeded database object and return it modified.
 */

type Env = Record<string, string | undefined>;
type AnyRecord = Record<string, unknown>;

export function shouldStripDemoData(env: Env = process.env): boolean {
  if (env.NODE_TEST_CONTEXT) return false;
  return env.NODE_ENV === 'production' && env.ALLOW_DEMO_DATA !== 'true';
}

/** Top-level collections that hold demo people or demo transactions. */
const CLEAR_TOP_LEVEL = [
  'studentAccounts', 'staffInvitations', 'approvalWorkflows', 'tasks', 'taskNotificationPreferences', 'taskNotificationLogs', 'staffAuditLogs',
  'documents', 'documentVersions', 'documentAttachments', 'documentPermissions', 'documentApprovals', 'documentComments', 'documentRecipients',
  'documentSignatures', 'documentAuditLogs', 'documentRequests',
  'registrations', 'activationInvitations', 'registrationAuditLogs',
  'websiteStaffProfiles', 'departmentStaffAssignments', 'websiteAuditLogs', 'admissionApplications', 'newsletterSubscribers', 'cookieConsentAudits',
  'teachingTimetableSlots', 'teachingDocuments', 'teachingDocumentVersions', 'teachingDocumentApprovals', 'schemesOfWork', 'attendanceSessions',
  'attendanceCorrections', 'lessonDeliveryRecords', 'lessonObservations', 'studentAbsenceCases', 'absenceExplanations', 'absenceEvidence',
  'absenceReviews', 'absenceEscalations', 'catchUpLessons', 'academicInterventions', 'attendanceAlerts', 'teachingAuditLogs',
  'collegeEvents', 'collegeEventSchedules', 'collegeEventSpeakers', 'collegeEventRegistrations', 'collegeEventVenues', 'collegeEventPayments',
  'collegeEventInvitations', 'collegeEventFeedbacks', 'collegeEventCertificates', 'collegeEventMedia', 'collegeEventNotifications', 'collegeEventAuditLogs',
  'secureExamDefinitions', 'secureExamSessions', 'secureExamEvents', 'secureExamIncidents', 'secureExamAuditLogs', 'secureExamMessages',
  'financeStudentAccounts', 'financeLedgerCharges', 'financePayments', 'mpesaTransactions', 'financeReceipts', 'financeFeeStructures',
  'financePaymentPlans', 'financeClearances', 'financeRefundRequests', 'financeAuditLogs', 'financeReconciliationBatches', 'financeAdjustments',
  'sisTranscriptRequests', 'operationsEntries', 'qrCodes', 'qrScanLogs',
] as const;

/** Domain state objects: empty every array (people, bookings, loans, votes...). */
const CLEAR_ALL_ARRAYS_IN = ['hrState', 'hostelsState', 'campusServicesState', 'communityState', 'qualityState'] as const;

/** Domain state objects where only the named arrays are cleared (the rest is reference/content data). */
const CLEAR_SOME_ARRAYS_IN: Record<string, string[]> = {
  libraryState: ['loans', 'reservations', 'auditLog', 'books', 'digitalResources'],
  supportState: ['conversations', 'tickets', 'auditLog'], // keep help articles
  examTimetableState: ['venues', 'manualRegistrations', 'runs', 'auditLogs'],
  certificationState: [
    'classes', 'moduleAssignments', 'lecturerAllocations', 'wallets', 'creditTransactions', 'creditReservations', 'progressions',
    'examPapers', 'invigilatorSessions', 'markingSubmissions', 'certificates', 'auditLogs', 'studentQualifications',
    'studentQualificationEvidence', 'learningEnrollments', 'learningLessonProgress', 'learningExerciseAttempts', 'learningXpTransactions',
  ],
};

const ZERO_SEQUENCES: Record<string, number> = {
  documentIssuedSeq: 0, documentRequestSeq: 0, studentSeq: 0, workflowSeq: 0, eventRegSeq: 0, eventCodeSeq: 0, eventCertSeq: 0,
};

export interface BootstrapAdmin { email: string; fullName: string; employeeNumber?: string }

export function readBootstrapAdmin(env: Env = process.env): BootstrapAdmin | null {
  const email = env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  return {
    email,
    fullName: env.BOOTSTRAP_ADMIN_NAME?.trim() || 'System Administrator',
    employeeNumber: env.BOOTSTRAP_ADMIN_EMPLOYEE_NUMBER?.trim() || undefined,
  };
}

function emptyArrays(obj: unknown, only?: string[]) {
  if (!obj || typeof obj !== 'object') return;
  const rec = obj as AnyRecord;
  for (const key of Object.keys(rec)) {
    if (Array.isArray(rec[key]) && (!only || only.includes(key))) rec[key] = [];
  }
}

/**
 * Removes demo data from a freshly built seed database and keeps a single administrator.
 * Throws when the bootstrap administrator is not configured, because nobody could sign in.
 */
export function applyProductionDataPolicy<T extends AnyRecord>(db: T, env: Env = process.env): T {
  const admin = readBootstrapAdmin(env);
  if (!admin) {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL must be set to a valid email address in production (the first administrator signs in with it).');
  }
  const rec = db as AnyRecord;

  for (const key of CLEAR_TOP_LEVEL) if (Array.isArray(rec[key])) rec[key] = [];
  for (const key of CLEAR_ALL_ARRAYS_IN) emptyArrays(rec[key]);
  for (const [key, names] of Object.entries(CLEAR_SOME_ARRAYS_IN)) emptyArrays(rec[key], names);

  const seq = (rec.sequences ?? {}) as AnyRecord;
  Object.assign(seq, ZERO_SEQUENCES, { staffSeq: 1, registrationSeq: {} });
  rec.sequences = seq;

  // Keep exactly one staff account: the seeded system administrator, re-identified from the environment.
  const staff = (rec.staffAccounts as AnyRecord[] | undefined) ?? [];
  const seededAdmin = staff.find((s) => s.role === 'ADMIN');
  if (!seededAdmin) throw new Error('Seed data has no ADMIN account to bootstrap.');
  rec.staffAccounts = [{
    ...seededAdmin,
    fullName: admin.fullName,
    email: admin.email,
    ...(admin.employeeNumber ? { employeeNumber: admin.employeeNumber } : {}),
    status: 'ACTIVE',
    updatedAt: new Date().toISOString(),
  }];
  return db;
}
