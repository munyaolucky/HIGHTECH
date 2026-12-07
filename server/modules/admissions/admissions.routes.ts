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
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { canAccessCampus } from '../../lib/accessScope.ts';
import { hashPasswordArgon2id } from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { commitBulkStudents, validateBulkStudents } from '../sis/sis.bulkImport.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { registrationIssuancesService } from '../registration/registration-issuances.service.ts';
import type {
  AdmissionApplicationRecord,
  AdmissionCategoryCode,
  AdmissionFeeVerification,
  AdmissionIntakeConfigRecord,
  AdmissionInterviewRecord,
  AdmissionPostOfferRequestRecord,
  AdmissionScreeningResult,
  AdmissionWorkflowStatus,
} from '../website/website.types.ts';

const router = Router();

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

const ADMISSION_CATEGORIES: Set<AdmissionCategoryCode> = new Set([
  'REGULAR_FULL_TIME',
  'MATURE_ENTRY',
  'TRANSFER_STUDENT',
  'CONTINUING_PART_TIME',
  'SHORT_COURSE',
  'INTERNATIONAL',
  'SCHOLARSHIP_SPONSORED',
  'GOVERNMENT_PLACEMENT',
]);

const KCSE_GRADE_RANK: Record<string, number> = {
  A: 12,
  'A-': 11,
  'B+': 10,
  B: 9,
  'B-': 8,
  'C+': 7,
  C: 6,
  'C-': 5,
  'D+': 4,
  D: 3,
  'D-': 2,
  E: 1,
};

function normalizeCategory(raw: unknown): AdmissionCategoryCode {
  const val = String(raw ?? 'REGULAR_FULL_TIME').trim().toUpperCase() as AdmissionCategoryCode;
  return ADMISSION_CATEGORIES.has(val) ? val : 'REGULAR_FULL_TIME';
}

function estimateTuitionKes(programmeName: string): number {
  const lower = programmeName.toLowerCase();
  if (lower.includes('cpa') || lower.includes('atd') || lower.includes('kasneb')) return 38000;
  if (lower.includes('certificate')) return 32000;
  if (lower.includes('short') || lower.includes('literacy') || lower.includes('graphics')) return 18500;
  return 45000;
}

export function evaluateAdmissionsScreening(
  app: Pick<AdmissionApplicationRecord, 'programmeName' | 'meanGrade' | 'category'>,
  actorName: string
): AdmissionScreeningResult {
  const prog = app.programmeName.toLowerCase();
  const grade = String(app.meanGrade || 'C').trim().toUpperCase();
  const rank = KCSE_GRADE_RANK[grade] ?? 0;

  let minGrade = 'C-';
  let ruleLabel = 'TVET CDACC / KNEC Diploma Entry Rule';
  if (prog.includes('cpa') || prog.includes('kasneb') || prog.includes('accounting')) {
    minGrade = 'C+';
    ruleLabel = 'KASNEB Professional Accountancy Entry Rule';
  } else if (prog.includes('short') || prog.includes('literacy') || app.category === 'SHORT_COURSE') {
    minGrade = 'E';
    ruleLabel = 'Open Short Course / NITA Entry Rule';
  } else if (prog.includes('certificate') || prog.includes('artisan')) {
    minGrade = 'D';
    ruleLabel = 'TVET Certificate Level 5 Entry Rule';
  }

  const requiredRank = KCSE_GRADE_RANK[minGrade] ?? 1;
  const eligibleDirect = rank >= requiredRank;
  const matureOrTransfer = app.category === 'MATURE_ENTRY' || app.category === 'TRANSFER_STUDENT';

  let recommendedStatus: AdmissionScreeningResult['recommendedStatus'] = 'NOT_ELIGIBLE';
  let ruleSummary = `${ruleLabel}: Requires minimum ${minGrade}; applicant holds ${grade}.`;

  if (eligibleDirect) {
    recommendedStatus = 'ELIGIBLE';
    ruleSummary = `${ruleLabel}: Qualified (${grade} meets minimum ${minGrade}).`;
  } else if (matureOrTransfer && rank >= 3) {
    recommendedStatus = 'CONDITIONAL';
    ruleSummary = `${ruleLabel}: Eligible for conditional pathway via ${app.category} review (${grade} vs ${minGrade}).`;
  }

  return {
    eligible: recommendedStatus === 'ELIGIBLE',
    recommendedStatus,
    minimumGradeRequired: minGrade,
    applicantMeanGrade: grade,
    ruleSummary,
    checkedAt: new Date().toISOString(),
    checkedByName: actorName,
  };
}

export function csvCell(value: unknown): string {
  let str = String(value ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

async function allocateStudentRegNumber(): Promise<string> {
  const year = 2026;
  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
    const seq = await db.transaction(async (tx) => {
      const updated = await tx
        .update(registrationNumberSequences)
        .set({
          lastSequence: sql`${registrationNumberSequences.lastSequence} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(registrationNumberSequences.category, 'STU'),
            eq(registrationNumberSequences.academicYear, year)
          )
        )
        .returning();
      if (updated[0]) return updated[0].lastSequence;
      const [inserted] = await tx
        .insert(registrationNumberSequences)
        .values({ category: 'STU', academicYear: year, lastSequence: 25 })
        .returning();
      return inserted.lastSequence;
    });
    return `HCA/STU/${year}/${String(seq).padStart(4, '0')}`;
  }

  const store = getDb();
  store.sequences.studentSeq += 1;
  saveDb(store);
  return `HCA/STU/${year}/${String(store.sequences.studentSeq).padStart(4, '0')}`;
}

async function createApplicationFromBody(
  body: Record<string, unknown>,
  initialStatus: AdmissionWorkflowStatus
): Promise<AdmissionApplicationRecord> {
  const store = getDb();
  const fullName = String(body.applicantName ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  const phone = String(body.phone ?? body.phoneNumber ?? '').trim();
  const programmeName = String(
    body.programmeName ?? body.targetProgramme ?? 'Diploma in Information Communication Technology (DICT)'
  ).trim();
  const nationalIdOrIndex = String(body.nationalIdOrIndex ?? 'KCSE-PENDING').trim();

  if (!fullName || !email) {
    throw new Error('Applicant full name and email are required.');
  }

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

  const parts = fullName.split(/\s+/);
  const firstName = parts[0] || fullName;
  const lastName = parts.slice(1).join(' ') || parts[0] || '';
  const now = new Date().toISOString();
  let nextSeq = 108 + store.admissionApplications.length;
  for (const existingApp of store.admissionApplications) {
    const m = /APP-\d{4}-(\d+)/i.exec(existingApp.applicationNumber);
    if (m) nextSeq = Math.max(nextSeq, Number(m[1]) + 1);
  }
  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
    const existingRows = await db
      .select({ applicationNumber: admissionsApplications.applicationNumber })
      .from(admissionsApplications);
    for (const row of existingRows) {
      const m = /APP-\d{4}-(\d+)/i.exec(row.applicationNumber);
      if (m) nextSeq = Math.max(nextSeq, Number(m[1]) + 1);
    }
  }
  const appNum = `APP-2026-${String(nextSeq).padStart(4, '0')}`;

  const category = normalizeCategory(body.category);
  const feeBody = (body.feeVerification && typeof body.feeVerification === 'object'
    ? body.feeVerification
    : {}) as Record<string, unknown>;
  const feeStatusRaw = String(feeBody.status ?? 'NOT_APPLICABLE').toUpperCase();
  const feeVerification: AdmissionFeeVerification = {
    status: ['NOT_APPLICABLE', 'PENDING', 'PAID', 'WAIVED'].includes(feeStatusRaw)
      ? (feeStatusRaw as AdmissionFeeVerification['status'])
      : 'NOT_APPLICABLE',
    blocking: false,
    reference: feeBody.reference ? String(feeBody.reference).trim() : null,
    amountKes: typeof feeBody.amountKes === 'number' ? feeBody.amountKes : undefined,
    receiptNumber: feeBody.receiptNumber ? String(feeBody.receiptNumber).trim() : null,
    note: feeBody.note ? String(feeBody.note).trim() : null,
  };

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
    departmentName: body.departmentName ? String(body.departmentName) : undefined,
    campusName: String(body.campusName ?? body.targetCampus ?? 'Nairobi Main Campus').trim(),
    intakeName: String(body.intakeName ?? body.intake ?? 'September 2026 Intake').trim(),
    studyMode: String(body.studyMode ?? 'Full-time').trim(),
    meanGrade: String(body.meanGrade ?? 'C+').trim(),
    category,
    draftToken: initialStatus === 'DRAFT' ? crypto.randomBytes(12).toString('hex') : null,
    dateOfBirth: body.dateOfBirth ? String(body.dateOfBirth).trim() : null,
    gender: body.gender ? String(body.gender).trim() : null,
    nationality: body.nationality ? String(body.nationality).trim() : 'Kenyan',
    county: body.county ? String(body.county).trim() : null,
    guardianName: body.guardianName ? String(body.guardianName).trim() : null,
    guardianPhone: body.guardianPhone ? String(body.guardianPhone).trim() : null,
    guardianRelationship: body.guardianRelationship ? String(body.guardianRelationship).trim() : null,
    previousSchool: body.previousSchool ? String(body.previousSchool).trim() : null,
    kcseYear: body.kcseYear ? String(body.kcseYear).trim() : null,
    sponsorshipType: body.sponsorshipType ? String(body.sponsorshipType).trim() : 'Self-Sponsored',
    conditionalTerms: body.conditionalTerms ? String(body.conditionalTerms).trim() : null,
    tuitionSummaryKes: estimateTuitionKes(programmeName),
    feeVerification,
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
        note: initialStatus === 'DRAFT' ? 'Application draft saved.' : 'Application submitted.',
        timestamp: now,
      },
    ],
    submittedAt: now,
    updatedAt: now,
  };

  store.admissionApplications.unshift(record);
  saveDb(store);

  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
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
      submittedAt: new Date(record.submittedAt),
      updatedAt: new Date(record.updatedAt),
    });
  }

  return record;
}

// Public online application endpoint from website /apply
router.post('/apply', async (req, res) => {
  try {
    const store = getDb();
    const draftToken = typeof req.body?.draftToken === 'string' ? req.body.draftToken.trim() : '';
    const appNum = typeof req.body?.applicationNumber === 'string' ? req.body.applicationNumber.trim() : '';

    if (draftToken && appNum) {
      const existingDraft = store.admissionApplications.find(
        (a) =>
          a.status === 'DRAFT' &&
          a.applicationNumber.toLowerCase() === appNum.toLowerCase() &&
          a.draftToken === draftToken
      );
      if (existingDraft) {
        const now = new Date().toISOString();
        existingDraft.applicantName = String(req.body.applicantName ?? existingDraft.applicantName).trim();
        existingDraft.email = String(req.body.email ?? existingDraft.email).trim().toLowerCase();
        existingDraft.phone = String(req.body.phone ?? existingDraft.phone).trim();
        existingDraft.nationalIdOrIndex = String(
          req.body.nationalIdOrIndex ?? existingDraft.nationalIdOrIndex
        ).trim();
        existingDraft.programmeName = String(
          req.body.programmeName ?? existingDraft.programmeName
        ).trim();
        existingDraft.campusName = String(req.body.campusName ?? existingDraft.campusName).trim();
        existingDraft.intakeName = String(req.body.intakeName ?? existingDraft.intakeName).trim();
        existingDraft.studyMode = String(req.body.studyMode ?? existingDraft.studyMode).trim();
        existingDraft.meanGrade = String(req.body.meanGrade ?? existingDraft.meanGrade).trim();
        existingDraft.category = normalizeCategory(req.body.category ?? existingDraft.category);
        existingDraft.guardianName = req.body.guardianName ? String(req.body.guardianName).trim() : existingDraft.guardianName;
        existingDraft.guardianPhone = req.body.guardianPhone ? String(req.body.guardianPhone).trim() : existingDraft.guardianPhone;
        existingDraft.previousSchool = req.body.previousSchool ? String(req.body.previousSchool).trim() : existingDraft.previousSchool;
        existingDraft.kcseYear = req.body.kcseYear ? String(req.body.kcseYear).trim() : existingDraft.kcseYear;
        existingDraft.status = 'SUBMITTED';
        existingDraft.draftToken = null;
        existingDraft.submittedAt = now;
        existingDraft.updatedAt = now;
        existingDraft.reviewHistory = existingDraft.reviewHistory ?? [];
        existingDraft.reviewHistory.unshift({
          id: `hist-${crypto.randomBytes(4).toString('hex')}`,
          fromStatus: 'DRAFT',
          toStatus: 'SUBMITTED',
          actorId: 'applicant',
          actorName: existingDraft.applicantName,
          note: 'Saved draft completed and submitted.',
          timestamp: now,
        });
        saveDb(store);
        res.status(201).json({ success: true, data: existingDraft });
        return;
      }
    }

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

// Public Save Draft / Resume Draft
router.post('/draft', async (req, res) => {
  try {
    const store = getDb();
    const existingRef = typeof req.body?.applicationNumber === 'string' ? req.body.applicationNumber.trim() : '';
    const existingToken = typeof req.body?.draftToken === 'string' ? req.body.draftToken.trim() : '';

    if (existingRef && existingToken) {
      const draft = store.admissionApplications.find(
        (a) =>
          a.status === 'DRAFT' &&
          a.applicationNumber.toLowerCase() === existingRef.toLowerCase() &&
          a.draftToken === existingToken
      );
      if (!draft) {
        res.status(404).json({ success: false, error: 'Matching draft not found.' });
        return;
      }
      const now = new Date().toISOString();
      if (req.body.applicantName) draft.applicantName = String(req.body.applicantName).trim();
      if (req.body.email) draft.email = String(req.body.email).trim().toLowerCase();
      if (req.body.phone !== undefined) draft.phone = String(req.body.phone).trim();
      if (req.body.nationalIdOrIndex) draft.nationalIdOrIndex = String(req.body.nationalIdOrIndex).trim();
      if (req.body.programmeName) draft.programmeName = String(req.body.programmeName).trim();
      if (req.body.campusName) draft.campusName = String(req.body.campusName).trim();
      if (req.body.intakeName) draft.intakeName = String(req.body.intakeName).trim();
      if (req.body.studyMode) draft.studyMode = String(req.body.studyMode).trim();
      if (req.body.meanGrade) draft.meanGrade = String(req.body.meanGrade).trim();
      if (req.body.category) draft.category = normalizeCategory(req.body.category);
      if (req.body.guardianName !== undefined) draft.guardianName = String(req.body.guardianName || '').trim() || null;
      if (req.body.guardianPhone !== undefined) draft.guardianPhone = String(req.body.guardianPhone || '').trim() || null;
      if (req.body.previousSchool !== undefined) draft.previousSchool = String(req.body.previousSchool || '').trim() || null;
      draft.updatedAt = now;
      saveDb(store);
      res.json({ success: true, data: draft });
      return;
    }

    const created = await createApplicationFromBody(req.body ?? {}, 'DRAFT');
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    const status = (err as { statusCode?: number })?.statusCode ?? 400;
    res.status(status).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to save draft application.',
    });
  }
});

router.get('/draft', (req, res) => {
  const ref = String(req.query.ref ?? '').trim().toLowerCase();
  const token = String(req.query.token ?? '').trim();
  const email = String(req.query.email ?? '').trim().toLowerCase();
  if (!ref || (!token && !email)) {
    res.status(400).json({ success: false, error: 'Application reference and draft token or email are required.' });
    return;
  }
  const store = getDb();
  const draft = store.admissionApplications.find(
    (a) =>
      a.status === 'DRAFT' &&
      a.applicationNumber.toLowerCase() === ref &&
      ((token && a.draftToken === token) || (email && a.email.toLowerCase() === email))
  );
  if (!draft) {
    res.status(404).json({ success: false, error: 'Saved draft application not found.' });
    return;
  }
  res.json({ success: true, data: draft });
});

// Public Application Tracker (safe non-sensitive summary)
router.get('/public/track', (req, res) => {
  const ref = String(req.query.ref ?? '').trim().toLowerCase();
  const identifier = String(req.query.identifier ?? '').trim().toLowerCase();
  if (!ref || !identifier) {
    res.status(400).json({
      success: false,
      error: 'Provide both application reference and applicant email or National ID/Index.',
    });
    return;
  }
  const store = getDb();
  const app = store.admissionApplications.find(
    (a) =>
      a.applicationNumber.toLowerCase() === ref &&
      (a.email.toLowerCase() === identifier || a.nationalIdOrIndex.toLowerCase() === identifier)
  );
  if (!app) {
    res.status(404).json({
      success: false,
      error: 'No matching admission application was found for those credentials.',
    });
    return;
  }
  res.json({
    success: true,
    data: {
      applicationNumber: app.applicationNumber,
      applicantName: app.applicantName,
      programmeName: app.programmeName,
      campusName: app.campusName,
      intakeName: app.intakeName,
      category: app.category ?? 'REGULAR_FULL_TIME',
      status: app.status,
      missingDocumentsNote: app.missingDocumentsNote ?? null,
      conditionalTerms: app.conditionalTerms ?? null,
      offerLetterRef: app.offerLetterRef ?? null,
      offerIssuedAt: app.offerIssuedAt ?? null,
      offerExpiresAt: app.offerExpiresAt ?? null,
      generatedStudentRegNo: app.generatedStudentRegNo ?? null,
      submittedAt: app.submittedAt,
      updatedAt: app.updatedAt,
      timeline: (app.reviewHistory ?? []).map((h) => ({
        status: h.toStatus,
        note: h.note ?? null,
        timestamp: h.timestamp,
      })),
    },
  });
});

// Public Offer Letter QR Verification Endpoint
router.get('/public/verify-offer/:ref', (req, res) => {
  const ref = decodeURIComponent(String(req.params.ref ?? '')).trim().toLowerCase();
  if (!ref) {
    res.status(400).json({ success: false, error: 'Offer reference is required.' });
    return;
  }
  const store = getDb();
  const app = store.admissionApplications.find(
    (a) => (a.offerLetterRef ?? '').toLowerCase() === ref || a.applicationNumber.toLowerCase() === ref
  );
  if (!app || !app.offerLetterRef) {
    res.status(404).json({
      success: false,
      error: 'Offer reference not found or not yet issued.',
    });
    return;
  }
  const expired = Boolean(app.offerExpiresAt && Date.now() > new Date(app.offerExpiresAt).getTime());
  res.json({
    success: true,
    data: {
      valid: !expired && ['OFFER_SENT', 'OFFER_ACCEPTED', 'REGISTERED', 'APPROVED'].includes(app.status),
      expired,
      offerLetterRef: app.offerLetterRef,
      applicationNumber: app.applicationNumber,
      applicantName: app.applicantName,
      programmeName: app.programmeName,
      campusName: app.campusName,
      intakeName: app.intakeName,
      status: app.status,
      offerIssuedAt: app.offerIssuedAt ?? null,
      offerExpiresAt: app.offerExpiresAt ?? null,
      conditionalTerms: app.conditionalTerms ?? null,
    },
  });
});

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

    const categoryFilter = typeof req.query.category === 'string' ? req.query.category.toUpperCase() : 'ALL';
    const intakeFilter = typeof req.query.intake === 'string' ? req.query.intake.trim() : 'ALL';

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      const rows = await db.select().from(admissionsApplications).orderBy(desc(admissionsApplications.submittedAt));
      const storeById = new Map(getDb().admissionApplications.map((a) => [a.id, a]));
      all = rows.map((r) => {
        const extra = storeById.get(r.id);
        return {
          ...extra,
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
        };
      });
    } else {
      const store = getDb();
      all = store.admissionApplications;
    }

    const filtered = all.filter((app) => {
      if (status !== 'ALL' && app.status !== status) return false;
      if (campus !== 'ALL' && app.campusName !== campus) return false;
      if (categoryFilter !== 'ALL' && (app.category ?? 'REGULAR_FULL_TIME') !== categoryFilter) return false;
      if (intakeFilter !== 'ALL' && app.intakeName !== intakeFilter) return false;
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

// Intakes & Waitlist Management
router.get('/intakes', (_req, res) => {
  const store = getDb();
  res.json({ success: true, data: store.admissionIntakes });
});

router.post(
  '/intakes',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const name = String(req.body?.name ?? '').trim();
    if (!code || !name) {
      res.status(400).json({ success: false, error: 'Intake code and name are required.' });
      return;
    }
    const now = new Date().toISOString();
    const created: AdmissionIntakeConfigRecord = {
      id: `intake-${Date.now()}`,
      code,
      name,
      academicYear: Number(req.body?.academicYear ?? 2026) || 2026,
      opensAt: String(req.body?.opensAt ?? now.slice(0, 10)),
      closesAt: String(req.body?.closesAt ?? '2026-08-31'),
      reportingDate: String(req.body?.reportingDate ?? '2026-09-07'),
      capacity: Math.max(1, Number(req.body?.capacity ?? 300) || 300),
      enrolledCount: Number(req.body?.enrolledCount ?? 0) || 0,
      waitlistCount: Number(req.body?.waitlistCount ?? 0) || 0,
      status: ['OPEN', 'WAITLIST_ONLY', 'CLOSED'].includes(String(req.body?.status))
        ? req.body.status
        : 'OPEN',
      campuses: Array.isArray(req.body?.campuses)
        ? req.body.campuses.map(String)
        : ['Nairobi Main Campus'],
      updatedAt: now,
    };
    store.admissionIntakes.push(created);
    saveDb(store);
    res.status(201).json({ success: true, data: created });
  }
);

router.patch(
  '/intakes/:intakeId',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const intake = store.admissionIntakes.find((i) => i.id === String(req.params.intakeId));
    if (!intake) {
      res.status(404).json({ success: false, error: 'Intake record not found.' });
      return;
    }
    if (req.body?.status && ['OPEN', 'WAITLIST_ONLY', 'CLOSED'].includes(String(req.body.status))) {
      intake.status = req.body.status;
    }
    if (typeof req.body?.capacity === 'number' && req.body.capacity > 0) {
      intake.capacity = req.body.capacity;
    }
    if (typeof req.body?.enrolledCount === 'number' && req.body.enrolledCount >= 0) {
      intake.enrolledCount = req.body.enrolledCount;
    }
    if (typeof req.body?.waitlistCount === 'number' && req.body.waitlistCount >= 0) {
      intake.waitlistCount = req.body.waitlistCount;
    }
    if (req.body?.reportingDate) intake.reportingDate = String(req.body.reportingDate);
    intake.updatedAt = new Date().toISOString();
    saveDb(store);
    res.json({ success: true, data: intake });
  }
);

// Applicant Interviews & Practical Screenings
router.get(
  '/interviews',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  (_req, res) => {
    const store = getDb();
    res.json({ success: true, data: store.admissionInterviews });
  }
);

router.post(
  '/interviews',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const applicationId = String(req.body?.applicationId ?? '').trim();
    const app = store.admissionApplications.find((a) => a.id === applicationId);
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }
    const scheduledAt = String(req.body?.scheduledAt ?? '').trim();
    const venueOrLink = String(req.body?.venueOrLink ?? '').trim();
    if (!scheduledAt || !venueOrLink) {
      res.status(400).json({ success: false, error: 'Interview scheduledAt and venueOrLink are required.' });
      return;
    }
    const now = new Date().toISOString();
    const created: AdmissionInterviewRecord = {
      id: `int-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      applicationId: app.id,
      applicationNumber: app.applicationNumber,
      applicantName: app.applicantName,
      programmeName: app.programmeName,
      campusName: app.campusName,
      scheduledAt,
      mode: ['IN_PERSON', 'ONLINE', 'PRACTICAL_SCREENING'].includes(String(req.body?.mode))
        ? req.body.mode
        : 'IN_PERSON',
      venueOrLink,
      panelLead: String(req.body?.panelLead ?? req.staffUser!.fullName).trim(),
      status: 'SCHEDULED',
      score: null,
      maxScore: Math.max(10, Number(req.body?.maxScore ?? 100) || 100),
      recommendation: null,
      notes: req.body?.notes ? String(req.body.notes).trim() : null,
      createdAt: now,
      updatedAt: now,
    };
    store.admissionInterviews.unshift(created);
    appendStaffAuditLog(store, {
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.fullName,
      actorRole: req.staffUser!.role,
      action: 'ADMISSION_INTERVIEW_SCHEDULED',
      description: `Scheduled ${created.mode} interview for ${app.applicationNumber} (${app.applicantName}).`,
      campusId: req.staffUser!.campusId,
    });
    saveDb(store);
    res.status(201).json({ success: true, data: created });
  }
);

router.patch(
  '/interviews/:interviewId',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const interview = store.admissionInterviews.find((i) => i.id === String(req.params.interviewId));
    if (!interview) {
      res.status(404).json({ success: false, error: 'Interview record not found.' });
      return;
    }
    if (req.body?.status && ['SCHEDULED', 'COMPLETED', 'NO_SHOW', 'CANCELLED'].includes(String(req.body.status))) {
      interview.status = req.body.status;
    }
    if (typeof req.body?.score === 'number') {
      interview.score = req.body.score;
    }
    if (
      req.body?.recommendation &&
      ['RECOMMEND_ADMISSION', 'CONDITIONAL', 'NOT_RECOMMENDED'].includes(String(req.body.recommendation))
    ) {
      interview.recommendation = req.body.recommendation;
    }
    if (req.body?.notes !== undefined) {
      interview.notes = req.body.notes ? String(req.body.notes).trim() : null;
    }
    interview.updatedAt = new Date().toISOString();
    saveDb(store);
    res.json({ success: true, data: interview });
  }
);

// Post-Offer Deferrals, Course Changes & Appeals
router.get(
  '/requests',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  (_req, res) => {
    const store = getDb();
    res.json({ success: true, data: store.admissionRequests });
  }
);

router.post(
  '/requests',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const applicationId = String(req.body?.applicationId ?? '').trim();
    const app = store.admissionApplications.find((a) => a.id === applicationId);
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }
    const requestType = String(req.body?.requestType ?? '').toUpperCase();
    if (!['DEFERRAL', 'COURSE_CHANGE', 'APPEAL'].includes(requestType)) {
      res.status(400).json({ success: false, error: 'requestType must be DEFERRAL, COURSE_CHANGE, or APPEAL.' });
      return;
    }
    const reason = String(req.body?.reason ?? '').trim();
    if (!reason) {
      res.status(400).json({ success: false, error: 'Request reason is required.' });
      return;
    }
    const now = new Date().toISOString();
    const created: AdmissionPostOfferRequestRecord = {
      id: `req-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      applicationId: app.id,
      applicationNumber: app.applicationNumber,
      applicantName: app.applicantName,
      requestType: requestType as AdmissionPostOfferRequestRecord['requestType'],
      currentProgramme: app.programmeName,
      requestedProgramme: req.body?.requestedProgramme ? String(req.body.requestedProgramme).trim() : null,
      currentIntake: app.intakeName,
      requestedIntake: req.body?.requestedIntake ? String(req.body.requestedIntake).trim() : null,
      reason,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };
    store.admissionRequests.unshift(created);
    saveDb(store);
    res.status(201).json({ success: true, data: created });
  }
);

router.patch(
  '/requests/:requestId',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const item = store.admissionRequests.find((r) => r.id === String(req.params.requestId));
    if (!item) {
      res.status(404).json({ success: false, error: 'Admission request not found.' });
      return;
    }
    const decision = String(req.body?.status ?? '').toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      res.status(400).json({ success: false, error: 'Decision status must be APPROVED or REJECTED.' });
      return;
    }
    const now = new Date().toISOString();
    item.status = decision as 'APPROVED' | 'REJECTED';
    item.decidedByName = req.staffUser!.fullName;
    item.decisionNote = req.body?.decisionNote ? String(req.body.decisionNote).trim() : null;
    item.updatedAt = now;

    if (decision === 'APPROVED') {
      const app = store.admissionApplications.find((a) => a.id === item.applicationId);
      if (app) {
        if (item.requestType === 'COURSE_CHANGE' && item.requestedProgramme) {
          app.programmeName = item.requestedProgramme;
          app.tuitionSummaryKes = estimateTuitionKes(item.requestedProgramme);
        }
        if (item.requestType === 'DEFERRAL' && item.requestedIntake) {
          app.intakeName = item.requestedIntake;
        }
        app.updatedAt = now;
        app.reviewHistory = app.reviewHistory ?? [];
        app.reviewHistory.unshift({
          id: `hist-${crypto.randomBytes(4).toString('hex')}`,
          fromStatus: app.status,
          toStatus: app.status,
          actorId: req.staffUser!.id,
          actorName: req.staffUser!.fullName,
          note: `${item.requestType} approved: ${item.decisionNote || item.reason}`,
          timestamp: now,
        });
      }
    }
    appendStaffAuditLog(store, {
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.fullName,
      actorRole: req.staffUser!.role,
      action: `ADMISSION_REQUEST_${decision}`,
      description: `${item.requestType} request for ${item.applicationNumber} marked ${decision}.`,
      campusId: req.staffUser!.campusId,
    });
    saveDb(store);
    res.json({ success: true, data: item });
  }
);

// Admissions Analytics & Cohort Reports
router.get(
  '/reports/analytics',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  (_req, res) => {
    const store = getDb();
    const apps = store.admissionApplications;
    const byStatus: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const byCampus: Record<string, number> = {};
    const byProgramme: Record<string, number> = {};

    for (const app of apps) {
      byStatus[app.status] = (byStatus[app.status] ?? 0) + 1;
      const cat = app.category ?? 'REGULAR_FULL_TIME';
      byCategory[cat] = (byCategory[cat] ?? 0) + 1;
      byCampus[app.campusName] = (byCampus[app.campusName] ?? 0) + 1;
      byProgramme[app.programmeName] = (byProgramme[app.programmeName] ?? 0) + 1;
    }

    const total = apps.length;
    const converted = apps.filter((a) => a.status === 'REGISTERED').length;
    const offersSent = apps.filter((a) => ['OFFER_SENT', 'OFFER_ACCEPTED', 'REGISTERED'].includes(a.status)).length;

    res.json({
      success: true,
      data: {
        total,
        converted,
        offersSent,
        conversionRatePct: total > 0 ? Math.round((converted / total) * 1000) / 10 : 0,
        byStatus,
        byCategory,
        byCampus,
        byProgramme,
        intakes: store.admissionIntakes,
        pendingInterviews: store.admissionInterviews.filter((i) => i.status === 'SCHEDULED').length,
        pendingRequests: store.admissionRequests.filter((r) => r.status === 'PENDING').length,
      },
    });
  }
);

router.get(
  '/reports/export.csv',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  (_req, res) => {
    const store = getDb();
    const headers = [
      'Application Number',
      'Applicant Name',
      'Category',
      'Email',
      'Phone',
      'National ID / Index',
      'Programme',
      'Campus',
      'Intake',
      'Mean Grade',
      'Status',
      'Offer Reference',
      'Student Reg No',
      'Submitted At',
    ];
    const lines = [
      headers.map(csvCell).join(','),
      ...store.admissionApplications.map((a) =>
        [
          a.applicationNumber,
          a.applicantName,
          a.category ?? 'REGULAR_FULL_TIME',
          a.email,
          a.phone,
          a.nationalIdOrIndex,
          a.programmeName,
          a.campusName,
          a.intakeName,
          a.meanGrade,
          a.status,
          a.offerLetterRef ?? '',
          a.generatedStudentRegNo ?? '',
          a.submittedAt,
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="hitech-admissions-report.csv"');
    res.send(lines.join('\r\n'));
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

// Automated Rule-Based Academic Screening
router.post(
  '/:id/screening',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }
    const result = evaluateAdmissionsScreening(app, req.staffUser!.fullName);
    app.screeningResult = result;
    app.updatedAt = new Date().toISOString();
    saveDb(store);
    res.json({ success: true, data: { application: app, screening: result } });
  }
);

// Non-Blocking Application Fee Verification (NEVER blocks admissions workflow)
router.post(
  '/:id/fee-verification',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }
    const statusRaw = String(req.body?.status ?? 'PENDING').toUpperCase();
    if (!['NOT_APPLICABLE', 'PENDING', 'PAID', 'WAIVED'].includes(statusRaw)) {
      res.status(400).json({ success: false, error: 'Invalid fee verification status.' });
      return;
    }
    const now = new Date().toISOString();
    app.feeVerification = {
      status: statusRaw as AdmissionFeeVerification['status'],
      blocking: false,
      reference: req.body?.reference ? String(req.body.reference).trim() : null,
      amountKes: typeof req.body?.amountKes === 'number' ? req.body.amountKes : undefined,
      receiptNumber: req.body?.receiptNumber ? String(req.body.receiptNumber).trim() : null,
      verifiedAt: now,
      verifiedByName: req.staffUser!.fullName,
      note: req.body?.note ? String(req.body.note).trim() : null,
    };
    app.updatedAt = now;
    appendStaffAuditLog(store, {
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.fullName,
      actorRole: req.staffUser!.role,
      action: 'ADMISSION_FEE_VERIFICATION_RECORDED',
      description: `Recorded non-blocking fee status (${statusRaw}) for ${app.applicationNumber}.`,
      campusId: req.staffUser!.campusId,
    });
    saveDb(store);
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

    if (req.body?.conditionalTerms !== undefined) {
      app.conditionalTerms = req.body.conditionalTerms
        ? String(req.body.conditionalTerms).trim()
        : null;
    }

    if (nextStatus === 'OFFER_SENT') {
      if (!app.offerLetterRef) {
        app.offerLetterRef = `HCA/OFR/2026/${String(store.admissionApplications.length + 20).padStart(4, '0')}`;
      }
      app.offerIssuedAt = now;
      app.offerExpiresAt = new Date(Date.now() + 21 * 86_400_000).toISOString();
      app.approvedByName = app.approvedByName ?? req.staffUser!.fullName;
      app.tuitionSummaryKes = app.tuitionSummaryKes ?? estimateTuitionKes(app.programmeName);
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

      const registrationNumber = await allocateStudentRegNumber();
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
      }

      const studentRecordId = linkedStudentId ?? `stu-${crypto.randomBytes(4).toString('hex')}`;
      if (!store.studentAccounts.some((student) => student.admissionNumber === registrationNumber)) {
        store.studentAccounts.push({
          id: studentRecordId,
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
      registrationIssuancesService.recordCommittedStudents(req.staffUser!, [{
        id: studentRecordId,
        registrationNumber,
        fullName: app.applicantName,
        email: app.email,
        programmeName: app.programmeName,
        campusName: app.campusName,
        intakeName: app.intakeName,
        issuedAt: app.updatedAt,
      }]);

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

      res.json({ success: true, data: fallbackReqs });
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

      res.status(501).json({ success: false, error: 'In-memory creation not supported' });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to create admission requirement' });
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

      res.status(501).json({ success: false, error: 'In-memory upload not supported' });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to upload admission document' });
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

      res.status(501).json({ success: false, error: 'In-memory verification not supported' });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to verify document' });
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

      res.status(501).json({ success: false, error: 'In-memory decision not supported' });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to record admission decision' });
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

      res.json({ success: true, data: [] });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to fetch admission decisions' });
    }
  }
);

export default router;
