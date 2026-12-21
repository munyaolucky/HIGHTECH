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
  if (env.ALLOW_DEMO_DATA === 'false') return true;
  return env.NODE_ENV === 'production' && env.ALLOW_DEMO_DATA !== 'true';
}

export function isCleanNoDemoRuntime(env: Env = process.env): boolean {
  if (
    env.NODE_TEST_CONTEXT ||
    env.NODE_ENV === 'test' ||
    process.execArgv.some((arg) => arg.includes('test')) ||
    process.argv.some((arg) => arg.includes('--test') || /\.test\.[cm]?[jt]sx?$/i.test(arg))
  ) {
    return false;
  }
  return env.ALLOW_DEMO_DATA !== 'true';
}

/** Top-level collections that hold demo people or demo transactions. */
const CLEAR_TOP_LEVEL = [
  'studentAccounts', 'staffInvitations', 'approvalWorkflows', 'tasks', 'taskNotificationPreferences', 'taskNotificationLogs', 'staffAuditLogs',
  'documents', 'documentVersions', 'documentAttachments', 'documentPermissions', 'documentApprovals', 'documentComments', 'documentRecipients',
  'documentSignatures', 'documentAuditLogs', 'documentRequests',
  'registrations', 'registrationIssuances', 'activationInvitations', 'registrationAuditLogs',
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
const CLEAR_ALL_ARRAYS_IN = [
  'hrState',
  'hostelsState',
  'campusServicesState',
  'communityState',
  'qualityState',
  'lecturerWorkspace',
  'examWorkspaceState',
] as const;

/** Domain state objects where only the named arrays are cleared (the rest is reference/content data). */
const CLEAR_SOME_ARRAYS_IN: Record<string, string[]> = {
  libraryState: ['loans', 'reservations', 'auditLog', 'books', 'digitalResources'],
  supportState: ['conversations', 'tickets', 'auditLog'], // keep help articles
  examTimetableState: ['manualRegistrations', 'runs', 'auditLogs'],
  aiGovernanceState: [
    'escalations',
    'escalationHistory',
    'fallbackQueries',
    'healthHistory',
    'indexJobs',
    'alerts',
    'audits',
    'usageRecords',
    'retrievalMetrics',
  ],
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

export function stripDemoOperationalData<T extends object>(db: T): T {
  const rec = db as AnyRecord;

  for (const key of CLEAR_TOP_LEVEL) if (Array.isArray(rec[key])) rec[key] = [];
  for (const key of CLEAR_ALL_ARRAYS_IN) emptyArrays(rec[key]);
  for (const [key, names] of Object.entries(CLEAR_SOME_ARRAYS_IN)) emptyArrays(rec[key], names);

  const seq = (rec.sequences ?? {}) as AnyRecord;
  Object.assign(seq, ZERO_SEQUENCES, { staffSeq: 0, registrationSeq: {} });
  rec.sequences = seq;
  return db;
}

export function cleanOperationalSliceIfNoDemo<T>(
  sliceKey:
    | 'hrState'
    | 'libraryState'
    | 'hostelsState'
    | 'campusServicesState'
    | 'communityState'
    | 'qualityState'
    | 'supportState'
    | 'examTimetableState'
    | 'operationsEntries'
    | 'certificationState'
    | 'lecturerWorkspace'
    | 'examWorkspaceState'
    | 'aiGovernanceState',
  value: T,
  env: Env = process.env
): T {
  if (!shouldStripDemoData(env) && !isCleanNoDemoRuntime(env)) {
    return value;
  }
  const wrapper = stripDemoOperationalData({ [sliceKey]: value });
  return wrapper[sliceKey] as T;
}

/**
 * Removes demo data from a freshly built seed database and keeps a single administrator.
 * Throws when the bootstrap administrator is not configured, because nobody could sign in.
 */
export function applyProductionDataPolicy<T extends object>(db: T, env: Env = process.env): T {
  const admin = readBootstrapAdmin(env);
  if (!admin) {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL must be set to a valid email address in production (the first administrator signs in with it).');
  }
  const rec = stripDemoOperationalData(db) as AnyRecord;
  const seq = (rec.sequences ?? {}) as AnyRecord;
  seq.staffSeq = 1;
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

/**
 * Clean 100%-real runtime policy: keeps institutional structure, removes all demo people
 * and demo transactions, and leaves staffAccounts empty until the real Super Admin is
 * claimed via /api/auth/bootstrap-admin (or configured via BOOTSTRAP_ADMIN_EMAIL).
 */
export function applyCleanRuntimePolicy<T extends object>(db: T, env: Env = process.env): T {
  if (readBootstrapAdmin(env)) {
    return applyProductionDataPolicy(db, env);
  }
  const rec = stripDemoOperationalData(db) as AnyRecord;
  rec.staffAccounts = [];
  return db;
}
