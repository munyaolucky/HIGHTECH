import crypto from 'node:crypto';
import { Router } from 'express';
import { eq, and, sql, desc } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  admissionsApplications,
  admissionRequirements,
  admissionDocuments,
  admissionDecisions,
  registrationNumberSequences,
  studentProfiles,
  studentStatusHistory,
  users,
  programmes,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import {
  AdmissionMemoryError,
  createMemoryAdmissionStore,
  createRequirement as createMemoryRequirement,
  listDecisions as listMemoryDecisions,
  listRequirements as listMemoryRequirements,
  recordDecision as recordMemoryDecision,
  uploadDocument as uploadMemoryDocument,
  verifyDocument as verifyMemoryDocument,
  type AdmissionDecisionType,
} from './admissions.memory.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { canAccessCampus } from '../../lib/accessScope.ts';
import { hashPasswordArgon2id } from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { commitBulkStudents, validateBulkStudents } from '../sis/sis.bulkImport.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import type {
  AdmissionApplicationRecord,
  AdmissionWorkflowStatus,
} from '../website/website.types.ts';
import {
  isSelfReferralCandidate,
  isStudentReferralCodeFormatValid,
  normalizeStudentReferralCode,
} from '../referrals/student-referrals.policy.ts';
import { isReferralsPgReady } from '../referrals/ensure-tables.ts';
import { generateRegistrationNumber } from './registration-number.service.ts';
import { validateApplicationProgramme } from './admissionsValidation.ts';
import onboardingRoutes, { getOnboardingDashboardData } from './onboarding.routes.ts';
import applicantInvitationsRoutes from './applicant-invitations.routes.ts';

const router = Router();
const memoryAdmissions = createMemoryAdmissionStore();

export function csvCell(value: unknown): string {
  const text = String(value ?? '');
  const safe = /^[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function evaluateAdmissionsScreening(
  input: { programmeName: string; meanGrade: string; category: string },
  _reviewerRole: string
): { eligible: boolean; recommendedStatus: 'ELIGIBLE' | 'CONDITIONAL' | 'INELIGIBLE'; minimumGradeRequired: string } {
  const grade = input.meanGrade.trim().toUpperCase();
  const gradeOrder = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'E'];
  const gradeIndex = gradeOrder.indexOf(grade);
  const isShortCourse = input.category === 'SHORT_COURSE'
    || input.programmeName.toLowerCase().includes('computer literacy');
  const minimum = isShortCourse ? 'E' : input.programmeName.toLowerCase().includes('business')
    ? 'D'
    : 'C-';
  const minimumIndex = gradeOrder.indexOf(minimum);
  if (gradeIndex < 0) {
    return { eligible: false, recommendedStatus: 'INELIGIBLE', minimumGradeRequired: minimum };
  }
  if (input.category === 'MATURE_ENTRY' && gradeIndex === minimumIndex) {
    return { eligible: true, recommendedStatus: 'CONDITIONAL', minimumGradeRequired: minimum };
  }

  if (gradeIndex <= minimumIndex) {
    return { eligible: true, recommendedStatus: 'ELIGIBLE', minimumGradeRequired: minimum };
  }
  if (input.category === 'MATURE_ENTRY') {
    return { eligible: true, recommendedStatus: 'CONDITIONAL', minimumGradeRequired: minimum };
  }
  return { eligible: false, recommendedStatus: 'INELIGIBLE', minimumGradeRequired: minimum };
}

function sendMemoryError(res: import('express').Response, err: unknown, fallback: string): boolean {
  if (err instanceof AdmissionMemoryError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return true;
  }
  res.status(500).json({ success: false, error: fallback });
  return false;
}

const ALLOWED_ADMISSION_STATUSES: Set<AdmissionWorkflowStatus> = new Set([
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'DOCUMENTS_REQUIRED',
  'APPROVED',
  'OFFER_SENT',
  'OFFER_ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'REGISTERED',
]);

const ADMISSION_TRANSITIONS: Record<AdmissionWorkflowStatus, AdmissionWorkflowStatus[]> = {
  DRAFT: ['SUBMITTED', 'WITHDRAWN'],
  SUBMITTED: ['UNDER_REVIEW', 'DOCUMENTS_REQUIRED', 'REJECTED', 'WITHDRAWN'],
  UNDER_REVIEW: ['DOCUMENTS_REQUIRED', 'APPROVED', 'REJECTED', 'WITHDRAWN'],
  DOCUMENTS_REQUIRED: ['UNDER_REVIEW', 'SUBMITTED', 'REJECTED', 'WITHDRAWN'],
  APPROVED: ['OFFER_SENT', 'DOCUMENTS_REQUIRED', 'REJECTED', 'WITHDRAWN'],
  OFFER_SENT: ['OFFER_ACCEPTED', 'REJECTED', 'WITHDRAWN'],
  OFFER_ACCEPTED: ['REGISTERED', 'WITHDRAWN'],
  REJECTED: [],
  WITHDRAWN: [],
  REGISTERED: [],
};

export function canTransitionAdmissionStatus(
  fromStatus: AdmissionWorkflowStatus,
  toStatus: AdmissionWorkflowStatus
): boolean {
  if (fromStatus === toStatus) return false;
  return ADMISSION_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

const TERMINAL_STATUSES = new Set<AdmissionWorkflowStatus>(['REJECTED', 'WITHDRAWN', 'REGISTERED']);

async function allocateStudentRegNumber(programmeName?: string): Promise<string> {
  return generateRegistrationNumber({
    programmeName,
    admissionYear: new Date().getFullYear(),
  });
}

async function createApplicationFromBody(
  body: Record<string, unknown>,
  initialStatus: AdmissionWorkflowStatus
): Promise<AdmissionApplicationRecord> {
  const store = getDb();
  const fullName = String(body.applicantName ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  const phone = String(body.phone ?? body.phoneNumber ?? '').trim();
  const rawProgrammeName = String(
    body.programmeName ?? body.targetProgramme ?? 'Diploma in Information Communication Technology (DICT)'
  ).trim();
  const rawProgrammeCode = body.programmeCode ? String(body.programmeCode).trim().toUpperCase() : undefined;
  const rawCampusName = String(body.campusName ?? body.targetCampus ?? 'Nairobi Main Campus').trim();
  const rawIntakeName = String(body.intakeName ?? body.intake ?? 'September 2026 Intake').trim();
  const rawStudyMode = String(body.studyMode ?? 'Full-time').trim();
  const nationalIdOrIndex = String(body.nationalIdOrIndex ?? 'KCSE-PENDING').trim();

  if (!fullName || !email) {
    throw new Error('Applicant full name and email are required.');
  }

  const progCheck = validateApplicationProgramme(
    {
      programmeCode: rawProgrammeCode,
      programmeName: rawProgrammeName,
      departmentName: body.departmentName ? String(body.departmentName) : undefined,
      campusName: rawCampusName,
      studyMode: rawStudyMode,
      intakeName: rawIntakeName,
    },
    store
  );
  if (!progCheck.valid || !progCheck.canonical) {
    const err = new Error(
      progCheck.error || 'Selected programme is unavailable for online admission.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }
  const programmeName = progCheck.canonical.programmeName;
  const programmeCode = progCheck.canonical.programmeCode;
  const departmentName = progCheck.canonical.departmentName;

  const duplicate = store.admissionApplications.find(
    (app) =>
      !TERMINAL_STATUSES.has(app.status) &&
      ((app.email.toLowerCase() === email && app.programmeName.toLowerCase() === programmeName.toLowerCase()) ||
        (nationalIdOrIndex !== 'KCSE-PENDING' &&
          app.nationalIdOrIndex.toLowerCase() === nationalIdOrIndex.toLowerCase() &&
          app.programmeName.toLowerCase() === programmeName.toLowerCase()))
  );
  if (duplicate) {
    const err = new Error(
      `An active admission application (${duplicate.applicationNumber}) already exists for this applicant and programme.`
    ) as Error & { statusCode?: number };
    err.statusCode = 409;
    throw err;
  }

  const referralCode = normalizeStudentReferralCode(body.referralCode);
  if (referralCode) {
    if (!isStudentReferralCodeFormatValid(referralCode)) {
      const invalid = new Error(
        'The referral invitation code format is invalid. Remove the code or use a valid invitation link.'
      ) as Error & { statusCode?: number };
      invalid.statusCode = 400;
      throw invalid;
    }

    let referrerEmail: string | null = null;
    let referrerRegNo: string | null = null;
    let activeReferral = false;

    if (await isReferralsPgReady()) {
      const { studentReferralCodes } = await import('../../../src/db/schema.ts');
      const referralRows = await db
        .select({
          code: studentReferralCodes.code,
          referrerUid: studentReferralCodes.referrerUid,
          registrationNumber: studentReferralCodes.registrationNumber,
        })
        .from(studentReferralCodes)
        .where(
          and(
            eq(studentReferralCodes.code, referralCode),
            eq(studentReferralCodes.active, true)
          )
        )
        .limit(1);

      const refRow = referralRows[0];
      if (refRow) {
        activeReferral = true;
        referrerRegNo = refRow.registrationNumber;
        const userRows = await db
          .select({ email: users.email })
          .from(users)
          .where(eq(users.uid, refRow.referrerUid))
          .limit(1);
        referrerEmail = userRows[0]?.email ?? null;
      }
    } else {
      const refRow = store.studentReferralCodes.find(
        (row) => row.code === referralCode && row.active
      );
      if (refRow) {
        activeReferral = true;
        referrerRegNo = refRow.registrationNumber;
        const studentMatch = store.studentAccounts.find(
          (s) =>
            s.id === refRow.referrerUid ||
            (refRow.registrationNumber && s.admissionNumber === refRow.registrationNumber)
        );
        const staffMatch = store.staffAccounts.find(
          (s) => s.id === refRow.referrerUid || s.employeeNumber === refRow.registrationNumber
        );
        referrerEmail = studentMatch?.email ?? staffMatch?.email ?? null;
      }
    }

    if (!activeReferral) {
      const invalid = new Error(
        'The referral invitation is invalid or inactive. Remove the referral code or use a valid invitation link.'
      ) as Error & { statusCode?: number };
      invalid.statusCode = 400;
      throw invalid;
    }

    if (
      isSelfReferralCandidate(
        { email: referrerEmail, registrationNumber: referrerRegNo },
        { email, nationalIdOrIndex }
      )
    ) {
      const selfErr = new Error(
        'You cannot apply using your own referral invitation link.'
      ) as Error & { statusCode?: number; code?: string };
      selfErr.statusCode = 400;
      selfErr.code = 'SELF_REFERRAL_NOT_ALLOWED';
      throw selfErr;
    }
  }

  const parts = fullName.split(/\s+/);
  const firstName = parts[0] || fullName;
  const lastName = parts.slice(1).join(' ') || parts[0] || '';
  const now = new Date().toISOString();
  const appNum = `APP-2026-${String(108 + store.admissionApplications.length).padStart(4, '0')}`;

  const record: AdmissionApplicationRecord = {
    id: `adm-app-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    applicationNumber: appNum,
    applicantName: fullName,
    firstName,
    lastName,
    email,
    phone,
    nationalIdOrIndex,
    programmeName,
    ...(programmeCode ? { programmeCode } : {}),
    departmentName,
    campusName: rawCampusName,
    intakeName: rawIntakeName,
    studyMode: rawStudyMode,
    meanGrade: String(body.meanGrade ?? 'C+').trim(),
    status: initialStatus,
    missingDocumentsNote: null,
    documents: Array.isArray(body.documents)
      ? (body.documents as { name: string; status: 'VERIFIED' | 'PENDING' | 'MISSING' }[])
      : [
          { name: 'KCSE Result Slip', status: 'PENDING' },
          { name: 'National ID Copy', status: 'PENDING' },
          { name: 'Passport Photo', status: 'PENDING' },
        ],
    offerLetterRef: null,
    offerIssuedAt: null,
    offerExpiresAt: null,
    reviewHistory: [
      {
        id: `hist-${crypto.randomBytes(4).toString('hex')}`,
        fromStatus: initialStatus,
        toStatus: initialStatus,
        actorId: 'applicant',
        actorName: fullName,
        note: 'Application submitted.',
        timestamp: now,
      },
    ],
    referralCode: referralCode || null,
    submittedAt: now,
    updatedAt: now,
  };

  store.admissionApplications.unshift(record);
  saveDb(store);

  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
    if (await isReferralsPgReady()) {
      await db.insert(admissionsApplications).values({
        id: record.id,
        applicationNumber: record.applicationNumber,
        applicantName: record.applicantName,
        firstName: record.firstName,
        lastName: record.lastName,
        email: record.email,
        phone: record.phone,
        nationalIdOrIndex: record.nationalIdOrIndex,
        programmeName: record.programmeName,
        departmentName: record.departmentName ?? null,
        campusName: record.campusName,
        intakeName: record.intakeName,
        studyMode: record.studyMode,
        meanGrade: record.meanGrade,
        status: record.status,
        missingDocumentsNote: record.missingDocumentsNote ?? null,
        documents: record.documents,
        offerLetterRef: record.offerLetterRef ?? null,
        offerIssuedAt: record.offerIssuedAt ? new Date(record.offerIssuedAt) : null,
        acceptedAt: record.acceptedAt ? new Date(record.acceptedAt) : null,
        reviewedByName: record.reviewedByName ?? null,
        approvedByName: record.approvedByName ?? null,
        generatedStudentRegNo: record.generatedStudentRegNo ?? null,
        linkedStudentId: record.linkedStudentId ?? null,
        referralCode: record.referralCode ?? null,
        submittedAt: new Date(record.submittedAt),
        updatedAt: new Date(record.updatedAt),
      });
    } else {
      await db.execute(sql`
        INSERT INTO admissions_applications (
          id, application_number, applicant_name, first_name, last_name, email,
          phone, national_id_or_index, programme_name, department_name, campus_name,
          intake_name, study_mode, mean_grade, status, missing_documents_note,
          documents, offer_letter_ref, offer_issued_at, accepted_at,
          reviewed_by_name, approved_by_name, generated_student_reg_no,
          linked_student_id, submitted_at, updated_at
        ) VALUES (
          ${record.id}, ${record.applicationNumber}, ${record.applicantName},
          ${record.firstName}, ${record.lastName}, ${record.email}, ${record.phone},
          ${record.nationalIdOrIndex}, ${record.programmeName},
          ${record.departmentName ?? null}, ${record.campusName}, ${record.intakeName},
          ${record.studyMode}, ${record.meanGrade}, ${record.status},
          ${record.missingDocumentsNote ?? null}, ${JSON.stringify(record.documents)}::jsonb,
          ${record.offerLetterRef ?? null},
          ${record.offerIssuedAt ? new Date(record.offerIssuedAt) : null},
          ${record.acceptedAt ? new Date(record.acceptedAt) : null},
          ${record.reviewedByName ?? null}, ${record.approvedByName ?? null},
          ${record.generatedStudentRegNo ?? null}, ${record.linkedStudentId ?? null},
          ${new Date(record.submittedAt)}, ${new Date(record.updatedAt)}
        )
      `);
    }
  }

  return record;
}

// Public online application endpoint from website /apply
router.post('/apply', async (req, res) => {
  try {
    const created = await createApplicationFromBody(req.body ?? {}, 'SUBMITTED');
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    const status = (err as { statusCode?: number })?.statusCode ?? 400;
    res.status(status).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to submit online application.',
    });
  }
});

router.post('/draft', async (req, res) => {
  try {
    const body = req.body ?? {};
    const created = await createApplicationFromBody(body, 'DRAFT');
    const store = getDb();
    const record = store.admissionApplications.find((a) => a.id === created.id) ?? created;
    record.category = String(body.category ?? '').trim() || undefined;
    record.draftToken = crypto.randomBytes(24).toString('hex');
    record.updatedAt = new Date().toISOString();
    saveDb(store);
    res.status(201).json({ success: true, data: record });
  } catch (err) {
    const status = (err as { statusCode?: number })?.statusCode ?? 400;
    res.status(status).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to save draft application.',
    });
  }
});

router.get('/draft', (req, res) => {
  const ref = typeof req.query.ref === 'string' ? req.query.ref.trim() : '';
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const store = getDb();
  const record = store.admissionApplications.find(
    (a) => a.applicationNumber.toLowerCase() === ref.toLowerCase() && a.status === 'DRAFT'
  );
  const expected = record?.draftToken ?? '';
  const tokenMatches =
    Boolean(expected) &&
    expected.length === token.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
  if (!record || !tokenMatches) {
    res.status(404).json({ success: false, error: 'Draft application not found.' });
    return;
  }
  res.json({ success: true, data: record });
});

router.get('/public/track', (req, res) => {
  const ref = typeof req.query.ref === 'string' ? req.query.ref.trim() : '';
  const identifier = typeof req.query.identifier === 'string' ? req.query.identifier.trim() : '';
  const store = getDb();
  const record = store.admissionApplications.find(
    (a) => a.applicationNumber.toLowerCase() === ref.toLowerCase()
  );
  const idLower = identifier.toLowerCase();
  const idDigits = identifier.replace(/\D/g, '');
  const matches =
    Boolean(record) &&
    (record!.email.toLowerCase() === idLower ||
      record!.nationalIdOrIndex.toLowerCase() === idLower ||
      (idDigits.length >= 9 && record!.phone.replace(/\D/g, '').endsWith(idDigits)));
  if (!record || !matches) {
    res.status(404).json({ success: false, error: 'Application not found for the supplied credentials.' });
    return;
  }
  res.json({
    success: true,
    data: {
      id: record.id,
      applicationNumber: record.applicationNumber,
      applicantName: record.applicantName,
      email: record.email,
      phone: record.phone,
      programmeName: record.programmeName,
      campusName: record.campusName,
      intakeName: record.intakeName,
      category: record.category ?? null,
      meanGrade: record.meanGrade,
      status: record.status,
      offerLetterRef: record.offerLetterRef ?? null,
      offerExpiresAt: record.offerExpiresAt ?? null,
      submittedAt: record.submittedAt,
      updatedAt: record.updatedAt,
      feeVerification: record.feeVerification ?? null,
    },
  });
});

router.get('/public/verify-offer/:ref', (req, res) => {
  const ref = req.params.ref.trim();
  const store = getDb();
  const record = store.admissionApplications.find((a) => a.offerLetterRef === ref);
  const notExpired =
    !record?.offerExpiresAt || new Date(record.offerExpiresAt).getTime() > Date.now();
  const valid = Boolean(record && record.status === 'OFFER_SENT' && notExpired);
  res.json({
    success: true,
    data: {
      valid,
      offerLetterRef: ref,
      applicationNumber: record?.applicationNumber ?? null,
      applicantName: record?.applicantName ?? null,
      programmeName: record?.programmeName ?? null,
      campusName: record?.campusName ?? null,
      intakeName: record?.intakeName ?? null,
      status: record?.status ?? null,
      offerExpiresAt: record?.offerExpiresAt ?? null,
    },
  });
});

const FEE_VERIFICATION_STATUSES = new Set(['PAID', 'WAIVED', 'PENDING', 'FAILED', 'PARTIAL']);

router.post(
  '/:id/fee-verification',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    const statusRaw = String(req.body?.status ?? '').trim().toUpperCase();
    if (!FEE_VERIFICATION_STATUSES.has(statusRaw)) {
      res.status(400).json({
        success: false,
        error: 'Fee verification status must be one of PAID, WAIVED, PENDING, FAILED, PARTIAL.',
      });
      return;
    }
    const store = getDb();
    const record = store.admissionApplications.find((a) => a.id === req.params.id);
    if (!record) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }
    const status = statusRaw as NonNullable<AdmissionApplicationRecord['feeVerification']>['status'];
    record.feeVerification = {
      status,
      blocking: status !== 'PAID' && status !== 'WAIVED',
      amountKes:
        req.body?.amountKes === undefined || req.body?.amountKes === null
          ? null
          : Number(req.body.amountKes),
      reference: req.body?.reference ? String(req.body.reference) : null,
      note: req.body?.note ? String(req.body.note) : null,
      verifiedByName: req.staffUser?.fullName ?? null,
      verifiedAt: new Date().toISOString(),
    };
    record.updatedAt = new Date().toISOString();
    saveDb(store);
    res.json({ success: true, data: record });
  }
);

router.get(
  '/reports/export.csv',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  (req, res) => {
    const store = getDb();
    const headers = [
      'Application Number',
      'Applicant Name',
      'Email',
      'Phone',
      'National ID / Index',
      'Programme',
      'Campus',
      'Intake',
      'Category',
      'Mean Grade',
      'Status',
      'Fee Verification',
      'Submitted At',
    ];
    const lines = [headers.map(csvCell).join(',')];
    for (const app of store.admissionApplications) {
      lines.push(
        [
          app.applicationNumber,
          app.applicantName,
          app.email,
          app.phone,
          app.nationalIdOrIndex,
          app.programmeName,
          app.campusName,
          app.intakeName,
          app.category ?? '',
          app.meanGrade,
          app.status,
          app.feeVerification?.status ?? '',
          app.submittedAt,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    res
      .status(200)
      .set('Content-Type', 'text/csv; charset=utf-8')
      .set('Content-Disposition', 'attachment; filename="admissions-applications.csv"')
      .send(lines.join('\r\n'));
  }
);

// Authenticated Staff Admissions Queue
router.get(
  '/',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
    const campus = typeof req.query.campus === 'string' ? req.query.campus : 'ALL';

    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 20) || 20));

    let all: AdmissionApplicationRecord[];

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      const rows = await db.select().from(admissionsApplications).orderBy(desc(admissionsApplications.submittedAt));
      all = rows.map((r) => ({
        id: r.id,
        applicationNumber: r.applicationNumber,
        applicantName: r.applicantName,
        firstName: r.firstName,
        lastName: r.lastName,
        email: r.email,
        phone: r.phone ?? '',
        nationalIdOrIndex: r.nationalIdOrIndex,
        programmeName: r.programmeName,
        departmentName: r.departmentName ?? undefined,
        campusName: r.campusName,
        intakeName: r.intakeName,
        studyMode: r.studyMode,
        meanGrade: r.meanGrade,
        status: r.status as AdmissionWorkflowStatus,
        missingDocumentsNote: r.missingDocumentsNote ?? null,
        documents: Array.isArray(r.documents) ? r.documents : [],
        offerLetterRef: r.offerLetterRef ?? null,
        offerIssuedAt: r.offerIssuedAt?.toISOString() ?? null,
        acceptedAt: r.acceptedAt?.toISOString() ?? null,
        reviewedByName: r.reviewedByName ?? null,
        approvedByName: r.approvedByName ?? null,
        generatedStudentRegNo: r.generatedStudentRegNo ?? null,
        linkedStudentId: r.linkedStudentId ?? null,
        submittedAt: r.submittedAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      }));
    } else {
      const store = getDb();
      all = store.admissionApplications;
    }

    const filtered = all.filter((app) => {
      if (status !== 'ALL' && app.status !== status) return false;
      if (campus !== 'ALL' && app.campusName !== campus) return false;
      if (q) {
        const hay = `${app.applicationNumber} ${app.applicantName} ${app.email} ${app.programmeName}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    const total = filtered.length;

    res.json({
      success: true,
      data: {
        items: filtered.slice((page - 1) * pageSize, page * pageSize),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        summary: {
          total: all.length,
          submittedOrReview: all.filter((a) => ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status)).length,
          documentsRequired: all.filter((a) => a.status === 'DOCUMENTS_REQUIRED').length,
          offersAndAccepted: all.filter((a) => ['APPROVED', 'OFFER_SENT', 'OFFER_ACCEPTED'].includes(a.status)).length,
          registered: all.filter((a) => a.status === 'REGISTERED').length,
        },
      },
    });
  }
);

// Dedicated RBAC-enforced Admissions Application Queue endpoint (with HOD department scoping & finance doc redaction)
router.get(
  '/applications',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
    const campus = typeof req.query.campus === 'string' ? req.query.campus : 'ALL';
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 20) || 20));

    const user = req.staffUser!;
    const role = String(user.role ?? '').toUpperCase();
    const isFinanceRole = role === 'FINANCE' || role === 'BURSAR' || role === 'ACCOUNTANT';
    const isHodRole = role === 'HOD' && Boolean(user.department);

    const store = getDb();
    let all = store.admissionApplications.slice();
    if (isHodRole) {
      const deptNorm = String(user.department).toLowerCase();
      all = all.filter(
        (app) => !app.departmentName || app.departmentName.toLowerCase().includes(deptNorm)
      );
    }

    const filtered = all.filter((app) => {
      if (status !== 'ALL' && app.status !== status) return false;
      if (campus !== 'ALL' && app.campusName !== campus) return false;
      if (q) {
        const hay =
          `${app.applicationNumber} ${app.applicantName} ${app.email} ${app.programmeName} ${app.programmeCode ?? ''} ${app.departmentName ?? ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    const total = filtered.length;
    const items = filtered.slice((page - 1) * pageSize, page * pageSize).map((app) => {
      if (isFinanceRole) {
        return {
          ...app,
          documents: [],
          draftToken: undefined,
        };
      }
      return {
        ...app,
        draftToken: undefined,
      };
    });

    res.json({
      success: true,
      data: {
        items,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        summary: {
          total: all.length,
          submittedOrReview: all.filter((a) => ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status)).length,
          documentsRequired: all.filter((a) => a.status === 'DOCUMENTS_REQUIRED').length,
          offersAndAccepted: all.filter((a) => ['APPROVED', 'OFFER_SENT', 'OFFER_ACCEPTED'].includes(a.status)).length,
          registered: all.filter((a) => a.status === 'REGISTERED').length,
        },
      },
    });
  }
);

router.post(
  '/bulk-registration/validate',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE, STAFF_PERMISSIONS.REGISTRATION_MANAGE),
  async (req, res) => {
    try {
      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
      }
      const staff = req.staffUser!;
      const year = req.body?.year ? Number(req.body.year) : 2026;
      const result = await validateBulkStudents(
        {
          csvText: typeof req.body?.csvText === 'string' ? req.body.csvText : undefined,
          fileBase64: typeof req.body?.fileBase64 === 'string' ? req.body.fileBase64 : undefined,
          fileName: typeof req.body?.fileName === 'string' ? req.body.fileName : undefined,
          matrix: Array.isArray(req.body?.matrix) ? req.body.matrix : undefined,
        },
        year,
        {
          allowedCampusCheck: (campusId, campusName) =>
            canAccessCampus(staff, campusId) || canAccessCampus(staff, campusName),
        }
      );

      res.json({ success: true, data: result });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to validate student spreadsheet.',
      });
    }
  }
);

router.post(
  '/bulk-registration/commit',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE, STAFF_PERMISSIONS.REGISTRATION_MANAGE),
  async (req, res) => {
    try {
      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
      }
      const staff = req.staffUser!;
      const year = req.body?.year ? Number(req.body.year) : 2026;
      const commitValidOnly = Boolean(req.body?.commitValidOnly);

      const result = await commitBulkStudents(
        {
          id: staff.id,
          fullName: staff.fullName,
          role: staff.role,
          campusId: staff.campusId,
        },
        {
          csvText: typeof req.body?.csvText === 'string' ? req.body.csvText : undefined,
          fileBase64: typeof req.body?.fileBase64 === 'string' ? req.body.fileBase64 : undefined,
          fileName: typeof req.body?.fileName === 'string' ? req.body.fileName : undefined,
          matrix: Array.isArray(req.body?.matrix) ? req.body.matrix : undefined,
        },
        year,
        commitValidOnly,
        {
          createAdmissionEntries: true,
          sourceLabel: 'Admissions Bulk Registration Upload',
          allowedCampusCheck: (campusId, campusName) =>
            canAccessCampus(staff, campusId) || canAccessCampus(staff, campusName),
        }
      );

      res.status(201).json({ success: true, data: result });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to commit bulk student registrations.';
      const status =
        message.includes('Validation found') ||
        message.includes('No valid') ||
        message.includes('Spreadsheet') ||
        message.includes('Header row') ||
        message.includes('Legacy binary') ||
        message.includes('OpenXML') ||
        message.includes('Maximum') ||
        message.includes('Please upload')
          ? 400
          : 500;
      res.status(status).json({
        success: false,
        error: message,
      });
    }
  }
);

router.get(
  '/:id',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  (req, res) => {
    const store = getDb();
    const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }
    res.json({ success: true, data: app });
  }
);

router.post(
  '/',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const created = await createApplicationFromBody(req.body ?? {}, 'UNDER_REVIEW');
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      const status = (err as { statusCode?: number })?.statusCode ?? 400;
      res.status(status).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to create admission record.',
      });
    }
  }
);

router.post(
  '/:id/documents',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    const store = getDb();
    const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }

    const docName = String(req.body?.name ?? '').trim();
    const docStatus = String(req.body?.status ?? 'VERIFIED').toUpperCase() as 'VERIFIED' | 'PENDING' | 'MISSING';
    if (!docName || !['VERIFIED', 'PENDING', 'MISSING'].includes(docStatus)) {
      res.status(400).json({ success: false, error: 'Valid document name and status (VERIFIED, PENDING, MISSING) are required.' });
      return;
    }

    const existing = app.documents.find((d) => d.name.toLowerCase() === docName.toLowerCase());
    if (existing) {
      existing.status = docStatus;
    } else {
      app.documents.push({ name: docName, status: docStatus });
    }
    app.updatedAt = new Date().toISOString();
    appendStaffAuditLog(store, {
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.fullName,
      actorRole: req.staffUser!.role,
      action: 'ADMISSION_DOCUMENT_UPDATED',
      description: `Marked "${docName}" as ${docStatus} for application ${app.applicationNumber}.`,
      campusId: req.staffUser!.campusId,
    });
    saveDb(store);

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      await db
        .update(admissionsApplications)
        .set({ documents: app.documents, updatedAt: new Date(app.updatedAt) })
        .where(eq(admissionsApplications.id, app.id));
    }

    res.json({ success: true, data: app });
  }
);

router.patch(
  '/:id/status',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    const store = getDb();
    const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }

    const nextStatus = String(req.body?.status ?? '').toUpperCase() as AdmissionWorkflowStatus;
    if (!ALLOWED_ADMISSION_STATUSES.has(nextStatus)) {
      res.status(400).json({ success: false, error: 'Invalid admission workflow status.' });
      return;
    }

    if (!canTransitionAdmissionStatus(app.status, nextStatus)) {
      res.status(409).json({
        success: false,
        error: `Transition from ${app.status} to ${nextStatus} is not permitted.`,
      });
      return;
    }

    const reasonNote = String(req.body?.reason ?? req.body?.missingDocumentsNote ?? req.body?.note ?? '').trim();
    if ((nextStatus === 'DOCUMENTS_REQUIRED' || nextStatus === 'REJECTED' || nextStatus === 'WITHDRAWN') && !reasonNote) {
      res.status(400).json({
        success: false,
        error: `A clear reason is mandatory when moving an application to ${nextStatus}.`,
      });
      return;
    }

    const waiverReason = String(req.body?.waiverReason ?? '').trim();
    if (nextStatus === 'OFFER_SENT') {
      const hasUnverified = app.documents.some((d) => d.status !== 'VERIFIED');
      if (hasUnverified && !waiverReason) {
        res.status(400).json({
          success: false,
          error: 'All required checklist documents must be VERIFIED (or accompanied by an explicit waiverReason) before issuing an admission offer.',
        });
        return;
      }
      if (waiverReason) {
        app.waiverReason = waiverReason;
      }
    }

    const prevStatus = app.status;
    const now = new Date().toISOString();
    app.status = nextStatus;
    app.updatedAt = now;
    app.reviewedByName = req.staffUser!.fullName;

    if (nextStatus === 'DOCUMENTS_REQUIRED') {
      app.missingDocumentsNote = reasonNote;
    } else if (nextStatus !== 'REJECTED') {
      app.missingDocumentsNote = null;
    }

    if (nextStatus === 'REJECTED') {
      app.rejectionReason = reasonNote;
    }
    if (nextStatus === 'WITHDRAWN') {
      app.withdrawalReason = reasonNote;
    }
    if (nextStatus === 'APPROVED') {
      app.approvedByName = req.staffUser!.fullName;
    }

    if (nextStatus === 'OFFER_SENT') {
      if (!app.offerLetterRef) {
        app.offerLetterRef = `HCA/OFR/2026/${String(store.admissionApplications.length + 20).padStart(4, '0')}`;
      }
      app.offerIssuedAt = now;
      app.offerExpiresAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
      app.approvedByName = app.approvedByName ?? req.staffUser!.fullName;
    }

    if (nextStatus === 'OFFER_ACCEPTED') {
      if (app.offerExpiresAt && Date.now() > new Date(app.offerExpiresAt).getTime()) {
        res.status(409).json({ success: false, error: 'Offer window has expired.' });
        return;
      }
      app.acceptedAt = now;
    }

    app.reviewHistory = app.reviewHistory ?? [];
    app.reviewHistory.unshift({
      id: `hist-${crypto.randomBytes(4).toString('hex')}`,
      fromStatus: prevStatus,
      toStatus: nextStatus,
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.fullName,
      note: reasonNote || waiverReason || null,
      timestamp: now,
    });

    appendStaffAuditLog(store, {
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.fullName,
      actorRole: req.staffUser!.role,
      action: `ADMISSION_${nextStatus}`,
      description: `Application ${app.applicationNumber} transitioned from ${prevStatus} to ${nextStatus}.`,
      campusId: req.staffUser!.campusId,
    });
    saveDb(store);

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      await db
        .update(admissionsApplications)
        .set({
          status: nextStatus,
          missingDocumentsNote: app.missingDocumentsNote ?? null,
          reviewedByName: app.reviewedByName ?? null,
          approvedByName: app.approvedByName ?? null,
          offerLetterRef: app.offerLetterRef ?? null,
          offerIssuedAt: app.offerIssuedAt ? new Date(app.offerIssuedAt) : null,
          acceptedAt: app.acceptedAt ? new Date(app.acceptedAt) : null,
          updatedAt: new Date(now),
        })
        .where(eq(admissionsApplications.id, String(req.params.id)));
    }

    res.json({ success: true, data: app });
  }
);

router.post(
  '/:id/offer-response',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    const store = getDb();
    const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }
    if (app.status !== 'OFFER_SENT') {
      res.status(409).json({ success: false, error: 'Offer response requires OFFER_SENT status.' });
      return;
    }
    const accept = req.body?.decision !== 'DECLINE';
    const now = new Date().toISOString();
    if (accept && app.offerExpiresAt && Date.now() > new Date(app.offerExpiresAt).getTime()) {
      res.status(409).json({ success: false, error: 'This offer has expired.' });
      return;
    }
    const prev = app.status;
    app.status = accept ? 'OFFER_ACCEPTED' : 'WITHDRAWN';
    if (accept) {
      app.acceptedAt = now;
    } else {
      app.withdrawalReason = String(req.body?.reason ?? 'Applicant declined offer.').trim();
    }
    app.updatedAt = now;
    app.reviewHistory = app.reviewHistory ?? [];
    app.reviewHistory.unshift({
      id: `hist-${crypto.randomBytes(4).toString('hex')}`,
      fromStatus: prev,
      toStatus: app.status,
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.fullName,
      note: accept ? 'Offer accepted.' : app.withdrawalReason ?? null,
      timestamp: now,
    });
    saveDb(store);
    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      await db
        .update(admissionsApplications)
        .set({
          status: app.status,
          acceptedAt: app.acceptedAt ? new Date(app.acceptedAt) : null,
          updatedAt: new Date(now),
        })
        .where(eq(admissionsApplications.id, String(req.params.id)));
    }
    res.json({ success: true, data: app });
  }
);

router.post(
  '/:id/withdraw',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    const store = getDb();
    const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }
    if (!canTransitionAdmissionStatus(app.status, 'WITHDRAWN')) {
      res.status(409).json({ success: false, error: `Cannot withdraw application in ${app.status} state.` });
      return;
    }
    const reason = String(req.body?.reason ?? '').trim();
    if (!reason) {
      res.status(400).json({ success: false, error: 'Withdrawal reason is required.' });
      return;
    }
    const prev = app.status;
    const now = new Date().toISOString();
    app.status = 'WITHDRAWN';
    app.withdrawalReason = reason;
    app.updatedAt = now;
    app.reviewHistory = app.reviewHistory ?? [];
    app.reviewHistory.unshift({
      id: `hist-${crypto.randomBytes(4).toString('hex')}`,
      fromStatus: prev,
      toStatus: 'WITHDRAWN',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.fullName,
      note: reason,
      timestamp: now,
    });
    saveDb(store);
    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      await db
        .update(admissionsApplications)
        .set({
          status: 'WITHDRAWN',
          updatedAt: new Date(now),
        })
        .where(eq(admissionsApplications.id, String(req.params.id)));
    }
    res.json({ success: true, data: app });
  }
);

router.post(
  '/:id/convert',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.REGISTRATION_MANAGE),
  async (req, res) => {
    try {
      const store = getDb();
      const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
      if (!app) {
        res.status(404).json({ success: false, error: 'Admission application not found.' });
        return;
      }

      if (!['APPROVED', 'OFFER_SENT', 'OFFER_ACCEPTED'].includes(app.status)) {
        res.status(400).json({
          success: false,
          error: 'Only approved or offer-accepted applicants may be converted into registered students.',
        });
        return;
      }

      if (app.generatedStudentRegNo) {
        res.json({ success: true, data: app });
        return;
      }

      const registrationNumber = await allocateStudentRegNumber(app.programmeName);
      let linkedStudentId: string | null = null;

      const initialPassword =
        process.env.SEED_DEFAULT_PASSWORD && process.env.SEED_DEFAULT_PASSWORD.length >= 12
          ? process.env.SEED_DEFAULT_PASSWORD
          : crypto.randomBytes(24).toString('base64url');
      const initialPasswordHash = await hashPasswordArgon2id(initialPassword);

      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        linkedStudentId = await db.transaction(async (tx) => {
          const existingUser = await tx
            .select()
            .from(users)
            .where(eq(users.email, app.email.toLowerCase()))
            .limit(1);

          let userId = existingUser[0]?.id;
          if (!userId) {
            const [createdUser] = await tx
              .insert(users)
              .values({
                uid: `acc-stu-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
                email: app.email.toLowerCase(),
                registrationNumber,
                fullName: app.applicantName,
                primaryRole: 'STUDENT',
                accountStatus: 'ACTIVE',
                passwordHash: initialPasswordHash,
                mustChangePassword: true,
                emailVerifiedAt: null,
                emailVerificationRequired: true,
                requiresProfileCompletion: true,
                campusId: 'cmp-nairobi',
                departmentId: 'dept-computing',
              })
              .returning();
            userId = createdUser.id;
          }

          const profileId = `sis-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
          await tx.insert(studentProfiles).values({
            id: profileId,
            userId,
            registrationNumber,
            fullName: app.applicantName,
            email: app.email.toLowerCase(),
            phoneNumber: app.phone || null,
            campusId: 'cmp-nairobi',
            campusName: app.campusName,
            departmentId: 'dept-computing',
            departmentName: app.departmentName ?? 'School of Computing & Informatics',
            programmeId: 'prog-dict-l6',
            programmeName: app.programmeName,
            intakeName: app.intakeName,
            admissionDate: new Date(),
            status: 'ADMITTED',
            profileCompleted: false,
          });

          await tx.insert(studentStatusHistory).values({
            id: `sth-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            studentId: profileId,
            previousStatus: null,
            newStatus: 'ADMITTED',
            reason: `Converted from Admissions Application ${app.applicationNumber}.`,
            changedById: req.staffUser!.id,
            changedByName: req.staffUser!.fullName,
          });

          await tx
            .update(admissionsApplications)
            .set({
              status: 'REGISTERED',
              generatedStudentRegNo: registrationNumber,
              linkedStudentId: profileId,
              updatedAt: new Date(),
            })
            .where(eq(admissionsApplications.id, String(req.params.id)));

          return profileId;
        });
      } else {
        linkedStudentId = `stu-${crypto.randomBytes(4).toString('hex')}`;
        store.studentAccounts.push({
          id: linkedStudentId,
          admissionNumber: registrationNumber,
          fullName: app.applicantName,
          email: app.email,
          programme: app.programmeName,
          campusId: 'cmp-nairobi',
          campusName: app.campusName,
          status: 'ACTIVE',
          createdAt: new Date().toISOString(),
          createdById: req.staffUser!.id,
        });
      }

      const prev = app.status;
      app.status = 'REGISTERED';
      app.generatedStudentRegNo = registrationNumber;
      app.linkedStudentId = linkedStudentId;
      app.updatedAt = new Date().toISOString();
      app.reviewHistory = app.reviewHistory ?? [];
      app.reviewHistory.unshift({
        id: `hist-${crypto.randomBytes(4).toString('hex')}`,
        fromStatus: prev,
        toStatus: 'REGISTERED',
        actorId: req.staffUser!.id,
        actorName: req.staffUser!.fullName,
        note: `Converted to student ${registrationNumber}`,
        timestamp: app.updatedAt,
      });

      appendStaffAuditLog(store, {
        actorId: req.staffUser!.id,
        actorName: req.staffUser!.fullName,
        actorRole: req.staffUser!.role,
        action: 'ADMISSION_CONVERTED_TO_STUDENT',
        description: `Converted ${app.applicationNumber} to registered student ${registrationNumber}.`,
        campusId: req.staffUser!.campusId,
      });
      saveDb(store);

      res.json({ success: true, data: app });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to convert applicant into student.',
      });
    }
  }
);

// ============================================================================
// ADMISSION REQUIREMENTS ROUTES
// ============================================================================

// GET /api/admissions/requirements/:programmeId - Get requirements for a programme
router.get(
  '/requirements/:programmeId',
  requireAuth,
  async (req, res) => {
    try {
      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const requirements = await db
          .select()
          .from(admissionRequirements)
          .where(and(eq(admissionRequirements.programmeId, req.params.programmeId), eq(admissionRequirements.active, true)))
          .orderBy(admissionRequirements.displayOrder);
        res.json({ success: true, data: requirements });
        return;
      }

      // In-memory fallback - derive from programme
      const programme = getDb().programmes.find((p) => p.id === req.params.programmeId);
      if (!programme) {
        res.status(404).json({ success: false, error: 'Programme not found' });
        return;
      }

      const fallbackReqs: Array<{
        id: string;
        programmeId: string;
        requirementType: string;
        requirementName: string;
        isMandatory: boolean;
        description: string;
        minimumGrade?: string;
        displayOrder: number;
        active: boolean;
      }> = [
        { id: `req-${programme.id}-1`, programmeId: programme.id, requirementType: 'DOCUMENT', requirementName: 'KCSE Result Slip', isMandatory: true, description: 'Official KCSE result slip or equivalent', displayOrder: 1, active: true },
        { id: `req-${programme.id}-2`, programmeId: programme.id, requirementType: 'DOCUMENT', requirementName: 'National ID Copy', isMandatory: true, description: 'Copy of National ID or Birth Certificate', displayOrder: 2, active: true },
        { id: `req-${programme.id}-3`, programmeId: programme.id, requirementType: 'DOCUMENT', requirementName: 'Passport Photo', isMandatory: true, description: 'Recent passport-size photograph', displayOrder: 3, active: true },
      ];

      if (programme.minimumKcseGrade) {
        fallbackReqs.unshift({
          id: `req-${programme.id}-0`,
          programmeId: programme.id,
          requirementType: 'ACADEMIC',
          requirementName: 'Minimum KCSE Grade',
          isMandatory: true,
          description: `Minimum KCSE mean grade of ${programme.minimumKcseGrade}`,
          minimumGrade: programme.minimumKcseGrade,
          displayOrder: 0,
          active: true,
        });
      }

      const custom = listMemoryRequirements(memoryAdmissions, req.params.programmeId);
      res.json({ success: true, data: [...fallbackReqs, ...custom] });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to fetch admission requirements' });
    }
  }
);

// POST /api/admissions/requirements - Create admission requirement (admin)
router.post(
  '/requirements',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const { programmeId, requirementType, requirementName, description, isMandatory, minimumGrade, subjectRequirements, acceptedAlternatives, displayOrder } = req.body;

      if (!programmeId || !requirementType || !requirementName) {
        res.status(400).json({ success: false, error: 'programmeId, requirementType, and requirementName are required' });
        return;
      }

      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const [created] = await db
          .insert(admissionRequirements)
          .values({
            id: `req-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
            programmeId,
            requirementType,
            requirementName,
            description,
            isMandatory: isMandatory ?? true,
            minimumGrade,
            subjectRequirements: subjectRequirements ?? [],
            acceptedAlternatives,
            displayOrder: displayOrder ?? 0,
            active: true,
          })
          .returning();
        res.json({ success: true, data: created });
        return;
      }

      const created = createMemoryRequirement(memoryAdmissions, {
        programmeId,
        requirementType,
        requirementName,
        description,
        isMandatory,
        minimumGrade,
        subjectRequirements,
        acceptedAlternatives,
        displayOrder,
      });
      res.json({ success: true, data: created });
    } catch (err) {
      sendMemoryError(res, err, 'Failed to create admission requirement');
    }
  }
);

// ============================================================================
// ADMISSION DOCUMENTS ROUTES
// ============================================================================

// GET /api/admissions/applications/:applicationId/documents - Get documents for an application
router.get(
  '/applications/:applicationId/documents',
  requireAuth,
  async (req, res) => {
    try {
      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const documents = await db
          .select()
          .from(admissionDocuments)
          .where(eq(admissionDocuments.applicationId, req.params.applicationId))
          .orderBy(admissionDocuments.createdAt);
        res.json({ success: true, data: documents });
        return;
      }

      // In-memory fallback
      const app = getDb().admissionApplications.find((a) => a.id === req.params.applicationId);
      if (!app) {
        res.status(404).json({ success: false, error: 'Application not found' });
        return;
      }

      const docs = app.documents.map((d, i) => ({
        id: `doc-${app.id}-${i}`,
        applicationId: app.id,
        documentType: d.name.toUpperCase().replace(/\s+/g, '_'),
        fileName: d.name,
        status: d.status,
        uploadedByName: 'Applicant',
        createdAt: app.submittedAt,
      }));

      res.json({ success: true, data: docs });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to fetch admission documents' });
    }
  }
);

// POST /api/admissions/applications/:applicationId/documents - Upload document
router.post(
  '/applications/:applicationId/documents',
  requireAuth,
  async (req, res) => {
    try {
      const { requirementId, documentType, fileName, mimeType, fileSizeBytes, fileContentBase64 } = req.body;

      if (!requirementId || !documentType || !fileName) {
        res.status(400).json({ success: false, error: 'requirementId, documentType, and fileName are required' });
        return;
      }

      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const [created] = await db
          .insert(admissionDocuments)
          .values({
            id: `doc-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
            applicationId: req.params.applicationId,
            requirementId,
            documentType,
            fileName,
            mimeType,
            fileSizeBytes: fileSizeBytes ?? 0,
            fileContentBase64: fileContentBase64 ?? '',
            status: 'PENDING',
            uploadedById: req.staffUser?.id ?? 'applicant',
            uploadedByName: req.staffUser?.fullName ?? 'Applicant',
          })
          .returning();
        res.json({ success: true, data: created });
        return;
      }

      const uploaded = uploadMemoryDocument(getDb().admissionApplications, req.params.applicationId, {
        documentType,
        fileName,
        mimeType,
        fileSizeBytes,
      });
      saveDb(getDb());
      res.json({ success: true, data: uploaded });
    } catch (err) {
      sendMemoryError(res, err, 'Failed to upload admission document');
    }
  }
);

// PATCH /api/admissions/documents/:documentId/verify - Verify/reject document
router.patch(
  '/documents/:documentId/verify',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const { status, rejectionReason } = req.body; // VERIFIED | REJECTED

      if (!['VERIFIED', 'REJECTED'].includes(status)) {
        res.status(400).json({ success: false, error: 'Invalid status' });
        return;
      }

      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const [updated] = await db
          .update(admissionDocuments)
          .set({
            status,
            verifiedById: req.staffUser!.id,
            verifiedByName: req.staffUser!.fullName,
            verifiedAt: status === 'VERIFIED' ? new Date() : null,
            rejectionReason: status === 'REJECTED' ? rejectionReason : null,
            updatedAt: new Date(),
          })
          .where(eq(admissionDocuments.id, req.params.documentId))
          .returning();

        if (!updated) {
          res.status(404).json({ success: false, error: 'Document not found' });
          return;
        }

        res.json({ success: true, data: updated });
        return;
      }

      const verified = verifyMemoryDocument(
        getDb().admissionApplications,
        req.params.documentId,
        { status, rejectionReason },
        { id: req.staffUser!.id, name: req.staffUser!.fullName },
      );
      saveDb(getDb());
      res.json({ success: true, data: verified });
    } catch (err) {
      sendMemoryError(res, err, 'Failed to verify document');
    }
  }
);

// ============================================================================
// ADMISSION DECISIONS ROUTES
// ============================================================================

// POST /api/admissions/applications/:applicationId/decisions - Record decision
router.post(
  '/applications/:applicationId/decisions',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const { decision, reason, conditions, effectiveAt, offerLetterRef, offerExpiresAt } = req.body;

      const validDecisions = ['APPROVED', 'REJECTED', 'CONDITIONAL', 'DEFERRED', 'WAITLISTED'];
      if (!validDecisions.includes(decision)) {
        res.status(400).json({ success: false, error: 'Invalid decision type' });
        return;
      }

      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const [created] = await db
          .insert(admissionDecisions)
          .values({
            id: `dec-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
            applicationId: req.params.applicationId,
            decision,
            reason,
            conditions,
            decidedById: req.staffUser!.id,
            decidedByName: req.staffUser!.fullName,
            decidedByRole: req.staffUser!.role,
            effectiveAt: effectiveAt ? new Date(effectiveAt) : null,
            offerLetterRef,
            offerExpiresAt: offerExpiresAt ? new Date(offerExpiresAt) : null,
          })
          .returning();

        // Update application status based on decision
        const statusMap: Record<string, string> = {
          APPROVED: 'APPROVED',
          REJECTED: 'REJECTED',
          CONDITIONAL: 'CONDITIONALLY_APPROVED',
          DEFERRED: 'DEFERRED',
          WAITLISTED: 'WAITLISTED',
        };

        await db
          .update(admissionsApplications)
          .set({
            status: statusMap[decision] ?? 'UNDER_REVIEW',
            reviewedByName: req.staffUser!.fullName,
            approvedByName: decision === 'APPROVED' ? req.staffUser!.fullName : null,
            updatedAt: new Date(),
          })
          .where(eq(admissionsApplications.id, req.params.applicationId));

        res.json({ success: true, data: created });
        return;
      }

      const recorded = recordMemoryDecision(
        memoryAdmissions,
        getDb().admissionApplications,
        req.params.applicationId,
        { decision: decision as AdmissionDecisionType, reason, conditions, effectiveAt, offerLetterRef, offerExpiresAt },
        { id: req.staffUser!.id, name: req.staffUser!.fullName, role: req.staffUser!.role },
      );
      saveDb(getDb());
      res.json({ success: true, data: recorded });
    } catch (err) {
      sendMemoryError(res, err, 'Failed to record admission decision');
    }
  }
);

// GET /api/admissions/applications/:applicationId/decisions - Get decisions for an application
router.get(
  '/applications/:applicationId/decisions',
  requireAuth,
  async (req, res) => {
    try {
      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const decisions = await db
          .select()
          .from(admissionDecisions)
          .where(eq(admissionDecisions.applicationId, req.params.applicationId))
          .orderBy(desc(admissionDecisions.createdAt));
        res.json({ success: true, data: decisions });
        return;
      }

      res.json({ success: true, data: listMemoryDecisions(memoryAdmissions, req.params.applicationId) });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to fetch admission decisions' });
    }
  }
);

router.get(
  '/onboarding-dashboard',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (_req, res) => {
    try {
      const data = await getOnboardingDashboardData();
      res.json({ success: true, data });
    } catch (err) {
      console.error('Onboarding dashboard error:', err);
      res.status(500).json({
        success: false,
        error: 'Unable to load the onboarding dashboard.',
      });
    }
  }
);

router.use('/onboarding', onboardingRoutes);
router.use('/', applicantInvitationsRoutes);

export default router;
