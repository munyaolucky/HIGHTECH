import crypto from 'node:crypto';
import { Router } from 'express';
import { eq, and, sql, desc } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  admissionsApplications,
  registrationNumberSequences,
  studentProfiles,
  studentStatusHistory,
  users,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { hashPasswordArgon2id } from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import type {
  AdmissionApplicationRecord,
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
    departmentName: body.departmentName ? String(body.departmentName) : undefined,
    campusName: String(body.campusName ?? body.targetCampus ?? 'Nairobi Main Campus').trim(),
    intakeName: String(body.intakeName ?? body.intake ?? 'September 2026 Intake').trim(),
    studyMode: String(body.studyMode ?? 'Full-time').trim(),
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

export default router;
