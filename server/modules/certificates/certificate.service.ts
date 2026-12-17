import fs from 'node:fs/promises';
import path from 'node:path';
import { desc, eq, sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  certificateAuditLogs,
  certificateNumberSequences,
  certificateRecords,
} from '../../../src/db/schema.ts';
import {
  assertCertificateTransition,
  isCertificateDownloadable,
} from '../../../src/modules/certification/certificates/certificate.lifecycle.ts';
import {
  DEFAULT_INSTITUTION_CODE,
  formatCertificateNumber,
  sanitizeProgrammeCode,
} from '../../../src/modules/certification/certificates/certificate.numbering.ts';
import {
  computeDocumentSha256,
  generateVerificationToken,
  hashVerificationToken,
  isValidVerificationTokenSyntax,
} from '../../../src/modules/certification/certificates/certificate.security.ts';
import {
  VALID_CERTIFICATE_TYPES,
  type CertificateAuditLog,
  type CertificateRecord,
  type CertificateStatus,
  type CertificateType,
  type PublicCertificateVerificationResult,
} from '../../../src/modules/certification/certificates/certificate.types.ts';
import { evaluatePublicCertificateVerification } from '../../../src/modules/certification/certificates/certificate.verification.ts';
import { CERTIFICATE_PERMISSIONS } from '../../../src/modules/college-events/graduation/graduation.permissions.ts';
import { EventApiError } from '../college-events/events.api.errors.ts';
import type { EventAuthenticatedUser } from '../college-events/events.api.types.ts';
import { hasEventPermission } from '../college-events/events.auth.adapter.ts';
import {
  assertValidUuid,
  dispatchPortalNotification,
  isValidUuid,
  resolveConfinedStoragePath,
} from '../college-events/portalNotificationBridge.ts';
import { generateCertificatePdf } from './certificate.pdf.ts';

const CERT_STORAGE_DIR = path.resolve(
  process.cwd(),
  '.data',
  'secure-credentials',
  'certificates'
);

function mapCertificate(row: typeof certificateRecords.$inferSelect): CertificateRecord {
  return {
    id: row.id,
    certificateNumber: row.certificateNumber,
    studentId: row.studentId,
    qualificationId: row.qualificationId,
    awardingBodyId: row.awardingBodyId,
    graduationEventId: row.graduationEventId,
    replacedFromId: row.replacedFromId,
    templateId: row.templateId,
    certificateType: row.certificateType as CertificateType,
    status: row.status as CertificateStatus,
    studentName: row.studentName,
    qualificationName: row.qualificationName,
    awardingBodyName: row.awardingBodyName,
    awardClassification: row.awardClassification,
    programmeCode: row.programmeCode,
    issueDate: row.issueDate ? row.issueDate.toISOString() : null,
    completionDate: row.completionDate ? row.completionDate.toISOString() : null,
    documentStorageKey: row.documentStorageKey,
    documentHash: row.documentHash,
    approvedBy: row.approvedBy,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    issuedBy: row.issuedBy,
    issuedAt: row.issuedAt ? row.issuedAt.toISOString() : null,
    revokedBy: row.revokedBy,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    revocationReason: row.revocationReason,
    correctionNote: row.correctionNote,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    hasVerificationToken: Boolean(row.verificationTokenHash),
  };
}

function mapAudit(row: typeof certificateAuditLogs.$inferSelect): CertificateAuditLog {
  return {
    id: row.id,
    certificateId: row.certificateId,
    action: row.action,
    previousStatus: row.previousStatus,
    newStatus: row.newStatus,
    actorUid: row.actorUid,
    reason: row.reason,
    documentHash: row.documentHash,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt.toISOString(),
  };
}

async function allocateNextCertificateNumber(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  academicYear: number,
  programmeCode: string,
  institutionCode: string = DEFAULT_INSTITUTION_CODE
): Promise<string> {
  const cleanProg = sanitizeProgrammeCode(programmeCode);
  const year = Math.min(2099, Math.max(2000, Math.floor(academicYear)));

  const [seqRow] = await tx
    .insert(certificateNumberSequences)
    .values({
      institutionCode,
      academicYear: year,
      programmeCode: cleanProg,
      lastSequence: 1,
    })
    .onConflictDoUpdate({
      target: [
        certificateNumberSequences.institutionCode,
        certificateNumberSequences.academicYear,
        certificateNumberSequences.programmeCode,
      ],
      set: {
        lastSequence: sql`${certificateNumberSequences.lastSequence} + 1`,
        updatedAt: new Date(),
      },
    })
    .returning({ lastSequence: certificateNumberSequences.lastSequence });

  return formatCertificateNumber({
    institutionCode,
    academicYear: year,
    programmeCode: cleanProg,
    sequence: Number(seqRow.lastSequence),
  });
}

async function writePdfConfined(storageKey: string, buffer: Buffer): Promise<void> {
  await fs.mkdir(CERT_STORAGE_DIR, { recursive: true, mode: 0o700 });
  const target = resolveConfinedStoragePath(CERT_STORAGE_DIR, storageKey);
  await fs.writeFile(target, buffer, { mode: 0o600 });
}

export const certificateService = {
  async listMyCertificates(actor: EventAuthenticatedUser): Promise<CertificateRecord[]> {
    if (!isPostgresConfigured()) return [];
    const rows = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.studentId, actor.uid))
      .orderBy(desc(certificateRecords.createdAt));
    return rows.map(mapCertificate);
  },

  async listAllCertificates(statusFilter?: string): Promise<CertificateRecord[]> {
    if (!isPostgresConfigured()) return [];
    const rows = await db
      .select()
      .from(certificateRecords)
      .orderBy(desc(certificateRecords.updatedAt))
      .limit(200);
    const filtered = statusFilter && statusFilter !== 'ALL'
      ? rows.filter((r) => r.status === statusFilter.toUpperCase())
      : rows;
    return filtered.map(mapCertificate);
  },

  async getCertificateDetail(
    id: string,
    actor: EventAuthenticatedUser
  ): Promise<{ certificate: CertificateRecord; auditLogs: CertificateAuditLog[] }> {
    const validId = assertValidUuid(id, 'certificate ID');
    const [row] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!row) {
      throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate record not found.');
    }
    const isOwner = row.studentId === actor.uid;
    const isStaff = hasEventPermission(actor, CERTIFICATE_PERMISSIONS.VIEW);
    if (!isOwner && !isStaff) {
      throw new EventApiError(403, 'PERMISSION_DENIED', 'You are not authorised to view this certificate.');
    }

    const audits = isStaff
      ? await db
          .select()
          .from(certificateAuditLogs)
          .where(eq(certificateAuditLogs.certificateId, validId))
          .orderBy(desc(certificateAuditLogs.createdAt))
      : [];

    return {
      certificate: mapCertificate(row),
      auditLogs: audits.map(mapAudit),
    };
  },

  async createCertificate(
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<CertificateRecord> {
    const studentId = String(raw.studentId ?? '').trim();
    const studentName = String(raw.studentName ?? '').trim();
    const qualificationId = String(raw.qualificationId ?? '').trim() || 'qual-general';
    const qualificationName = String(raw.qualificationName ?? '').trim();
    const certificateType = String(raw.certificateType ?? 'DIPLOMA')
      .trim()
      .toUpperCase() as CertificateType;
    const programmeCode = sanitizeProgrammeCode(String(raw.programmeCode ?? 'GEN'));
    const templateId = String(raw.templateId ?? 'tpl-hitech-diploma-a4').trim() || 'tpl-hitech-diploma-a4';
    const academicYear = Number(raw.academicYear ?? new Date().getUTCFullYear()) || new Date().getUTCFullYear();

    if (!studentId || studentId.length > 100) {
      throw new EventApiError(400, 'INVALID_STUDENT_ID', 'Student ID is required.');
    }
    if (studentName.length < 2 || studentName.length > 250) {
      throw new EventApiError(400, 'INVALID_STUDENT_NAME', 'Student full name is required.');
    }
    if (qualificationName.length < 2 || qualificationName.length > 250) {
      throw new EventApiError(400, 'INVALID_QUALIFICATION', 'Qualification name is required.');
    }
    if (!VALID_CERTIFICATE_TYPES.includes(certificateType)) {
      throw new EventApiError(400, 'INVALID_CERTIFICATE_TYPE', 'Unsupported certificate type.');
    }

    const graduationEventId =
      raw.graduationEventId && isValidUuid(raw.graduationEventId)
        ? String(raw.graduationEventId).trim()
        : null;

    let completionDate: Date | null = null;
    if (raw.completionDate) {
      const parsed = Date.parse(String(raw.completionDate));
      if (Number.isFinite(parsed)) completionDate = new Date(parsed);
    }

    const created = await db.transaction(async (tx) => {
      const certificateNumber = await allocateNextCertificateNumber(tx, academicYear, programmeCode);
      const [row] = await tx
        .insert(certificateRecords)
        .values({
          certificateNumber,
          studentId,
          qualificationId: qualificationId.slice(0, 100),
          awardingBodyId: raw.awardingBodyId ? String(raw.awardingBodyId).trim().slice(0, 100) : null,
          graduationEventId,
          templateId: templateId.slice(0, 100),
          certificateType,
          status: 'DRAFT',
          studentName,
          qualificationName,
          awardingBodyName: raw.awardingBodyName
            ? String(raw.awardingBodyName).trim().slice(0, 200)
            : 'HIGHTECH COLLEGE',
          awardClassification: raw.awardClassification
            ? String(raw.awardClassification).trim().slice(0, 100)
            : null,
          programmeCode,
          completionDate,
          createdBy: actor.uid,
        })
        .returning();

      await tx.insert(certificateAuditLogs).values({
        certificateId: row.id,
        action: 'CERTIFICATE_CREATED',
        previousStatus: null,
        newStatus: 'DRAFT',
        actorUid: actor.uid,
        metadata: { certificateNumber, programmeCode, certificateType },
      });

      return row;
    });

    return mapCertificate(created);
  },

  async submitForApproval(id: string, actor: EventAuthenticatedUser): Promise<CertificateRecord> {
    const validId = assertValidUuid(id, 'certificate ID');
    const [existing] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found.');

    const tr = assertCertificateTransition(existing.status as CertificateStatus, 'PENDING_APPROVAL');
    if (!tr.ok) throw new EventApiError(409, 'INVALID_TRANSITION', tr.message);

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(certificateRecords)
        .set({ status: 'PENDING_APPROVAL', updatedAt: new Date() })
        .where(eq(certificateRecords.id, validId))
        .returning();
      await tx.insert(certificateAuditLogs).values({
        certificateId: validId,
        action: 'CERTIFICATE_SUBMITTED',
        previousStatus: existing.status,
        newStatus: 'PENDING_APPROVAL',
        actorUid: actor.uid,
      });
      return rows;
    });
    return mapCertificate(updated);
  },

  async approveCertificate(
    id: string,
    reason: string | undefined,
    actor: EventAuthenticatedUser
  ): Promise<CertificateRecord> {
    const validId = assertValidUuid(id, 'certificate ID');
    const [existing] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found.');

    const tr = assertCertificateTransition(existing.status as CertificateStatus, 'APPROVED');
    if (!tr.ok) throw new EventApiError(409, 'INVALID_TRANSITION', tr.message);

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(certificateRecords)
        .set({
          status: 'APPROVED',
          approvedBy: actor.uid,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(certificateRecords.id, validId))
        .returning();
      await tx.insert(certificateAuditLogs).values({
        certificateId: validId,
        action: 'CERTIFICATE_APPROVED',
        previousStatus: existing.status,
        newStatus: 'APPROVED',
        actorUid: actor.uid,
        reason: reason?.trim().slice(0, 500) || null,
      });
      return rows;
    });
    return mapCertificate(updated);
  },

  async generateCertificate(
    id: string,
    baseUrl: string,
    actor: EventAuthenticatedUser
  ): Promise<CertificateRecord> {
    const validId = assertValidUuid(id, 'certificate ID');
    const [existing] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found.');

    const tr = assertCertificateTransition(existing.status as CertificateStatus, 'GENERATED');
    if (!tr.ok) throw new EventApiError(409, 'INVALID_TRANSITION', tr.message);

    // Generated PDF is NOT automatically issued; preview QR does not mint a live verification token.
    const { buffer, documentHash } = await generateCertificatePdf({
      certificateNumber: existing.certificateNumber,
      certificateType: existing.certificateType as CertificateType,
      templateId: existing.templateId,
      studentName: existing.studentName,
      qualificationName: existing.qualificationName,
      awardingBodyName: existing.awardingBodyName,
      awardClassification: existing.awardClassification,
      completionDate: existing.completionDate,
      issueDate: null,
      verificationUrl: `${baseUrl}/verify-certificate/pending-release`,
      isDraftPreview: true,
    });

    const storageKey = `${existing.id}-preview.pdf`;
    await writePdfConfined(storageKey, buffer);

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(certificateRecords)
        .set({
          status: 'GENERATED',
          documentStorageKey: storageKey,
          documentHash,
          updatedAt: new Date(),
        })
        .where(eq(certificateRecords.id, validId))
        .returning();
      await tx.insert(certificateAuditLogs).values({
        certificateId: validId,
        action: 'CERTIFICATE_GENERATED',
        previousStatus: existing.status,
        newStatus: 'GENERATED',
        actorUid: actor.uid,
        documentHash,
      });
      return rows;
    });
    return mapCertificate(updated);
  },

  async issueCertificate(
    id: string,
    baseUrl: string,
    actor: EventAuthenticatedUser
  ): Promise<CertificateRecord> {
    const validId = assertValidUuid(id, 'certificate ID');
    const [existing] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found.');

    const tr = assertCertificateTransition(existing.status as CertificateStatus, 'ISSUED');
    if (!tr.ok) throw new EventApiError(409, 'INVALID_TRANSITION', tr.message);

    const issuedAt = new Date();
    const { rawToken, tokenHash } = generateVerificationToken();
    const verificationUrl = `${baseUrl}/verify-certificate/${rawToken}`;

    const { buffer, documentHash } = await generateCertificatePdf({
      certificateNumber: existing.certificateNumber,
      certificateType: existing.certificateType as CertificateType,
      templateId: existing.templateId,
      studentName: existing.studentName,
      qualificationName: existing.qualificationName,
      awardingBodyName: existing.awardingBodyName,
      awardClassification: existing.awardClassification,
      completionDate: existing.completionDate,
      issueDate: issuedAt,
      verificationUrl,
      isDraftPreview: false,
    });

    const storageKey = `${existing.id}-issued.pdf`;
    await writePdfConfined(storageKey, buffer);

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(certificateRecords)
        .set({
          status: 'ISSUED',
          issueDate: issuedAt,
          issuedAt,
          issuedBy: actor.uid,
          documentStorageKey: storageKey,
          documentHash,
          verificationTokenHash: tokenHash,
          updatedAt: issuedAt,
        })
        .where(eq(certificateRecords.id, validId))
        .returning();

      // NEVER store rawToken in audit metadata or logs
      await tx.insert(certificateAuditLogs).values({
        certificateId: validId,
        action: 'CERTIFICATE_ISSUED',
        previousStatus: existing.status,
        newStatus: 'ISSUED',
        actorUid: actor.uid,
        documentHash,
        metadata: { issuedAt: issuedAt.toISOString(), certificateNumber: existing.certificateNumber },
      });

      return rows;
    });

    await dispatchPortalNotification({
      recipientUid: updated.studentId,
      category: 'DOCUMENT',
      priority: 'HIGH',
      title: 'Official Certificate Issued',
      message: `Your certificate (${updated.certificateNumber}) for ${updated.qualificationName} has been officially issued and is ready for download.`,
      actionUrl: '/portal/student/certificates',
      senderName: 'HIGHTECH Academic Registry',
      metadata: { certificateId: updated.id, certificateNumber: updated.certificateNumber },
    });

    return {
      ...mapCertificate(updated),
      verificationUrl,
    };
  },

  async revokeCertificate(
    id: string,
    reasonRaw: string,
    actor: EventAuthenticatedUser
  ): Promise<CertificateRecord> {
    const validId = assertValidUuid(id, 'certificate ID');
    const reason = String(reasonRaw ?? '').trim();
    if (reason.length < 5) {
      throw new EventApiError(400, 'REASON_REQUIRED', 'A revocation reason of at least 5 characters is required.');
    }

    const [existing] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found.');

    const tr = assertCertificateTransition(existing.status as CertificateStatus, 'REVOKED');
    if (!tr.ok) throw new EventApiError(409, 'INVALID_TRANSITION', tr.message);

    const now = new Date();
    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(certificateRecords)
        .set({
          status: 'REVOKED',
          revokedBy: actor.uid,
          revokedAt: now,
          revocationReason: reason.slice(0, 1000),
          updatedAt: now,
        })
        .where(eq(certificateRecords.id, validId))
        .returning();
      await tx.insert(certificateAuditLogs).values({
        certificateId: validId,
        action: 'CERTIFICATE_REVOKED',
        previousStatus: existing.status,
        newStatus: 'REVOKED',
        actorUid: actor.uid,
        reason: reason.slice(0, 1000),
      });
      return rows;
    });

    await dispatchPortalNotification({
      recipientUid: updated.studentId,
      category: 'DOCUMENT',
      priority: 'HIGH',
      title: 'Certificate Revoked',
      message: `Certificate ${updated.certificateNumber} has been revoked by the Academic Registrar. Please review your Certificates portal.`,
      actionUrl: '/portal/student/certificates',
      senderName: 'HIGHTECH Academic Registry',
    });

    return mapCertificate(updated);
  },

  async replaceCertificate(
    id: string,
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<{ original: CertificateRecord; replacement: CertificateRecord }> {
    const validId = assertValidUuid(id, 'certificate ID');
    const reason = String(raw.reason ?? '').trim();
    if (reason.length < 5) {
      throw new EventApiError(400, 'REASON_REQUIRED', 'A replacement reason of at least 5 characters is required.');
    }

    const [existing] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found.');

    const nextOldStatus: CertificateStatus =
      existing.status === 'ISSUED' ? 'SUPERSEDED' : 'REPLACED';
    const tr = assertCertificateTransition(existing.status as CertificateStatus, nextOldStatus);
    if (!tr.ok) throw new EventApiError(409, 'INVALID_TRANSITION', tr.message);

    const academicYear = new Date().getUTCFullYear();
    const result = await db.transaction(async (tx) => {
      const [oldUpdated] = await tx
        .update(certificateRecords)
        .set({
          status: nextOldStatus,
          revocationReason: existing.revocationReason || reason.slice(0, 1000),
          updatedAt: new Date(),
        })
        .where(eq(certificateRecords.id, validId))
        .returning();

      const newNumber = await allocateNextCertificateNumber(tx, academicYear, existing.programmeCode);
      const [replacement] = await tx
        .insert(certificateRecords)
        .values({
          certificateNumber: newNumber,
          studentId: existing.studentId,
          qualificationId: existing.qualificationId,
          awardingBodyId: existing.awardingBodyId,
          graduationEventId: existing.graduationEventId,
          replacedFromId: existing.id,
          templateId: existing.templateId,
          certificateType: existing.certificateType,
          status: 'DRAFT',
          studentName: raw.studentName
            ? String(raw.studentName).trim().slice(0, 250)
            : existing.studentName,
          qualificationName: raw.qualificationName
            ? String(raw.qualificationName).trim().slice(0, 250)
            : existing.qualificationName,
          awardingBodyName: existing.awardingBodyName,
          awardClassification: raw.awardClassification !== undefined
            ? raw.awardClassification
              ? String(raw.awardClassification).trim().slice(0, 100)
              : null
            : existing.awardClassification,
          programmeCode: existing.programmeCode,
          completionDate: existing.completionDate,
          correctionNote: reason.slice(0, 1000),
          createdBy: actor.uid,
        })
        .returning();

      await tx.insert(certificateAuditLogs).values([
        {
          certificateId: existing.id,
          action: 'CERTIFICATE_SUPERSEDED',
          previousStatus: existing.status,
          newStatus: nextOldStatus,
          actorUid: actor.uid,
          reason: reason.slice(0, 1000),
          metadata: { replacementCertificateId: replacement.id, replacementNumber: newNumber },
        },
        {
          certificateId: replacement.id,
          action: 'CERTIFICATE_REPLACEMENT_CREATED',
          previousStatus: null,
          newStatus: 'DRAFT',
          actorUid: actor.uid,
          reason: reason.slice(0, 1000),
          metadata: { replacedFromId: existing.id, previousNumber: existing.certificateNumber },
        },
      ]);

      return { original: mapCertificate(oldUpdated), replacement: mapCertificate(replacement) };
    });

    return result;
  },

  async requestCorrection(
    id: string,
    noteRaw: string,
    actor: EventAuthenticatedUser
  ): Promise<CertificateRecord> {
    const validId = assertValidUuid(id, 'certificate ID');
    const note = String(noteRaw ?? '').trim();
    if (note.length < 6) {
      throw new EventApiError(400, 'NOTE_REQUIRED', 'Please describe the requested correction (at least 6 characters).');
    }

    const [existing] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found.');
    if (existing.studentId !== actor.uid && !hasEventPermission(actor, CERTIFICATE_PERMISSIONS.VIEW)) {
      throw new EventApiError(403, 'PERMISSION_DENIED', 'Only the certificate holder may request a correction.');
    }

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(certificateRecords)
        .set({ correctionNote: note.slice(0, 1000), updatedAt: new Date() })
        .where(eq(certificateRecords.id, validId))
        .returning();
      await tx.insert(certificateAuditLogs).values({
        certificateId: validId,
        action: 'CERTIFICATE_CORRECTION_REQUESTED',
        previousStatus: existing.status,
        newStatus: existing.status,
        actorUid: actor.uid,
        reason: note.slice(0, 1000),
      });
      return rows;
    });
    return mapCertificate(updated);
  },

  async readCertificatePdf(
    id: string,
    actor: EventAuthenticatedUser
  ): Promise<{ buffer: Buffer; filename: string }> {
    const validId = assertValidUuid(id, 'certificate ID');
    const [row] = await db
      .select()
      .from(certificateRecords)
      .where(eq(certificateRecords.id, validId))
      .limit(1);
    if (!row) throw new EventApiError(404, 'CERTIFICATE_NOT_FOUND', 'Certificate not found.');

    const isOwner = row.studentId === actor.uid;
    const canStaffDownload = hasEventPermission(actor, CERTIFICATE_PERMISSIONS.DOWNLOAD);
    if (!isOwner && !canStaffDownload) {
      throw new EventApiError(403, 'PERMISSION_DENIED', 'You are not authorised to download this certificate.');
    }
    if (!isCertificateDownloadable(row.status as CertificateStatus)) {
      throw new EventApiError(
        403,
        'CERTIFICATE_NOT_ISSUED',
        'Certificates can only be downloaded after they have been officially issued.'
      );
    }
    if (!row.documentStorageKey) {
      throw new EventApiError(404, 'DOCUMENT_MISSING', 'Certificate PDF artifact is unavailable.');
    }

    const filePath = resolveConfinedStoragePath(CERT_STORAGE_DIR, row.documentStorageKey);
    let buffer: Buffer;
    try {
      buffer = await fs.readFile(filePath);
    } catch {
      throw new EventApiError(404, 'DOCUMENT_MISSING', 'Certificate PDF file could not be read.');
    }

    if (row.documentHash) {
      const actualHash = computeDocumentSha256(buffer);
      if (actualHash !== row.documentHash) {
        throw new EventApiError(
          500,
          'DOCUMENT_INTEGRITY_MISMATCH',
          'Certificate integrity verification failed. Please contact the Registrar.'
        );
      }
    }

    const safeName = row.certificateNumber.replace(/[^A-Za-z0-9_-]/g, '-');
    return { buffer, filename: `HIGHTECH-Certificate-${safeName}.pdf` };
  },

  async verifyPublicToken(rawToken: string): Promise<PublicCertificateVerificationResult> {
    const trimmed = String(rawToken ?? '').trim();
    if (!isValidVerificationTokenSyntax(trimmed) || !isPostgresConfigured()) {
      return {
        valid: false,
        status: 'NOT_FOUND',
        message: 'No matching issued certificate was found for this verification token.',
      };
    }

    const hash = hashVerificationToken(trimmed);
    const [row] = await db
      .select({
        certificateNumber: certificateRecords.certificateNumber,
        certificateType: certificateRecords.certificateType,
        qualificationName: certificateRecords.qualificationName,
        awardingBodyName: certificateRecords.awardingBodyName,
        awardClassification: certificateRecords.awardClassification,
        status: certificateRecords.status,
        issuedAt: certificateRecords.issuedAt,
        issueDate: certificateRecords.issueDate,
        revokedAt: certificateRecords.revokedAt,
        studentName: certificateRecords.studentName,
        verificationTokenHash: certificateRecords.verificationTokenHash,
      })
      .from(certificateRecords)
      .where(eq(certificateRecords.verificationTokenHash, hash))
      .limit(1);

    if (!row) {
      return evaluatePublicCertificateVerification(trimmed, null);
    }

    return evaluatePublicCertificateVerification(trimmed, {
      ...row,
      certificateType: row.certificateType as CertificateType,
      status: row.status as CertificateStatus,
      issuedAt: row.issuedAt ? row.issuedAt.toISOString() : null,
      issueDate: row.issueDate ? row.issueDate.toISOString() : null,
      revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    });
  },
};
