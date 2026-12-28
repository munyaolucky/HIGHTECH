import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  admissionDocuments,
  admissionsApplications,
  studentProfiles,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  readPrivateDocumentFile,
  savePrivateDocumentFile,
  signDownloadToken,
  validateAndScanUpload,
  verifyDownloadToken,
} from '../documents/documents.storage.ts';
import {
  notifyAdmissionDocumentReview,
  type AdmissionNotificationResult,
} from './admission-notifications.service.ts';

const router = Router();

export const ONBOARDING_DOCUMENT_CATALOG = [
  {
    type: 'NATIONAL_ID',
    label: 'National ID / Passport',
    required: true,
    description: 'Clear front & back scan of National ID card or Passport bio page.',
  },
  {
    type: 'PASSPORT_PHOTO',
    label: 'Passport Photograph',
    required: true,
    description: 'Recent clear passport-size colour photograph on plain background.',
  },
  {
    type: 'ACADEMIC_CERTIFICATE',
    label: 'KCSE / Academic Certificate',
    required: true,
    description: 'KCSE result slip, certificate, or equivalent entry qualification.',
  },
  {
    type: 'ACADEMIC_TRANSCRIPT',
    label: 'Academic Transcript',
    required: false,
    description: 'Previous college/university transcripts (if transferring or upgrading).',
  },
  {
    type: 'BIRTH_CERTIFICATE',
    label: 'Birth Certificate',
    required: false,
    description: 'Official birth certificate copy (where required by programme).',
  },
  {
    type: 'GUARDIAN_ID',
    label: 'Parent / Guardian ID',
    required: false,
    description: 'Identification copy of primary parent, guardian, or sponsor.',
  },
  {
    type: 'MEDICAL_FORM',
    label: 'Medical Form',
    required: false,
    description: 'Completed institutional medical declaration form (if required).',
  },
] as const;

const DOCUMENT_LABEL_MAP = new Map<string, string>(
  ONBOARDING_DOCUMENT_CATALOG.map((item) => [item.type, item.label])
);

const ALLOWED_DOCUMENT_TYPES = new Set<string>(ONBOARDING_DOCUMENT_CATALOG.map((d) => d.type));
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_UPLOAD_MB = 10;
const DMS_MARKER_PREFIX = 'dms://';

export type OnboardingDocStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'CHANGES_REQUESTED'
  | 'REJECTED';

export type OnboardingScanStatus = 'VERIFIED_CLEAN' | 'QUARANTINED';

export interface StoredOnboardingVersion {
  versionNumber: number;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  storageMarker: string;
  checksumSha256: string | null;
  scanStatus: OnboardingScanStatus;
  uploadedById: string;
  uploadedByName: string;
  changeNote: string;
  createdAt: string;
}

export interface OnboardingReviewEntry {
  id: string;
  status: string;
  action: string;
  comment: string | null;
  reviewerId: string;
  reviewerName: string;
  reviewerRole: string;
  decidedAt: string;
}

export interface OnboardingCommentEntry {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
}

export interface OnboardingAuditEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface OnboardingDocMetadata {
  version: number;
  scanStatus: OnboardingScanStatus;
  checksumSha256: string | null;
  versions: StoredOnboardingVersion[];
  reviewHistory: OnboardingReviewEntry[];
  comments: OnboardingCommentEntry[];
  auditLogs: OnboardingAuditEntry[];
}

export interface MemoryOnboardingDoc {
  id: string;
  applicationId: string;
  studentId?: string | null;
  studentRegNo?: string | null;
  studentName: string;
  documentType: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  storageMarker: string;
  status: OnboardingDocStatus;
  rejectionReason: string | null;
  verifiedById: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  uploadedById: string;
  uploadedByName: string;
  version: number;
  scanStatus?: OnboardingScanStatus;
  checksumSha256?: string | null;
  uploadedAt: string;
  updatedAt: string;
}

function getExtendedStore() {
  const store = getDb() as ReturnType<typeof getDb> & {
    admissionOnboardingDocs?: MemoryOnboardingDoc[];
    admissionOnboardingMeta?: Record<string, OnboardingDocMetadata>;
  };
  if (!Array.isArray(store.admissionOnboardingDocs)) {
    store.admissionOnboardingDocs = [];
  }
  if (!store.admissionOnboardingMeta || typeof store.admissionOnboardingMeta !== 'object') {
    store.admissionOnboardingMeta = {};
  }
  return store as ReturnType<typeof getDb> & {
    admissionOnboardingDocs: MemoryOnboardingDoc[];
    admissionOnboardingMeta: Record<string, OnboardingDocMetadata>;
  };
}

function getMemoryDocs(): MemoryOnboardingDoc[] {
  return getExtendedStore().admissionOnboardingDocs;
}

function getDocMetaMap(): Record<string, OnboardingDocMetadata> {
  return getExtendedStore().admissionOnboardingMeta;
}

export function getOrCreateDocMeta(
  docId: string,
  fallback?: {
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    storageMarker?: string;
    uploadedById?: string;
    uploadedByName?: string;
    uploadedAt?: Date | string;
    version?: number;
    scanStatus?: OnboardingScanStatus;
    checksumSha256?: string | null;
  }
): OnboardingDocMetadata {
  const map = getDocMetaMap();
  if (!map[docId]) {
    const uploadedAtIso =
      fallback?.uploadedAt instanceof Date
        ? fallback.uploadedAt.toISOString()
        : fallback?.uploadedAt ?? new Date().toISOString();
    const initialVersion = fallback?.version ?? 1;
    map[docId] = {
      version: initialVersion,
      scanStatus: fallback?.scanStatus ?? 'VERIFIED_CLEAN',
      checksumSha256: fallback?.checksumSha256 ?? null,
      versions: fallback
        ? [
            {
              versionNumber: initialVersion,
              fileName: fallback.fileName,
              mimeType: fallback.mimeType,
              fileSizeBytes: fallback.fileSizeBytes,
              storageMarker: fallback.storageMarker ?? '',
              checksumSha256: fallback.checksumSha256 ?? null,
              scanStatus: fallback.scanStatus ?? 'VERIFIED_CLEAN',
              uploadedById: fallback.uploadedById ?? '',
              uploadedByName: fallback.uploadedByName ?? 'Student',
              changeNote: 'Initial submission',
              createdAt: uploadedAtIso,
            },
          ]
        : [],
      reviewHistory: [],
      comments: [],
      auditLogs: [],
    };
  }
  return map[docId];
}

function appendMetaAudit(
  meta: OnboardingDocMetadata,
  actorName: string,
  actorRole: string,
  action: string,
  detail: string
): void {
  meta.auditLogs.unshift({
    id: `oaud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    actorName,
    actorRole,
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
}

function recordNewVersionInMeta(
  meta: OnboardingDocMetadata,
  doc: {
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    storageMarker: string;
    uploadedById: string;
    uploadedByName: string;
    uploadedAt: string;
  },
  incoming: {
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    storageMarker: string;
    checksumSha256: string | null;
    scanStatus: OnboardingScanStatus;
    uploadedById: string;
    uploadedByName: string;
    changeNote: string;
    createdAt: string;
  }
): number {
  // Backfill previous version if metadata was created after initial upload
  if (meta.versions.length === 0 && doc.fileName) {
    meta.versions.push({
      versionNumber: Math.max(1, meta.version),
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      fileSizeBytes: doc.fileSizeBytes,
      storageMarker: doc.storageMarker,
      checksumSha256: meta.checksumSha256,
      scanStatus: meta.scanStatus,
      uploadedById: doc.uploadedById,
      uploadedByName: doc.uploadedByName,
      changeNote: 'Initial submission',
      createdAt: doc.uploadedAt,
    });
  }
  const nextVersion = Math.max(meta.version, meta.versions.length) + 1;
  meta.version = nextVersion;
  meta.scanStatus = incoming.scanStatus;
  meta.checksumSha256 = incoming.checksumSha256;
  meta.versions.unshift({
    versionNumber: nextVersion,
    fileName: incoming.fileName,
    mimeType: incoming.mimeType,
    fileSizeBytes: incoming.fileSizeBytes,
    storageMarker: incoming.storageMarker,
    checksumSha256: incoming.checksumSha256,
    scanStatus: incoming.scanStatus,
    uploadedById: incoming.uploadedById,
    uploadedByName: incoming.uploadedByName,
    changeNote: incoming.changeNote,
    createdAt: incoming.createdAt,
  });
  return nextVersion;
}

export function assertDocumentCanBeReplaced(
  status: string,
  mode: 'upload' | 'correction'
): { ok: true } | { ok: false; statusCode: number; error: string } {
  const normalized = String(status || '').toUpperCase();
  if (normalized === 'VERIFIED') {
    return {
      ok: false,
      statusCode: 409,
      error: 'This document has already been verified and cannot be overwritten.',
    };
  }
  if (normalized === 'REJECTED') {
    return {
      ok: false,
      statusCode: 409,
      error:
        'This document has received a final rejection and cannot be replaced here. Please contact the Admissions Office to reopen it.',
    };
  }
  if (mode === 'correction' && normalized !== 'CHANGES_REQUESTED') {
    return {
      ok: false,
      statusCode: 409,
      error: 'Only documents marked as correction required can be resubmitted through this workflow.',
    };
  }
  return { ok: true };
}

export function assertDocumentCanBeReviewed(
  scanStatus: string | undefined | null
): { ok: true } | { ok: false; statusCode: number; error: string } {
  const normalized = String(scanStatus ?? 'VERIFIED_CLEAN').toUpperCase();
  if (normalized !== 'VERIFIED_CLEAN') {
    return {
      ok: false,
      statusCode: 409,
      error: 'This file cannot be reviewed until it passes security validation (VERIFIED_CLEAN).',
    };
  }
  return { ok: true };
}

export function normalizeReviewDecisionInput(body: Record<string, unknown> | undefined): {
  status: Exclude<OnboardingDocStatus, 'PENDING'> | null;
  reason: string;
} {
  const rawAction = String(body?.action ?? '').trim().toUpperCase();
  const rawStatus = String(body?.status ?? '').trim().toUpperCase();
  const reason = String(body?.rejectionReason ?? body?.reason ?? body?.comment ?? '').trim();

  if (rawAction === 'APPROVE' || rawAction === 'VERIFY' || rawStatus === 'VERIFIED' || rawStatus === 'APPROVED') {
    return { status: 'VERIFIED', reason };
  }
  if (
    rawAction === 'REQUEST_CHANGES' ||
    rawAction === 'REQUEST_CORRECTION' ||
    rawAction === 'CORRECTION' ||
    rawStatus === 'CHANGES_REQUESTED' ||
    rawStatus === 'CHANGES_REQUIRED' ||
    rawStatus === 'REQUIRES_CORRECTION'
  ) {
    return { status: 'CHANGES_REQUESTED', reason };
  }
  if (rawAction === 'REJECT' || rawAction === 'REJECT_FINAL' || rawStatus === 'REJECTED') {
    return { status: 'REJECTED', reason };
  }
  if (rawAction === 'MARK_UNDER_REVIEW' || rawAction === 'START_REVIEW' || rawStatus === 'UNDER_REVIEW') {
    return { status: 'UNDER_REVIEW', reason };
  }
  return { status: null, reason };
}

function publicDocShape(doc: {
  id: string;
  applicationId: string;
  documentType: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  status: string;
  rejectionReason: string | null;
  verifiedByName: string | null;
  verifiedAt: Date | string | null;
  uploadedByName: string;
  uploadedAt: Date | string;
  updatedAt: Date | string;
  version?: number;
  scanStatus?: OnboardingScanStatus;
  checksumSha256?: string | null;
}) {
  const meta = getDocMetaMap()[doc.id];
  const version = meta?.version ?? doc.version ?? 1;
  const scanStatus: OnboardingScanStatus = meta?.scanStatus ?? doc.scanStatus ?? 'VERIFIED_CLEAN';
  const checksumSha256 = meta?.checksumSha256 ?? doc.checksumSha256 ?? null;
  const versionsCount = meta?.versions?.length ? Math.max(meta.versions.length, version) : version;

  return {
    id: doc.id,
    applicationId: doc.applicationId,
    documentType: doc.documentType,
    label: DOCUMENT_LABEL_MAP.get(doc.documentType) ?? doc.documentType.replace(/_/g, ' '),
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    fileSizeBytes: doc.fileSizeBytes,
    status: doc.status as OnboardingDocStatus,
    rejectionReason: doc.rejectionReason ?? null,
    verifiedByName: doc.verifiedByName ?? null,
    verifiedAt:
      doc.verifiedAt instanceof Date ? doc.verifiedAt.toISOString() : doc.verifiedAt ?? null,
    uploadedByName: doc.uploadedByName,
    uploadedAt:
      doc.uploadedAt instanceof Date ? doc.uploadedAt.toISOString() : doc.uploadedAt,
    updatedAt:
      doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
    version,
    versionsCount,
    scanStatus,
    checksumSha256,
  };
}

function publicVersionShape(v: StoredOnboardingVersion) {
  return {
    versionNumber: v.versionNumber,
    fileName: v.fileName,
    mimeType: v.mimeType,
    fileSizeBytes: v.fileSizeBytes,
    checksumSha256: v.checksumSha256,
    scanStatus: v.scanStatus,
    uploadedByName: v.uploadedByName,
    changeNote: v.changeNote,
    createdAt: v.createdAt,
  };
}

function computeVerificationSummary(docs: Array<{ documentType: string; status: string }>) {
  const requiredTypes = ONBOARDING_DOCUMENT_CATALOG.filter((d) => d.required).map((d) => d.type);
  const latestByType = new Map<string, string>();
  for (const d of docs) {
    if (!latestByType.has(d.documentType)) {
      latestByType.set(d.documentType, d.status);
    }
  }
  const uploadedCount = latestByType.size;
  const requiredUploadedCount = requiredTypes.filter((t) => latestByType.has(t)).length;
  const requiredVerifiedCount = requiredTypes.filter((t) => latestByType.get(t) === 'VERIFIED').length;
  const values = Array.from(latestByType.values());
  const hasRejected = values.some((s) => s === 'REJECTED');
  const hasChangesRequested = values.some((s) => s === 'CHANGES_REQUESTED');
  const hasUnderReview = values.some((s) => s === 'UNDER_REVIEW');

  let overallStatus: OnboardingDocStatus = 'PENDING';
  if (requiredVerifiedCount === requiredTypes.length && requiredTypes.length > 0) {
    overallStatus = 'VERIFIED';
  } else if (hasRejected) {
    overallStatus = 'REJECTED';
  } else if (hasChangesRequested) {
    overallStatus = 'CHANGES_REQUESTED';
  } else if (hasUnderReview) {
    overallStatus = 'UNDER_REVIEW';
  }

  return {
    uploadedCount,
    totalCatalogCount: ONBOARDING_DOCUMENT_CATALOG.length,
    requiredTotalCount: requiredTypes.length,
    requiredUploadedCount,
    requiredVerifiedCount,
    progressPct:
      requiredTypes.length > 0
        ? Math.round((requiredVerifiedCount / requiredTypes.length) * 100)
        : 0,
    overallStatus,
  };
}

function canManageAdmissions(req: Request): boolean {
  const staff = req.staffUser;
  if (!staff) return false;
  if (['SUPER_ADMIN', 'ADMIN', 'REGISTRAR', 'PRINCIPAL'].includes(staff.role)) return true;
  return (staff.permissions ?? []).includes(STAFF_PERMISSIONS.ADMISSIONS_MANAGE);
}

async function resolveStudentContext(req: Request): Promise<{
  studentId: string;
  applicationId: string | null;
  registrationNumber: string;
  fullName: string;
  email: string;
  programmeName: string;
  intakeName: string;
  profileCompleted: boolean;
} | null> {
  const portalUser = req.portalUser;
  if (!portalUser) return null;

  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
    const [student] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, portalUser.pgUserId))
      .limit(1);
    if (!student) return null;

    const [linkedApp] = await db
      .select({ id: admissionsApplications.id })
      .from(admissionsApplications)
      .where(eq(admissionsApplications.linkedStudentId, student.id))
      .limit(1);

    let applicationId = linkedApp?.id ?? null;
    if (!applicationId) {
      const [emailApp] = await db
        .select({ id: admissionsApplications.id })
        .from(admissionsApplications)
        .where(eq(admissionsApplications.email, student.email.toLowerCase()))
        .limit(1);
      applicationId = emailApp?.id ?? null;
    }

    return {
      studentId: student.id,
      applicationId,
      registrationNumber: student.registrationNumber,
      fullName: student.fullName,
      email: student.email,
      programmeName: student.programmeName ?? '',
      intakeName: student.intakeName ?? '',
      profileCompleted: student.profileCompleted,
    };
  }

  // Local store fallback
  const store = getDb();
  const studentAcc = store.studentAccounts.find(
    (s) =>
      s.email.toLowerCase() === portalUser.email.toLowerCase() ||
      (portalUser.registrationNumber && s.admissionNumber === portalUser.registrationNumber)
  );
  if (!studentAcc) return null;

  const linkedApp = store.admissionApplications.find(
    (a) =>
      a.linkedStudentId === studentAcc.id ||
      a.email.toLowerCase() === studentAcc.email.toLowerCase()
  );

  return {
    studentId: studentAcc.id,
    applicationId: linkedApp?.id ?? null,
    registrationNumber: studentAcc.admissionNumber,
    fullName: studentAcc.fullName,
    email: studentAcc.email,
    programmeName: studentAcc.programme,
    intakeName: linkedApp?.intakeName ?? '',
    profileCompleted: false,
  };
}

// ============================================================================
// SHARED ONBOARDING DASHBOARD AGGREGATOR (REAL RECORDS, NO FAKE DATA)
// ============================================================================

export interface OnboardingDashboardDocumentRow {
  id: string;
  source: 'ONBOARDING' | 'DMS';
  applicationId: string | null;
  documentType: string;
  title: string;
  fileName: string;
  studentName: string;
  studentRegNo: string | null;
  status: string;
  version: number;
  scanStatus: OnboardingScanStatus;
  feedback: string | null;
  uploadedAt: string;
  updatedAt: string;
}

export function buildOnboardingDashboardResponse(rows: OnboardingDashboardDocumentRow[]) {
  const awaitingStatuses = new Set([
    'PENDING',
    'PENDING_REVIEW',
    'UPLOADED',
    'SUBMITTED',
    'UNDER_REVIEW',
    'UNDER_VERIFICATION',
  ]);
  const approvedStatuses = new Set(['VERIFIED', 'APPROVED', 'ISSUED']);
  const correctionStatuses = new Set([
    'CHANGES_REQUESTED',
    'CHANGES_REQUIRED',
    'REQUIRES_CORRECTION',
  ]);

  const sortedRecent = [...rows].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const correctionDocuments = sortedRecent.filter((r) => correctionStatuses.has(r.status));

  return {
    summary: {
      total: rows.length,
      awaitingReview: rows.filter((r) => awaitingStatuses.has(r.status)).length,
      approved: rows.filter((r) => approvedStatuses.has(r.status)).length,
      correctionsRequired: correctionDocuments.length,
      rejected: rows.filter((r) => r.status === 'REJECTED').length,
      quarantined: rows.filter((r) => r.scanStatus === 'QUARANTINED').length,
    },
    recentDocuments: sortedRecent.slice(0, 20),
    correctionDocuments: correctionDocuments.slice(0, 25),
    generatedAt: new Date().toISOString(),
  };
}

export async function getOnboardingDashboardData() {
  const rows: OnboardingDashboardDocumentRow[] = [];

  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
    const [allDocs, apps] = await Promise.all([
      db.select().from(admissionDocuments).orderBy(desc(admissionDocuments.updatedAt)),
      db.select().from(admissionsApplications),
    ]);
    const appMap = new Map(apps.map((a) => [a.id, a]));

    for (const doc of allDocs) {
      const app = appMap.get(doc.applicationId);
      const shaped = publicDocShape(doc);
      rows.push({
        id: shaped.id,
        source: 'ONBOARDING',
        applicationId: shaped.applicationId,
        documentType: shaped.documentType,
        title: shaped.label,
        fileName: shaped.fileName,
        studentName: app?.applicantName ?? shaped.uploadedByName ?? 'Applicant',
        studentRegNo: app?.generatedStudentRegNo ?? null,
        status: shaped.status,
        version: shaped.version,
        scanStatus: shaped.scanStatus,
        feedback: shaped.rejectionReason,
        uploadedAt: shaped.uploadedAt,
        updatedAt: shaped.updatedAt,
      });
    }
  } else {
    const store = getExtendedStore();
    for (const doc of store.admissionOnboardingDocs) {
      const app = store.admissionApplications.find((a) => a.id === doc.applicationId);
      const shaped = publicDocShape(doc);
      rows.push({
        id: shaped.id,
        source: 'ONBOARDING',
        applicationId: shaped.applicationId,
        documentType: shaped.documentType,
        title: shaped.label,
        fileName: shaped.fileName,
        studentName: app?.applicantName ?? doc.studentName,
        studentRegNo: app?.generatedStudentRegNo ?? doc.studentRegNo ?? null,
        status: shaped.status,
        version: shaped.version,
        scanStatus: shaped.scanStatus,
        feedback: shaped.rejectionReason,
        uploadedAt: shaped.uploadedAt,
        updatedAt: shaped.updatedAt,
      });
    }
  }

  // Also include DMS admission documents without exposing storage paths or file contents
  const store = getDb();
  const seenIds = new Set(rows.map((r) => r.id));
  for (const dmsDoc of store.documents ?? []) {
    const isAdmissionDms =
      dmsDoc.relatedEntityType === 'ADMISSION' ||
      (dmsDoc.category === 'ADMISSION_LETTER' && dmsDoc.moduleKey === 'ADMISSIONS_REGISTRAR');
    if (!isAdmissionDms || seenIds.has(dmsDoc.id)) continue;
    rows.push({
      id: dmsDoc.id,
      source: 'DMS',
      applicationId: dmsDoc.relatedEntityId ?? null,
      documentType: dmsDoc.category,
      title: dmsDoc.title,
      fileName: dmsDoc.originalFileName || dmsDoc.title,
      studentName: dmsDoc.ownerName || 'Applicant',
      studentRegNo: dmsDoc.relatedStudentOrStaffId ?? null,
      status: dmsDoc.status,
      version: dmsDoc.currentVersion ?? 1,
      scanStatus: dmsDoc.scanStatus === 'QUARANTINED' ? 'QUARANTINED' : 'VERIFIED_CLEAN',
      feedback: null,
      uploadedAt: dmsDoc.uploadedAt || dmsDoc.createdAt,
      updatedAt: dmsDoc.updatedAt || dmsDoc.createdAt,
    });
  }

  return buildOnboardingDashboardResponse(rows);
}

// ============================================================================
// STUDENT SELF-SERVICE ONBOARDING & DOCUMENT CENTRE
// ============================================================================

// GET /api/admissions/onboarding/me
router.get('/me', requireAuth, async (req: Request, res: Response) => {
  try {
    const ctx = await resolveStudentContext(req);
    if (!ctx) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }

    let docs: Array<ReturnType<typeof publicDocShape>> = [];
    if (isPostgresConfigured()) {
      if (ctx.applicationId) {
        const rows = await db
          .select()
          .from(admissionDocuments)
          .where(eq(admissionDocuments.applicationId, ctx.applicationId))
          .orderBy(desc(admissionDocuments.updatedAt));
        docs = rows.map((r) => publicDocShape(r));
      }
    } else {
      const targetAppId = ctx.applicationId ?? `stu-onb-${ctx.studentId}`;
      docs = getMemoryDocs()
        .filter((d) => d.applicationId === targetAppId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((d) => publicDocShape(d));
    }

    res.json({
      success: true,
      data: {
        student: {
          id: ctx.studentId,
          applicationId: ctx.applicationId,
          registrationNumber: ctx.registrationNumber,
          fullName: ctx.fullName,
          email: ctx.email,
          programmeName: ctx.programmeName,
          intakeName: ctx.intakeName,
          profileCompleted: ctx.profileCompleted,
        },
        catalog: ONBOARDING_DOCUMENT_CATALOG,
        summary: computeVerificationSummary(docs),
        documents: docs,
      },
    });
  } catch (err) {
    console.error('Onboarding status error:', err);
    res.status(500).json({ success: false, error: 'Unable to retrieve onboarding status.' });
  }
});

// PATCH /api/admissions/onboarding/profile
router.patch('/profile', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!req.portalUser) {
      res.status(403).json({ success: false, error: 'Student portal access required.' });
      return;
    }

    const allowedFields = [
      'phoneNumber',
      'alternatePhone',
      'address',
      'gender',
      'nationality',
    ] as const;

    const updates: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (typeof req.body?.[field] === 'string') {
        updates[field] = req.body[field].trim().slice(0, 240);
      }
    }
    if (req.body?.dateOfBirth) {
      const parsed = new Date(String(req.body.dateOfBirth));
      if (Number.isNaN(parsed.getTime())) {
        res.status(400).json({ success: false, error: 'Invalid date of birth.' });
        return;
      }
      updates.dateOfBirth = parsed;
    }

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ success: false, error: 'No valid profile fields supplied.' });
      return;
    }

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      const [updated] = await db
        .update(studentProfiles)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(studentProfiles.userId, req.portalUser.pgUserId))
        .returning();
      if (!updated) {
        res.status(404).json({ success: false, error: 'Student profile not found.' });
        return;
      }
      res.json({ success: true, data: updated });
      return;
    }

    res.json({ success: true, data: updates });
  } catch (err) {
    console.error('Onboarding profile update error:', err);
    res.status(500).json({ success: false, error: 'Unable to update student profile.' });
  }
});

// GET /api/admissions/onboarding/documents
router.get('/documents', requireAuth, async (req: Request, res: Response) => {
  try {
    const ctx = await resolveStudentContext(req);
    if (!ctx) {
      res.json({ success: true, data: [], summary: computeVerificationSummary([]) });
      return;
    }

    let docs: Array<ReturnType<typeof publicDocShape>> = [];
    if (isPostgresConfigured()) {
      if (ctx.applicationId) {
        const rows = await db
          .select()
          .from(admissionDocuments)
          .where(eq(admissionDocuments.applicationId, ctx.applicationId))
          .orderBy(desc(admissionDocuments.updatedAt));
        docs = rows.map((r) => publicDocShape(r));
      }
    } else {
      const targetAppId = ctx.applicationId ?? `stu-onb-${ctx.studentId}`;
      docs = getMemoryDocs()
        .filter((d) => d.applicationId === targetAppId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((d) => publicDocShape(d));
    }

    res.json({
      success: true,
      data: docs,
      summary: computeVerificationSummary(docs),
      catalog: ONBOARDING_DOCUMENT_CATALOG,
    });
  } catch (err) {
    console.error('Onboarding documents fetch error:', err);
    res.status(500).json({ success: false, error: 'Unable to load admission documents.' });
  }
});

// POST /api/admissions/onboarding/documents
// Validates type/size/magic-bytes/malware, stores in private DMS folder, preserves version history, sets PENDING (never auto-verifies!)
router.post('/documents', requireAuth, async (req: Request, res: Response) => {
  try {
    const ctx = await resolveStudentContext(req);
    if (!ctx) {
      res.status(403).json({
        success: false,
        error: 'Student portal account required to upload admission documents.',
      });
      return;
    }

    const documentType = String(req.body?.documentType ?? '').trim().toUpperCase();
    const fileName = String(req.body?.fileName ?? '').trim();
    const mimeType = String(req.body?.mimeType ?? '').trim().toLowerCase();
    const contentBase64 = String(req.body?.contentBase64 ?? '').trim();
    const declaredSizeBytes = Number(req.body?.fileSizeBytes ?? 0);

    if (!ALLOWED_DOCUMENT_TYPES.has(documentType)) {
      res.status(400).json({ success: false, error: 'Unsupported admission document type.' });
      return;
    }
    if (!fileName || !contentBase64) {
      res.status(400).json({ success: false, error: 'fileName and file content are required.' });
      return;
    }

    const scan = validateAndScanUpload({
      fileName,
      mimeType,
      declaredSizeBytes,
      contentBase64,
      maxSizeMb: MAX_UPLOAD_MB,
      allowedMimeTypes: ALLOWED_MIME_TYPES,
    });

    if (!scan.ok) {
      res.status(400).json({
        success: false,
        code: scan.scanStatus,
        error: scan.error || 'Document failed security validation.',
      });
      return;
    }

    const saved = savePrivateDocumentFile({
      academicYear: String(new Date().getFullYear()),
      moduleKey: 'ADMISSIONS_ONBOARDING',
      fileName,
      contentBase64,
      title: `${ctx.registrationNumber}-${documentType}`,
    });
    const storageMarker = `${DMS_MARKER_PREFIX}${saved.storagePath}`;
    const now = new Date();
    const nowIso = now.toISOString();
    const uploaderId = String(req.portalUser?.pgUserId ?? ctx.studentId);

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();

      let applicationId = ctx.applicationId;
      if (!applicationId) {
        const appId = `app-onb-${ctx.studentId}`;
        const [existingApp] = await db
          .select({ id: admissionsApplications.id })
          .from(admissionsApplications)
          .where(eq(admissionsApplications.id, appId))
          .limit(1);

        if (!existingApp) {
          const nameParts = ctx.fullName.trim().split(/\s+/);
          await db.insert(admissionsApplications).values({
            id: appId,
            applicationNumber: `APP/${now.getFullYear()}/${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
            applicantName: ctx.fullName,
            firstName: nameParts[0] || ctx.fullName,
            lastName: nameParts.slice(1).join(' ') || nameParts[0] || ctx.fullName,
            email: ctx.email.toLowerCase(),
            phone: 'PENDING',
            nationalIdOrIndex: 'PENDING',
            programmeName: ctx.programmeName || 'Unassigned',
            campusName: 'Kitengela Campus',
            intakeName: ctx.intakeName || `${now.getFullYear()} Intake`,
            studyMode: 'FULL_TIME',
            meanGrade: 'PENDING',
            status: 'REGISTERED',
            generatedStudentRegNo: ctx.registrationNumber,
            linkedStudentId: ctx.studentId,
            submittedAt: now,
            updatedAt: now,
          });
        }
        applicationId = appId;
      }

      const [existingDoc] = await db
        .select()
        .from(admissionDocuments)
        .where(
          and(
            eq(admissionDocuments.applicationId, applicationId),
            eq(admissionDocuments.documentType, documentType)
          )
        )
        .orderBy(desc(admissionDocuments.updatedAt))
        .limit(1);

      if (existingDoc) {
        const check = assertDocumentCanBeReplaced(existingDoc.status, 'upload');
        if (!check.ok) {
          res.status(check.statusCode).json({ success: false, error: check.error });
          return;
        }

        const meta = getOrCreateDocMeta(existingDoc.id, {
          fileName: existingDoc.fileName,
          mimeType: existingDoc.mimeType,
          fileSizeBytes: existingDoc.fileSizeBytes,
          storageMarker: existingDoc.fileContentBase64,
          uploadedById: existingDoc.uploadedById,
          uploadedByName: existingDoc.uploadedByName,
          uploadedAt: existingDoc.uploadedAt,
        });
        const nextVersion = recordNewVersionInMeta(
          meta,
          {
            fileName: existingDoc.fileName,
            mimeType: existingDoc.mimeType,
            fileSizeBytes: existingDoc.fileSizeBytes,
            storageMarker: existingDoc.fileContentBase64,
            uploadedById: existingDoc.uploadedById,
            uploadedByName: existingDoc.uploadedByName,
            uploadedAt: existingDoc.uploadedAt.toISOString(),
          },
          {
            fileName,
            mimeType: mimeType || 'application/pdf',
            fileSizeBytes: saved.byteLength,
            storageMarker,
            checksumSha256: saved.checksumSha256,
            scanStatus: scan.scanStatus,
            uploadedById: uploaderId,
            uploadedByName: ctx.fullName,
            changeNote:
              existingDoc.status === 'CHANGES_REQUESTED'
                ? 'Student uploaded corrected replacement version'
                : 'Student uploaded replacement version',
            createdAt: nowIso,
          }
        );
        appendMetaAudit(
          meta,
          ctx.fullName,
          'STUDENT',
          'VERSION_UPLOADED',
          `Uploaded v${nextVersion} ("${fileName}"). Status reset to PENDING for review.`
        );
        saveDb(getDb());

        const [updated] = await db
          .update(admissionDocuments)
          .set({
            fileName,
            mimeType: mimeType || 'application/pdf',
            fileSizeBytes: saved.byteLength,
            fileContentBase64: storageMarker,
            status: 'PENDING',
            rejectionReason: null,
            verifiedById: null,
            verifiedByName: null,
            verifiedAt: null,
            uploadedById: uploaderId,
            uploadedByName: ctx.fullName,
            uploadedAt: now,
            updatedAt: now,
          })
          .where(eq(admissionDocuments.id, existingDoc.id))
          .returning();

        res.status(201).json({ success: true, data: publicDocShape(updated) });
        return;
      }

      const newId = `adoc-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const [inserted] = await db
        .insert(admissionDocuments)
        .values({
          id: newId,
          applicationId,
          documentType,
          fileName,
          mimeType: mimeType || 'application/pdf',
          fileSizeBytes: saved.byteLength,
          fileContentBase64: storageMarker,
          status: 'PENDING',
          uploadedById: uploaderId,
          uploadedByName: ctx.fullName,
          uploadedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      const meta = getOrCreateDocMeta(newId, {
        fileName,
        mimeType: mimeType || 'application/pdf',
        fileSizeBytes: saved.byteLength,
        storageMarker,
        uploadedById: uploaderId,
        uploadedByName: ctx.fullName,
        uploadedAt: nowIso,
        version: 1,
        scanStatus: scan.scanStatus,
        checksumSha256: saved.checksumSha256,
      });
      appendMetaAudit(
        meta,
        ctx.fullName,
        'STUDENT',
        'DOCUMENT_UPLOADED',
        `Submitted initial v1 ("${fileName}"). Status set to PENDING for Admissions review.`
      );
      saveDb(getDb());

      res.status(201).json({ success: true, data: publicDocShape(inserted) });
      return;
    }

    // Local store fallback
    const docs = getMemoryDocs();
    const targetAppId = ctx.applicationId ?? `stu-onb-${ctx.studentId}`;
    const existing = docs.find(
      (d) => d.applicationId === targetAppId && d.documentType === documentType
    );

    if (existing) {
      const check = assertDocumentCanBeReplaced(existing.status, 'upload');
      if (!check.ok) {
        res.status(check.statusCode).json({ success: false, error: check.error });
        return;
      }

      const meta = getOrCreateDocMeta(existing.id, {
        fileName: existing.fileName,
        mimeType: existing.mimeType,
        fileSizeBytes: existing.fileSizeBytes,
        storageMarker: existing.storageMarker,
        uploadedById: existing.uploadedById,
        uploadedByName: existing.uploadedByName,
        uploadedAt: existing.uploadedAt,
        version: existing.version,
        scanStatus: existing.scanStatus,
        checksumSha256: existing.checksumSha256,
      });
      const nextVersion = recordNewVersionInMeta(
        meta,
        {
          fileName: existing.fileName,
          mimeType: existing.mimeType,
          fileSizeBytes: existing.fileSizeBytes,
          storageMarker: existing.storageMarker,
          uploadedById: existing.uploadedById,
          uploadedByName: existing.uploadedByName,
          uploadedAt: existing.uploadedAt,
        },
        {
          fileName,
          mimeType: mimeType || 'application/pdf',
          fileSizeBytes: saved.byteLength,
          storageMarker,
          checksumSha256: saved.checksumSha256,
          scanStatus: scan.scanStatus,
          uploadedById: ctx.studentId,
          uploadedByName: ctx.fullName,
          changeNote:
            existing.status === 'CHANGES_REQUESTED'
              ? 'Student uploaded corrected replacement version'
              : 'Student uploaded replacement version',
          createdAt: nowIso,
        }
      );
      appendMetaAudit(
        meta,
        ctx.fullName,
        'STUDENT',
        'VERSION_UPLOADED',
        `Uploaded v${nextVersion} ("${fileName}"). Status reset to PENDING for review.`
      );

      existing.fileName = fileName;
      existing.mimeType = mimeType || 'application/pdf';
      existing.fileSizeBytes = saved.byteLength;
      existing.storageMarker = storageMarker;
      existing.status = 'PENDING';
      existing.rejectionReason = null;
      existing.verifiedById = null;
      existing.verifiedByName = null;
      existing.verifiedAt = null;
      existing.version = nextVersion;
      existing.scanStatus = scan.scanStatus;
      existing.checksumSha256 = saved.checksumSha256;
      existing.uploadedAt = nowIso;
      existing.updatedAt = nowIso;
      saveDb(getDb());
      res.status(201).json({ success: true, data: publicDocShape(existing) });
      return;
    }

    const newId = `adoc-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const record: MemoryOnboardingDoc = {
      id: newId,
      applicationId: targetAppId,
      studentId: ctx.studentId,
      studentRegNo: ctx.registrationNumber,
      studentName: ctx.fullName,
      documentType,
      fileName,
      mimeType: mimeType || 'application/pdf',
      fileSizeBytes: saved.byteLength,
      storageMarker,
      status: 'PENDING',
      rejectionReason: null,
      verifiedById: null,
      verifiedByName: null,
      verifiedAt: null,
      uploadedById: ctx.studentId,
      uploadedByName: ctx.fullName,
      version: 1,
      scanStatus: scan.scanStatus,
      checksumSha256: saved.checksumSha256,
      uploadedAt: nowIso,
      updatedAt: nowIso,
    };
    docs.push(record);
    const meta = getOrCreateDocMeta(newId, {
      fileName,
      mimeType: mimeType || 'application/pdf',
      fileSizeBytes: saved.byteLength,
      storageMarker,
      uploadedById: ctx.studentId,
      uploadedByName: ctx.fullName,
      uploadedAt: nowIso,
      version: 1,
      scanStatus: scan.scanStatus,
      checksumSha256: saved.checksumSha256,
    });
    appendMetaAudit(
      meta,
      ctx.fullName,
      'STUDENT',
      'DOCUMENT_UPLOADED',
      `Submitted initial v1 ("${fileName}"). Status set to PENDING for Admissions review.`
    );
    saveDb(getDb());
    res.status(201).json({ success: true, data: publicDocShape(record) });
  } catch (err) {
    console.error('Onboarding document upload error:', err);
    res.status(500).json({ success: false, error: 'Unable to upload admission document.' });
  }
});

// POST /api/admissions/onboarding/documents/:documentId/correction
// Owner-only correction upload preserving previous version history on the same document record.
router.post('/documents/:documentId/correction', requireAuth, async (req: Request, res: Response) => {
  try {
    const documentId = String(req.params.documentId);
    const ctx = await resolveStudentContext(req);
    if (!ctx) {
      res.status(403).json({
        success: false,
        error: 'Student portal account required to resubmit a corrected document.',
      });
      return;
    }

    const fileName = String(req.body?.fileName ?? '').trim();
    const mimeType = String(req.body?.mimeType ?? '').trim().toLowerCase();
    const contentBase64 = String(req.body?.contentBase64 ?? '').trim();
    const declaredSizeBytes = Number(req.body?.fileSizeBytes ?? req.body?.sizeBytes ?? 0);
    const changeNote =
      String(req.body?.changeNote ?? '').trim().slice(0, 300) ||
      'Student uploaded corrected document after Admissions feedback.';

    if (!fileName || !contentBase64) {
      res.status(400).json({ success: false, error: 'fileName and file content are required.' });
      return;
    }

    const allowedAppIds = new Set(
      [ctx.applicationId, `stu-onb-${ctx.studentId}`].filter(Boolean)
    );

    let targetStatus = '';
    let targetDocType = '';
    let existingFile: {
      fileName: string;
      mimeType: string;
      fileSizeBytes: number;
      storageMarker: string;
      uploadedById: string;
      uploadedByName: string;
      uploadedAt: string;
      applicationId: string;
    } | null = null;

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      const [doc] = await db
        .select()
        .from(admissionDocuments)
        .where(eq(admissionDocuments.id, documentId))
        .limit(1);
      if (!doc) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }
      if (!allowedAppIds.has(doc.applicationId)) {
        res.status(403).json({ success: false, error: 'You can only resubmit your own documents.' });
        return;
      }
      targetStatus = doc.status;
      targetDocType = doc.documentType;
      existingFile = {
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        fileSizeBytes: doc.fileSizeBytes,
        storageMarker: doc.fileContentBase64,
        uploadedById: doc.uploadedById,
        uploadedByName: doc.uploadedByName,
        uploadedAt: doc.uploadedAt.toISOString(),
        applicationId: doc.applicationId,
      };
    } else {
      const doc = getMemoryDocs().find((d) => d.id === documentId);
      if (!doc) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }
      if (!allowedAppIds.has(doc.applicationId)) {
        res.status(403).json({ success: false, error: 'You can only resubmit your own documents.' });
        return;
      }
      targetStatus = doc.status;
      targetDocType = doc.documentType;
      existingFile = {
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        fileSizeBytes: doc.fileSizeBytes,
        storageMarker: doc.storageMarker,
        uploadedById: doc.uploadedById,
        uploadedByName: doc.uploadedByName,
        uploadedAt: doc.uploadedAt,
        applicationId: doc.applicationId,
      };
    }

    const replaceCheck = assertDocumentCanBeReplaced(targetStatus, 'correction');
    if (!replaceCheck.ok) {
      res.status(replaceCheck.statusCode).json({ success: false, error: replaceCheck.error });
      return;
    }

    const scan = validateAndScanUpload({
      fileName,
      mimeType,
      declaredSizeBytes,
      contentBase64,
      maxSizeMb: MAX_UPLOAD_MB,
      allowedMimeTypes: ALLOWED_MIME_TYPES,
    });
    if (!scan.ok) {
      res.status(400).json({
        success: false,
        code: scan.scanStatus,
        error: scan.error || 'Corrected file failed security validation.',
      });
      return;
    }

    const saved = savePrivateDocumentFile({
      academicYear: String(new Date().getFullYear()),
      moduleKey: 'ADMISSIONS_ONBOARDING',
      fileName,
      contentBase64,
      title: `${ctx.registrationNumber}-${targetDocType}-correction`,
    });
    const storageMarker = `${DMS_MARKER_PREFIX}${saved.storagePath}`;
    const now = new Date();
    const nowIso = now.toISOString();
    const uploaderId = String(req.portalUser?.pgUserId ?? ctx.studentId);

    const meta = getOrCreateDocMeta(documentId, {
      fileName: existingFile.fileName,
      mimeType: existingFile.mimeType,
      fileSizeBytes: existingFile.fileSizeBytes,
      storageMarker: existingFile.storageMarker,
      uploadedById: existingFile.uploadedById,
      uploadedByName: existingFile.uploadedByName,
      uploadedAt: existingFile.uploadedAt,
    });
    const nextVersion = recordNewVersionInMeta(meta, existingFile, {
      fileName,
      mimeType: mimeType || 'application/pdf',
      fileSizeBytes: saved.byteLength,
      storageMarker,
      checksumSha256: saved.checksumSha256,
      scanStatus: scan.scanStatus,
      uploadedById: uploaderId,
      uploadedByName: ctx.fullName,
      changeNote,
      createdAt: nowIso,
    });
    meta.reviewHistory.unshift({
      id: `orev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      status: 'PENDING',
      action: 'CORRECTION_RESUBMITTED',
      comment: `${changeNote} (v${nextVersion})`,
      reviewerId: uploaderId,
      reviewerName: ctx.fullName,
      reviewerRole: 'STUDENT',
      decidedAt: nowIso,
    });
    appendMetaAudit(
      meta,
      ctx.fullName,
      'STUDENT',
      'CORRECTION_RESUBMITTED',
      `Resubmitted corrected file "${fileName}" as v${nextVersion}. Status reset to PENDING.`
    );

    if (isPostgresConfigured()) {
      const [updated] = await db
        .update(admissionDocuments)
        .set({
          fileName,
          mimeType: mimeType || 'application/pdf',
          fileSizeBytes: saved.byteLength,
          fileContentBase64: storageMarker,
          status: 'PENDING',
          rejectionReason: null,
          verifiedById: null,
          verifiedByName: null,
          verifiedAt: null,
          uploadedById: uploaderId,
          uploadedByName: ctx.fullName,
          uploadedAt: now,
          updatedAt: now,
        })
        .where(eq(admissionDocuments.id, documentId))
        .returning();
      saveDb(getDb());
      res.status(200).json({
        success: true,
        message: `Corrected document uploaded as v${nextVersion} and resubmitted for verification.`,
        data: publicDocShape(updated),
      });
      return;
    }

    const memDoc = getMemoryDocs().find((d) => d.id === documentId)!;
    memDoc.fileName = fileName;
    memDoc.mimeType = mimeType || 'application/pdf';
    memDoc.fileSizeBytes = saved.byteLength;
    memDoc.storageMarker = storageMarker;
    memDoc.status = 'PENDING';
    memDoc.rejectionReason = null;
    memDoc.verifiedById = null;
    memDoc.verifiedByName = null;
    memDoc.verifiedAt = null;
    memDoc.version = nextVersion;
    memDoc.scanStatus = scan.scanStatus;
    memDoc.checksumSha256 = saved.checksumSha256;
    memDoc.uploadedAt = nowIso;
    memDoc.updatedAt = nowIso;
    saveDb(getDb());

    res.status(200).json({
      success: true,
      message: `Corrected document uploaded as v${nextVersion} and resubmitted for verification.`,
      data: publicDocShape(memDoc),
    });
  } catch (err) {
    console.error('Correction upload error:', err);
    res.status(500).json({ success: false, error: 'Unable to submit corrected document.' });
  }
});

// ============================================================================
// DOCUMENT DETAIL, VERSION HISTORY, COMMENTS & AUDIT TRAIL
// ============================================================================

router.get('/documents/:documentId/detail', requireAuth, async (req: Request, res: Response) => {
  try {
    const documentId = String(req.params.documentId);
    const isStaff = canManageAdmissions(req);
    const studentCtx = isStaff ? null : await resolveStudentContext(req);
    if (!isStaff && !studentCtx) {
      res.status(403).json({ success: false, error: 'Unauthorized to view document details.' });
      return;
    }

    let rawDoc: {
      id: string;
      applicationId: string;
      documentType: string;
      fileName: string;
      mimeType: string;
      fileSizeBytes: number;
      storageMarker: string;
      status: string;
      rejectionReason: string | null;
      verifiedByName: string | null;
      verifiedAt: Date | string | null;
      uploadedById: string;
      uploadedByName: string;
      uploadedAt: Date | string;
      updatedAt: Date | string;
      version?: number;
      scanStatus?: OnboardingScanStatus;
      checksumSha256?: string | null;
    } | null = null;
    let studentName = 'Student';
    let studentRegNo: string | null = null;

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      const [doc] = await db
        .select()
        .from(admissionDocuments)
        .where(eq(admissionDocuments.id, documentId))
        .limit(1);
      if (!doc) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }
      const [app] = await db
        .select({ applicantName: admissionsApplications.applicantName, generatedStudentRegNo: admissionsApplications.generatedStudentRegNo })
        .from(admissionsApplications)
        .where(eq(admissionsApplications.id, doc.applicationId))
        .limit(1);
      studentName = app?.applicantName ?? doc.uploadedByName;
      studentRegNo = app?.generatedStudentRegNo ?? null;
      rawDoc = {
        id: doc.id,
        applicationId: doc.applicationId,
        documentType: doc.documentType,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        fileSizeBytes: doc.fileSizeBytes,
        storageMarker: doc.fileContentBase64,
        status: doc.status,
        rejectionReason: doc.rejectionReason,
        verifiedByName: doc.verifiedByName,
        verifiedAt: doc.verifiedAt,
        uploadedById: doc.uploadedById,
        uploadedByName: doc.uploadedByName,
        uploadedAt: doc.uploadedAt,
        updatedAt: doc.updatedAt,
      };
    } else {
      const doc = getMemoryDocs().find((d) => d.id === documentId);
      if (!doc) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }
      studentName = doc.studentName;
      studentRegNo = doc.studentRegNo ?? null;
      rawDoc = { ...doc };
    }

    if (!isStaff && studentCtx) {
      const allowedAppIds = new Set(
        [studentCtx.applicationId, `stu-onb-${studentCtx.studentId}`].filter(Boolean)
      );
      if (!allowedAppIds.has(rawDoc.applicationId)) {
        res.status(403).json({ success: false, error: 'You do not have access to this document.' });
        return;
      }
    }

    const meta = getOrCreateDocMeta(rawDoc.id, {
      fileName: rawDoc.fileName,
      mimeType: rawDoc.mimeType,
      fileSizeBytes: rawDoc.fileSizeBytes,
      storageMarker: rawDoc.storageMarker,
      uploadedById: rawDoc.uploadedById,
      uploadedByName: rawDoc.uploadedByName,
      uploadedAt: rawDoc.uploadedAt,
      version: rawDoc.version,
      scanStatus: rawDoc.scanStatus,
      checksumSha256: rawDoc.checksumSha256,
    });

    const shaped = publicDocShape(rawDoc);
    const canReview = isStaff && shaped.scanStatus === 'VERIFIED_CLEAN';

    res.json({
      success: true,
      data: {
        document: {
          ...shaped,
          studentName,
          studentRegNo,
        },
        versions: meta.versions.map(publicVersionShape),
        reviewHistory: meta.reviewHistory,
        comments: isStaff ? meta.comments : meta.comments.filter((c) => !c.isInternal),
        auditLogs: isStaff ? meta.auditLogs : [],
        allowedActions: {
          canApprove: canReview,
          canRequestChanges: canReview,
          canReject: canReview,
          canComment: true,
          canAddInternalNote: isStaff,
          canUploadCorrection: !isStaff && shaped.status === 'CHANGES_REQUESTED',
        },
      },
    });
  } catch (err) {
    console.error('Document detail fetch error:', err);
    res.status(500).json({ success: false, error: 'Unable to load document details.' });
  }
});

router.post('/documents/:documentId/comments', requireAuth, async (req: Request, res: Response) => {
  try {
    const documentId = String(req.params.documentId);
    const body = String(req.body?.body ?? '').trim();
    const requestedInternal = Boolean(req.body?.isInternal);

    if (body.length < 2 || body.length > 1000) {
      res.status(400).json({ success: false, error: 'Comment must be between 2 and 1,000 characters.' });
      return;
    }

    const isStaff = canManageAdmissions(req);
    const studentCtx = isStaff ? null : await resolveStudentContext(req);
    if (!isStaff && !studentCtx) {
      res.status(403).json({ success: false, error: 'Unauthorized to comment on this document.' });
      return;
    }

    let ownerAppId = '';
    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      const [doc] = await db
        .select({ id: admissionDocuments.id, applicationId: admissionDocuments.applicationId })
        .from(admissionDocuments)
        .where(eq(admissionDocuments.id, documentId))
        .limit(1);
      if (!doc) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }
      ownerAppId = doc.applicationId;
    } else {
      const doc = getMemoryDocs().find((d) => d.id === documentId);
      if (!doc) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }
      ownerAppId = doc.applicationId;
    }

    if (!isStaff && studentCtx) {
      const allowedAppIds = new Set(
        [studentCtx.applicationId, `stu-onb-${studentCtx.studentId}`].filter(Boolean)
      );
      if (!allowedAppIds.has(ownerAppId)) {
        res.status(403).json({ success: false, error: 'You do not have access to this document.' });
        return;
      }
    }

    const isInternal = isStaff ? requestedInternal : false;
    const authorId = isStaff
      ? req.staffUser!.id
      : String(req.portalUser?.pgUserId ?? studentCtx!.studentId);
    const authorName = isStaff ? req.staffUser!.fullName : studentCtx!.fullName;
    const authorRole = isStaff ? req.staffUser!.role : 'STUDENT';

    const meta = getOrCreateDocMeta(documentId);
    const entry: OnboardingCommentEntry = {
      id: `ocmt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      authorId,
      authorName,
      authorRole,
      body,
      isInternal,
      createdAt: new Date().toISOString(),
    };
    meta.comments.push(entry);
    appendMetaAudit(
      meta,
      authorName,
      authorRole,
      isInternal ? 'INTERNAL_NOTE_ADDED' : 'COMMENT_ADDED',
      isInternal ? 'Added internal staff note.' : `Added comment: "${body.slice(0, 80)}"`
    );
    saveDb(getDb());

    res.status(201).json({ success: true, data: entry });
  } catch (err) {
    console.error('Document comment error:', err);
    res.status(500).json({ success: false, error: 'Unable to save comment.' });
  }
});

// ============================================================================
// SECURE PRIVATE PREVIEW / DOWNLOAD (HMAC-SIGNED SHORT-LIVED TOKEN)
// ============================================================================

router.get('/documents/:documentId/preview-token', requireAuth, async (req: Request, res: Response) => {
  try {
    const documentId = String(req.params.documentId);
    const versionParam = req.query.version !== undefined ? Number(req.query.version) : undefined;
    const requestedVersion =
      versionParam !== undefined && Number.isInteger(versionParam) && versionParam > 0
        ? versionParam
        : undefined;

    const isStaff = canManageAdmissions(req);
    const studentCtx = isStaff ? null : await resolveStudentContext(req);

    if (!isStaff && !studentCtx) {
      res.status(403).json({ success: false, error: 'Unauthorized to access this document.' });
      return;
    }

    let ownerAppId: string | null = null;
    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      const [doc] = await db
        .select({ id: admissionDocuments.id, applicationId: admissionDocuments.applicationId })
        .from(admissionDocuments)
        .where(eq(admissionDocuments.id, documentId))
        .limit(1);
      if (!doc) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }
      ownerAppId = doc.applicationId;
    } else {
      const doc = getMemoryDocs().find((d) => d.id === documentId);
      if (!doc) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }
      ownerAppId = doc.applicationId;
    }

    if (!isStaff && studentCtx) {
      const allowedAppIds = new Set(
        [studentCtx.applicationId, `stu-onb-${studentCtx.studentId}`].filter(Boolean)
      );
      if (!ownerAppId || !allowedAppIds.has(ownerAppId)) {
        res.status(403).json({ success: false, error: 'You do not have access to this document.' });
        return;
      }
    }

    const userId = req.staffUser?.id ?? String(req.portalUser?.pgUserId ?? studentCtx?.studentId ?? '');
    const { token, expiresAt } = signDownloadToken(
      { docId: documentId, userId, version: requestedVersion },
      300
    );

    res.json({
      success: true,
      data: {
        previewUrl: `/api/admissions/onboarding/documents/${encodeURIComponent(documentId)}/file?token=${encodeURIComponent(token)}`,
        downloadUrl: `/api/admissions/onboarding/documents/${encodeURIComponent(documentId)}/file?token=${encodeURIComponent(token)}&download=1`,
        expiresAt,
        version: requestedVersion,
      },
    });
  } catch (err) {
    console.error('Preview token error:', err);
    res.status(500).json({ success: false, error: 'Unable to generate secure preview link.' });
  }
});

router.get('/documents/:documentId/file', async (req: Request, res: Response) => {
  try {
    const documentId = String(req.params.documentId);
    const token = String(req.query.token ?? '');
    const verified = verifyDownloadToken(token);
    if (!verified || verified.docId !== documentId) {
      res.status(403).json({ success: false, error: 'Preview link is invalid or expired.' });
      return;
    }

    let fileName = 'document.pdf';
    let mimeType = 'application/pdf';
    let storedValue = '';

    // Check if token specifically asks for a historical version
    if (verified.version) {
      const meta = getDocMetaMap()[documentId];
      const matchVer = meta?.versions.find((v) => v.versionNumber === verified.version);
      if (matchVer && matchVer.storageMarker) {
        fileName = matchVer.fileName;
        mimeType = matchVer.mimeType || 'application/pdf';
        storedValue = matchVer.storageMarker;
      }
    }

    if (!storedValue) {
      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const [doc] = await db
          .select()
          .from(admissionDocuments)
          .where(eq(admissionDocuments.id, documentId))
          .limit(1);
        if (!doc) {
          res.status(404).json({ success: false, error: 'Document not found.' });
          return;
        }
        fileName = doc.fileName;
        mimeType = doc.mimeType || 'application/pdf';
        storedValue = doc.fileContentBase64 || '';
      } else {
        const doc = getMemoryDocs().find((d) => d.id === documentId);
        if (!doc) {
          res.status(404).json({ success: false, error: 'Document not found.' });
          return;
        }
        fileName = doc.fileName;
        mimeType = doc.mimeType || 'application/pdf';
        storedValue = doc.storageMarker;
      }
    }

    let buffer: Buffer | null = null;
    if (storedValue.startsWith(DMS_MARKER_PREFIX)) {
      const relPath = storedValue.slice(DMS_MARKER_PREFIX.length);
      buffer = readPrivateDocumentFile(relPath);
    } else if (storedValue) {
      buffer = Buffer.from(storedValue, 'base64');
    }

    if (!buffer) {
      res.status(404).json({ success: false, error: 'Stored document content is unavailable.' });
      return;
    }

    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buffer);
  } catch (err) {
    console.error('Private document stream error:', err);
    res.status(500).json({ success: false, error: 'Unable to stream document.' });
  }
});

// ============================================================================
// ADMISSIONS OFFICER DOCUMENT VERIFICATION QUEUE
// ============================================================================

// GET /api/admissions/onboarding/verification-queue
router.get(
  '/verification-queue',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q ?? '').trim().toLowerCase();
      const statusFilter = String(req.query.status ?? 'ALL').trim().toUpperCase();

      interface QueueItem {
        applicationId: string;
        applicationNumber: string;
        studentRegNo: string | null;
        studentName: string;
        email: string;
        programmeName: string;
        intakeName: string;
        summary: ReturnType<typeof computeVerificationSummary>;
        documents: Array<ReturnType<typeof publicDocShape>>;
      }

      const items: QueueItem[] = [];

      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const allDocs = await db
          .select()
          .from(admissionDocuments)
          .orderBy(desc(admissionDocuments.updatedAt));

        const grouped = new Map<string, typeof allDocs>();
        for (const doc of allDocs) {
          const list = grouped.get(doc.applicationId) ?? [];
          list.push(doc);
          grouped.set(doc.applicationId, list);
        }

        if (grouped.size > 0) {
          const apps = await db.select().from(admissionsApplications);
          const appMap = new Map(apps.map((a) => [a.id, a]));

          for (const [applicationId, docs] of grouped.entries()) {
            const app = appMap.get(applicationId);
            const publicDocs = docs.map((d) => publicDocShape(d));
            items.push({
              applicationId,
              applicationNumber: app?.applicationNumber ?? applicationId,
              studentRegNo: app?.generatedStudentRegNo ?? null,
              studentName: app?.applicantName ?? docs[0]?.uploadedByName ?? 'Unknown Applicant',
              email: app?.email ?? '',
              programmeName: app?.programmeName ?? '',
              intakeName: app?.intakeName ?? '',
              summary: computeVerificationSummary(publicDocs),
              documents: publicDocs,
            });
          }
        }
      } else {
        const docs = getMemoryDocs();
        const store = getDb();
        const grouped = new Map<string, MemoryOnboardingDoc[]>();
        for (const doc of docs) {
          const list = grouped.get(doc.applicationId) ?? [];
          list.push(doc);
          grouped.set(doc.applicationId, list);
        }
        for (const [applicationId, groupDocs] of grouped.entries()) {
          const app = store.admissionApplications.find((a) => a.id === applicationId);
          const publicDocs = groupDocs.map((d) => publicDocShape(d));
          items.push({
            applicationId,
            applicationNumber: app?.applicationNumber ?? applicationId,
            studentRegNo: app?.generatedStudentRegNo ?? groupDocs[0]?.studentRegNo ?? null,
            studentName: app?.applicantName ?? groupDocs[0]?.studentName ?? 'Unknown Student',
            email: app?.email ?? '',
            programmeName: app?.programmeName ?? '',
            intakeName: app?.intakeName ?? '',
            summary: computeVerificationSummary(publicDocs),
            documents: publicDocs,
          });
        }
      }

      const filtered = items.filter((item) => {
        if (statusFilter !== 'ALL' && item.summary.overallStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          item.studentName.toLowerCase().includes(q) ||
          item.applicationNumber.toLowerCase().includes(q) ||
          (item.studentRegNo ?? '').toLowerCase().includes(q) ||
          item.email.toLowerCase().includes(q)
        );
      });

      const stats = {
        total: items.length,
        pending: items.filter((i) => i.summary.overallStatus === 'PENDING').length,
        underReview: items.filter((i) => i.summary.overallStatus === 'UNDER_REVIEW').length,
        correctionsRequested: items.filter((i) => i.summary.overallStatus === 'CHANGES_REQUESTED').length,
        verified: items.filter((i) => i.summary.overallStatus === 'VERIFIED').length,
        rejected: items.filter((i) => i.summary.overallStatus === 'REJECTED').length,
      };

      res.json({ success: true, data: { items: filtered, stats, catalog: ONBOARDING_DOCUMENT_CATALOG } });
    } catch (err) {
      console.error('Verification queue error:', err);
      res.status(500).json({ success: false, error: 'Unable to load document verification queue.' });
    }
  }
);

async function handleReviewDecision(req: Request, res: Response): Promise<void> {
  try {
    const documentId = String(req.params.documentId);
    const { status, reason } = normalizeReviewDecisionInput(
      req.body as Record<string, unknown> | undefined
    );

    if (!status) {
      res.status(400).json({
        success: false,
        error: 'Status must be UNDER_REVIEW, VERIFIED, CHANGES_REQUESTED, or REJECTED.',
      });
      return;
    }

    if ((status === 'CHANGES_REQUESTED' || status === 'REJECTED') && reason.length < 5) {
      res.status(400).json({
        success: false,
        error:
          status === 'CHANGES_REQUESTED'
            ? 'Provide a correction reason of at least 5 characters so the student knows what to fix.'
            : 'Provide a rejection reason of at least 5 characters.',
      });
      return;
    }

    const metaExisting = getDocMetaMap()[documentId];
    const scanCheck = assertDocumentCanBeReviewed(metaExisting?.scanStatus);
    if (!scanCheck.ok) {
      res.status(scanCheck.statusCode).json({ success: false, error: scanCheck.error });
      return;
    }

    const reviewerId = req.staffUser!.id;
    const reviewerName = req.staffUser!.fullName;
    const reviewerRole = req.staffUser!.role;
    const now = new Date();
    const nowIso = now.toISOString();

    const feedbackToStore =
      status === 'CHANGES_REQUESTED' || status === 'REJECTED' ? reason : null;

    if (isPostgresConfigured()) {
      await ensurePostgresSeeded();
      const [updated] = await db
        .update(admissionDocuments)
        .set({
          status,
          rejectionReason: feedbackToStore,
          verifiedById: reviewerId,
          verifiedByName: reviewerName,
          verifiedAt: status === 'VERIFIED' ? now : null,
          updatedAt: now,
        })
        .where(eq(admissionDocuments.id, documentId))
        .returning();

      if (!updated) {
        res.status(404).json({ success: false, error: 'Document not found.' });
        return;
      }

      const meta = getOrCreateDocMeta(updated.id, {
        fileName: updated.fileName,
        mimeType: updated.mimeType,
        fileSizeBytes: updated.fileSizeBytes,
        storageMarker: updated.fileContentBase64,
        uploadedById: updated.uploadedById,
        uploadedByName: updated.uploadedByName,
        uploadedAt: updated.uploadedAt,
      });
      meta.reviewHistory.unshift({
        id: `orev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        status,
        action:
          status === 'CHANGES_REQUESTED'
            ? 'CORRECTION_REQUESTED'
            : status === 'REJECTED'
            ? 'REJECTED_FINAL'
            : status,
        comment: reason || null,
        reviewerId,
        reviewerName,
        reviewerRole,
        decidedAt: nowIso,
      });
      appendMetaAudit(
        meta,
        reviewerName,
        reviewerRole,
        `DOCUMENT_${status}`,
        reason
          ? `${status} document: "${reason}"`
          : `Marked document as ${status}.`
      );

      const siblingDocs = await db
        .select()
        .from(admissionDocuments)
        .where(eq(admissionDocuments.applicationId, updated.applicationId));
      const summary = computeVerificationSummary(siblingDocs);

      const [app] = await db
        .select()
        .from(admissionsApplications)
        .where(eq(admissionsApplications.id, updated.applicationId))
        .limit(1);

      if (app) {
        await db
          .update(admissionsApplications)
          .set({
            missingDocumentsNote:
              status === 'CHANGES_REQUESTED' || status === 'REJECTED'
                ? `${updated.documentType}: ${reason}`
                : summary.overallStatus === 'VERIFIED'
                ? null
                : app.missingDocumentsNote,
            updatedAt: now,
          })
          .where(eq(admissionsApplications.id, app.id));

        if (app.linkedStudentId && summary.overallStatus === 'VERIFIED') {
          await db
            .update(studentProfiles)
            .set({ profileCompleted: true, updatedAt: now })
            .where(eq(studentProfiles.id, app.linkedStudentId));
        }
      }

      const store = getDb();
      appendStaffAuditLog(store, {
        actorId: reviewerId,
        actorName: reviewerName,
        actorRole: reviewerRole,
        action: `ADMISSION_DOCUMENT_${status}`,
        description: `${status} admission document ${updated.documentType} (${updated.fileName}).`,
        campusId: req.staffUser!.campusId,
      });
      saveDb(store);

      let notification: AdmissionNotificationResult = { created: false };
      try {
        notification = await notifyAdmissionDocumentReview({
          documentId: updated.id,
          applicationId: updated.applicationId,
          studentProfileId: app?.linkedStudentId ?? null,
          studentEmail: app?.email ?? null,
          documentTitle: DOCUMENT_LABEL_MAP.get(updated.documentType) ?? updated.documentType,
          registrationNumber: app?.generatedStudentRegNo ?? null,
          action: status,
          comment: reason || null,
          reviewerName,
        });
      } catch {
        notification = { created: false, skipped: true, reason: 'DELIVERY_ERROR' };
      }

      res.json({
        success: true,
        data: { document: publicDocShape(updated), summary, notification },
      });
      return;
    }

    // Local store fallback
    const docs = getMemoryDocs();
    const target = docs.find((d) => d.id === documentId);
    if (!target) {
      res.status(404).json({ success: false, error: 'Document not found.' });
      return;
    }

    const memScanCheck = assertDocumentCanBeReviewed(metaExisting?.scanStatus ?? target.scanStatus);
    if (!memScanCheck.ok) {
      res.status(memScanCheck.statusCode).json({ success: false, error: memScanCheck.error });
      return;
    }

    target.status = status;
    target.rejectionReason = feedbackToStore;
    target.verifiedById = reviewerId;
    target.verifiedByName = reviewerName;
    target.verifiedAt = status === 'VERIFIED' ? nowIso : null;
    target.updatedAt = nowIso;

    const meta = getOrCreateDocMeta(target.id, {
      fileName: target.fileName,
      mimeType: target.mimeType,
      fileSizeBytes: target.fileSizeBytes,
      storageMarker: target.storageMarker,
      uploadedById: target.uploadedById,
      uploadedByName: target.uploadedByName,
      uploadedAt: target.uploadedAt,
      version: target.version,
      scanStatus: target.scanStatus,
      checksumSha256: target.checksumSha256,
    });
    meta.reviewHistory.unshift({
      id: `orev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      status,
      action:
        status === 'CHANGES_REQUESTED'
          ? 'CORRECTION_REQUESTED'
          : status === 'REJECTED'
          ? 'REJECTED_FINAL'
          : status,
      comment: reason || null,
      reviewerId,
      reviewerName,
      reviewerRole,
      decidedAt: nowIso,
    });
    appendMetaAudit(
      meta,
      reviewerName,
      reviewerRole,
      `DOCUMENT_${status}`,
      reason ? `${status} document: "${reason}"` : `Marked document as ${status}.`
    );

    const siblings = docs.filter((d) => d.applicationId === target.applicationId);
    const summary = computeVerificationSummary(siblings);

    const store = getDb();
    appendStaffAuditLog(store, {
      actorId: reviewerId,
      actorName: reviewerName,
      actorRole: reviewerRole,
      action: `ADMISSION_DOCUMENT_${status}`,
      description: `${status} admission document ${target.documentType} (${target.fileName}).`,
      campusId: req.staffUser!.campusId,
    });
    saveDb(store);

    const notification: AdmissionNotificationResult = await notifyAdmissionDocumentReview({
      documentId: target.id,
      applicationId: target.applicationId,
      documentTitle: DOCUMENT_LABEL_MAP.get(target.documentType) ?? target.documentType,
      registrationNumber: target.studentRegNo ?? null,
      action: status,
      comment: reason || null,
      reviewerName,
    });

    res.json({
      success: true,
      data: { document: publicDocShape(target), summary, notification },
    });
  } catch (err) {
    console.error('Document review error:', err);
    res.status(500).json({ success: false, error: 'Unable to update document review status.' });
  }
}

router.patch(
  '/documents/:documentId/review',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  handleReviewDecision
);
router.post(
  '/documents/:documentId/review',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  handleReviewDecision
);

export default router;
