import fs from 'node:fs/promises';
import path from 'node:path';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  academicTranscripts,
  certificateNumberSequences,
  gradingSchemeBands,
  gradingSchemes,
  transcriptAuditLogs,
  transcriptSemesterRecords,
  transcriptUnitSnapshots,
} from '../../../src/db/schema.ts';
import {
  calculateGpa,
  calculateWeightedAverage,
  classifyCumulativePerformance,
  summarizeTranscriptSemesters,
} from '../../../src/modules/academics/transcripts/gpa.engine.ts';
import {
  calculateFinalScore,
  calculateGrade,
  validateGradeBands,
} from '../../../src/modules/academics/transcripts/grading.engine.ts';
import { DEFAULT_HITECH_GRADING_SCHEMES } from '../../../src/modules/academics/transcripts/grading.example.ts';
import { evaluateTranscriptEligibility } from '../../../src/modules/academics/transcripts/transcript.eligibility.ts';
import { buildTranscriptNotification } from '../../../src/modules/academics/transcripts/transcript.notifications.ts';
import {
  VALID_GRADING_METHODS,
  type AcademicTranscript,
  type GradingMethod,
  type GradingScheme,
  type GradingSchemeBand,
  type PublicTranscriptVerificationResult,
  type TranscriptAuditLog,
  type TranscriptSemesterRecord,
  type TranscriptStatus,
  type TranscriptType,
  type TranscriptUnitSnapshot,
  type UnitAttemptType,
} from '../../../src/modules/academics/transcripts/transcript.types.ts';
import { evaluatePublicTranscriptVerification } from '../../../src/modules/academics/transcripts/transcript.verification.ts';
import {
  computeDocumentSha256,
  generateVerificationToken,
  hashVerificationToken,
  isValidVerificationTokenSyntax,
} from '../../../src/modules/certification/certificates/certificate.security.ts';
import { TRANSCRIPT_PERMISSIONS } from '../../../src/modules/college-events/graduation/graduation.permissions.ts';
import { EventApiError } from '../college-events/events.api.errors.ts';
import type { EventAuthenticatedUser } from '../college-events/events.api.types.ts';
import { hasEventPermission } from '../college-events/events.auth.adapter.ts';
import {
  assertValidUuid,
  dispatchPortalNotification,
  getPgErrorCode,
  isValidUuid,
  resolveConfinedStoragePath,
} from '../college-events/portalNotificationBridge.ts';
import {
  generateOfficialTranscriptCsv,
  generateTranscriptQueueCsv,
} from '../academics/academicExport.service.ts';
import { generateTranscriptPdf } from './transcript.pdf.ts';

const TRANSCRIPT_STORAGE_DIR = path.resolve(
  process.cwd(),
  '.data',
  'secure-credentials',
  'transcripts'
);

const VALID_ATTEMPT_TYPES: readonly UnitAttemptType[] = [
  'REGULAR',
  'SUPPLEMENTARY',
  'REPEAT',
  'EXEMPT',
  'TRANSFER',
];

function numOrNull(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function mapBand(row: typeof gradingSchemeBands.$inferSelect): GradingSchemeBand {
  return {
    id: row.id,
    gradingSchemeId: row.gradingSchemeId,
    grade: row.grade,
    minimumScore: Number(row.minimumScore),
    maximumScore: Number(row.maximumScore),
    gradePoints: numOrNull(row.gradePoints),
    description: row.description,
    passing: row.passing,
  };
}

function mapScheme(
  row: typeof gradingSchemes.$inferSelect,
  bands: GradingSchemeBand[]
): GradingScheme {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    programmeId: row.programmeId,
    qualificationId: row.qualificationId,
    method: row.method as GradingMethod,
    maximumScore: Number(row.maximumScore),
    passingScore: Number(row.passingScore),
    maximumGradePoints: numOrNull(row.maximumGradePoints),
    active: row.active,
    bands: [...bands].sort((a, b) => b.minimumScore - a.minimumScore),
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapSemester(row: typeof transcriptSemesterRecords.$inferSelect): TranscriptSemesterRecord {
  return {
    id: row.id,
    transcriptId: row.transcriptId,
    academicYear: row.academicYear,
    semester: row.semester,
    creditsAttempted: Number(row.creditsAttempted),
    creditsEarned: Number(row.creditsEarned),
    semesterGpa: numOrNull(row.semesterGpa),
    averageScore: numOrNull(row.averageScore),
    approved: row.approved,
  };
}

function mapUnit(row: typeof transcriptUnitSnapshots.$inferSelect): TranscriptUnitSnapshot {
  return {
    id: row.id,
    transcriptId: row.transcriptId,
    sourceResultId: row.sourceResultId,
    sourceResultVersion: row.sourceResultVersion,
    unitId: row.unitId,
    unitCode: row.unitCode,
    unitName: row.unitName,
    academicYear: row.academicYear,
    semester: row.semester,
    creditUnits: Number(row.creditUnits),
    courseworkScore: numOrNull(row.courseworkScore),
    examinationScore: numOrNull(row.examinationScore),
    finalScore: numOrNull(row.finalScore),
    grade: row.grade,
    gradePoints: numOrNull(row.gradePoints),
    resultStatus: row.resultStatus,
    attemptType: (VALID_ATTEMPT_TYPES.includes(row.attemptType as UnitAttemptType)
      ? row.attemptType
      : 'REGULAR') as UnitAttemptType,
  };
}

function mapTranscript(
  row: typeof academicTranscripts.$inferSelect,
  semesters?: TranscriptSemesterRecord[],
  units?: TranscriptUnitSnapshot[]
): AcademicTranscript {
  return {
    id: row.id,
    transcriptNumber: row.transcriptNumber,
    studentId: row.studentId,
    studentName: row.studentName,
    admissionNumber: row.admissionNumber,
    programmeId: row.programmeId,
    qualificationName: row.qualificationName,
    programmeName: row.programmeName,
    transcriptType: (row.transcriptType === 'FINAL' ? 'FINAL' : 'INTERIM') as TranscriptType,
    gradingSchemeId: row.gradingSchemeId,
    status: row.status as TranscriptStatus,
    cumulativeGpa: numOrNull(row.cumulativeGpa),
    cumulativeAverage: numOrNull(row.cumulativeAverage),
    classification: row.classification,
    purpose: row.purpose,
    version: row.version,
    supersededById: row.supersededById,
    documentStorageKey: row.documentStorageKey,
    documentHash: row.documentHash,
    requestedBy: row.requestedBy,
    preparedBy: row.preparedBy,
    approvedBy: row.approvedBy,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    issuedBy: row.issuedBy,
    issuedAt: row.issuedAt ? row.issuedAt.toISOString() : null,
    correctionRequestNote: row.correctionRequestNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(semesters ? { semesters } : {}),
    ...(units ? { units } : {}),
  };
}

function mapAudit(row: typeof transcriptAuditLogs.$inferSelect): TranscriptAuditLog {
  return {
    id: row.id,
    transcriptId: row.transcriptId,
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

async function allocateTranscriptNumber(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0]
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const [seq] = await tx
    .insert(certificateNumberSequences)
    .values({
      institutionCode: 'TRN',
      academicYear: year,
      programmeCode: 'GEN',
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

  return `HTC/TRN/${year}/${String(seq.lastSequence).padStart(6, '0')}`;
}

async function writeTranscriptPdfConfined(storageKey: string, buffer: Buffer): Promise<void> {
  await fs.mkdir(TRANSCRIPT_STORAGE_DIR, { recursive: true, mode: 0o700 });
  const target = resolveConfinedStoragePath(TRANSCRIPT_STORAGE_DIR, storageKey);
  await fs.writeFile(target, buffer, { mode: 0o600 });
}

export const transcriptService = {
  async ensureDefaultGradingSchemes(): Promise<void> {
    if (!isPostgresConfigured()) return;
    const existing = await db.select({ id: gradingSchemes.id }).from(gradingSchemes).limit(1);
    if (existing.length > 0) return;

    for (const seed of DEFAULT_HITECH_GRADING_SCHEMES) {
      try {
        await db.transaction(async (tx) => {
          const [scheme] = await tx
            .insert(gradingSchemes)
            .values({
              name: seed.name,
              code: seed.code,
              method: seed.method,
              maximumScore: String(seed.maximumScore),
              passingScore: String(seed.passingScore),
              maximumGradePoints:
                seed.maximumGradePoints !== null ? String(seed.maximumGradePoints) : null,
              active: true,
              createdBy: 'system',
            })
            .onConflictDoNothing({ target: gradingSchemes.code })
            .returning();

          if (!scheme) return;
          await tx.insert(gradingSchemeBands).values(
            seed.bands.map((b) => ({
              gradingSchemeId: scheme.id,
              grade: b.grade,
              minimumScore: String(b.minimumScore),
              maximumScore: String(b.maximumScore),
              gradePoints: b.gradePoints !== null && b.gradePoints !== undefined ? String(b.gradePoints) : null,
              description: b.description ?? null,
              passing: b.passing,
            }))
          );
        });
      } catch {
        // Ignore concurrent seed race
      }
    }
  },

  async listGradingSchemes(): Promise<GradingScheme[]> {
    if (!isPostgresConfigured()) return [];
    await this.ensureDefaultGradingSchemes();
    const schemes = await db
      .select()
      .from(gradingSchemes)
      .orderBy(desc(gradingSchemes.active), asc(gradingSchemes.name));
    if (schemes.length === 0) return [];
    const bands = await db
      .select()
      .from(gradingSchemeBands)
      .where(inArray(gradingSchemeBands.gradingSchemeId, schemes.map((s) => s.id)));
    const byScheme = new Map<string, GradingSchemeBand[]>();
    for (const b of bands) {
      const list = byScheme.get(b.gradingSchemeId) ?? [];
      list.push(mapBand(b));
      byScheme.set(b.gradingSchemeId, list);
    }
    return schemes.map((s) => mapScheme(s, byScheme.get(s.id) ?? []));
  },

  async getGradingSchemeById(id: string): Promise<GradingScheme | null> {
    if (!isValidUuid(id)) return null;
    const [scheme] = await db
      .select()
      .from(gradingSchemes)
      .where(eq(gradingSchemes.id, id))
      .limit(1);
    if (!scheme) return null;
    const bands = await db
      .select()
      .from(gradingSchemeBands)
      .where(eq(gradingSchemeBands.gradingSchemeId, scheme.id));
    return mapScheme(scheme, bands.map(mapBand));
  },

  async createGradingScheme(
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<GradingScheme> {
    const name = String(raw.name ?? '').trim();
    const code = String(raw.code ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const method = String(raw.method ?? 'GPA').trim().toUpperCase() as GradingMethod;
    const maximumScore = Number(raw.maximumScore ?? 100);
    const passingScore = Number(raw.passingScore ?? 40);
    const maximumGradePoints =
      raw.maximumGradePoints !== undefined && raw.maximumGradePoints !== null && raw.maximumGradePoints !== ''
        ? Number(raw.maximumGradePoints)
        : null;

    if (name.length < 3 || name.length > 150) {
      throw new EventApiError(400, 'INVALID_NAME', 'Scheme name must be between 3 and 150 characters.');
    }
    if (code.length < 2 || code.length > 50) {
      throw new EventApiError(400, 'INVALID_CODE', 'Scheme code is required (letters, numbers, hyphen, underscore).');
    }
    if (!VALID_GRADING_METHODS.includes(method)) {
      throw new EventApiError(400, 'INVALID_METHOD', 'Unsupported grading method.');
    }
    if (!Number.isFinite(maximumScore) || maximumScore <= 0) {
      throw new EventApiError(400, 'INVALID_MAX_SCORE', 'Maximum score must be positive.');
    }

    const rawBands = Array.isArray(raw.bands) ? (raw.bands as GradingSchemeBand[]) : [];
    const bandCheck = validateGradeBands(rawBands, maximumScore);
    if (!bandCheck.valid) {
      throw new EventApiError(400, 'INVALID_GRADE_BANDS', bandCheck.errors.join(' '));
    }

    try {
      const result = await db.transaction(async (tx) => {
        const [scheme] = await tx
          .insert(gradingSchemes)
          .values({
            name,
            code,
            programmeId: raw.programmeId ? String(raw.programmeId).trim().slice(0, 100) : null,
            qualificationId: raw.qualificationId ? String(raw.qualificationId).trim().slice(0, 100) : null,
            method,
            maximumScore: String(maximumScore),
            passingScore: String(Number.isFinite(passingScore) ? passingScore : 40),
            maximumGradePoints: maximumGradePoints !== null && Number.isFinite(maximumGradePoints)
              ? String(maximumGradePoints)
              : null,
            active: raw.active !== false,
            createdBy: actor.uid,
          })
          .returning();

        const insertedBands = await tx
          .insert(gradingSchemeBands)
          .values(
            rawBands.map((b) => ({
              gradingSchemeId: scheme.id,
              grade: String(b.grade).trim().toUpperCase().slice(0, 10),
              minimumScore: String(Number(b.minimumScore)),
              maximumScore: String(Number(b.maximumScore)),
              gradePoints:
                b.gradePoints !== undefined && b.gradePoints !== null && String(b.gradePoints) !== ''
                  ? String(Number(b.gradePoints))
                  : null,
              description: b.description ? String(b.description).trim().slice(0, 200) : null,
              passing: Boolean(b.passing),
            }))
          )
          .returning();

        return mapScheme(scheme, insertedBands.map(mapBand));
      });
      return result;
    } catch (err) {
      if (getPgErrorCode(err) === '23505') {
        throw new EventApiError(409, 'DUPLICATE_SCHEME_CODE', `Grading scheme code "${code}" already exists.`);
      }
      throw err;
    }
  },

  async updateGradingScheme(id: string, raw: Record<string, unknown>): Promise<GradingScheme> {
    const validId = assertValidUuid(id, 'grading scheme ID');
    const [existing] = await db
      .select()
      .from(gradingSchemes)
      .where(eq(gradingSchemes.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'SCHEME_NOT_FOUND', 'Grading scheme not found.');

    const nextMax = raw.maximumScore !== undefined ? Number(raw.maximumScore) : Number(existing.maximumScore);
    if (!Number.isFinite(nextMax) || nextMax <= 0) {
      throw new EventApiError(400, 'INVALID_MAX_SCORE', 'Maximum score must be positive.');
    }

    const rawBands = Array.isArray(raw.bands) ? (raw.bands as GradingSchemeBand[]) : null;
    if (rawBands) {
      const check = validateGradeBands(rawBands, nextMax);
      if (!check.valid) {
        throw new EventApiError(400, 'INVALID_GRADE_BANDS', check.errors.join(' '));
      }
    }

    return db.transaction(async (tx) => {
      const [updated] = await tx
        .update(gradingSchemes)
        .set({
          name: raw.name !== undefined ? String(raw.name).trim().slice(0, 150) : existing.name,
          active: typeof raw.active === 'boolean' ? raw.active : existing.active,
          maximumScore: String(nextMax),
          passingScore:
            raw.passingScore !== undefined ? String(Number(raw.passingScore)) : existing.passingScore,
          maximumGradePoints:
            raw.maximumGradePoints !== undefined
              ? raw.maximumGradePoints === null || raw.maximumGradePoints === ''
                ? null
                : String(Number(raw.maximumGradePoints))
              : existing.maximumGradePoints,
          updatedAt: new Date(),
        })
        .where(eq(gradingSchemes.id, validId))
        .returning();

      let finalBands: Array<typeof gradingSchemeBands.$inferSelect>;
      if (rawBands) {
        await tx.delete(gradingSchemeBands).where(eq(gradingSchemeBands.gradingSchemeId, validId));
        finalBands = await tx
          .insert(gradingSchemeBands)
          .values(
            rawBands.map((b) => ({
              gradingSchemeId: validId,
              grade: String(b.grade).trim().toUpperCase().slice(0, 10),
              minimumScore: String(Number(b.minimumScore)),
              maximumScore: String(Number(b.maximumScore)),
              gradePoints:
                b.gradePoints !== undefined && b.gradePoints !== null && String(b.gradePoints) !== ''
                  ? String(Number(b.gradePoints))
                  : null,
              description: b.description ? String(b.description).trim().slice(0, 200) : null,
              passing: Boolean(b.passing),
            }))
          )
          .returning();
      } else {
        finalBands = await tx
          .select()
          .from(gradingSchemeBands)
          .where(eq(gradingSchemeBands.gradingSchemeId, validId));
      }

      return mapScheme(updated, finalBands.map(mapBand));
    });
  },

  async listMyTranscripts(actor: EventAuthenticatedUser): Promise<AcademicTranscript[]> {
    if (!isPostgresConfigured()) return [];
    const rows = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.studentId, actor.uid))
      .orderBy(desc(academicTranscripts.createdAt));
    return rows.map((r) => mapTranscript(r));
  },

  async listAllTranscripts(statusFilter?: string): Promise<AcademicTranscript[]> {
    if (!isPostgresConfigured()) return [];
    const rows = await db
      .select()
      .from(academicTranscripts)
      .orderBy(desc(academicTranscripts.updatedAt))
      .limit(200);
    const filtered = statusFilter && statusFilter !== 'ALL'
      ? rows.filter((r) => r.status === statusFilter.toUpperCase())
      : rows;
    return filtered.map((r) => mapTranscript(r));
  },

  async getTranscriptDetail(
    id: string,
    actor: EventAuthenticatedUser
  ): Promise<{ transcript: AcademicTranscript; auditLogs: TranscriptAuditLog[] }> {
    const validId = assertValidUuid(id, 'transcript ID');
    const [row] = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.id, validId))
      .limit(1);
    if (!row) throw new EventApiError(404, 'TRANSCRIPT_NOT_FOUND', 'Transcript not found.');

    const isOwner = row.studentId === actor.uid;
    const isStaff = hasEventPermission(actor, TRANSCRIPT_PERMISSIONS.VIEW);
    if (!isOwner && !isStaff) {
      throw new EventApiError(403, 'PERMISSION_DENIED', 'You are not authorised to view this transcript.');
    }

    const [semRows, unitRows, auditRows] = await Promise.all([
      db
        .select()
        .from(transcriptSemesterRecords)
        .where(eq(transcriptSemesterRecords.transcriptId, validId))
        .orderBy(asc(transcriptSemesterRecords.academicYear), asc(transcriptSemesterRecords.semester)),
      db
        .select()
        .from(transcriptUnitSnapshots)
        .where(eq(transcriptUnitSnapshots.transcriptId, validId))
        .orderBy(
          asc(transcriptUnitSnapshots.academicYear),
          asc(transcriptUnitSnapshots.semester),
          asc(transcriptUnitSnapshots.unitCode)
        ),
      isStaff
        ? db
            .select()
            .from(transcriptAuditLogs)
            .where(eq(transcriptAuditLogs.transcriptId, validId))
            .orderBy(desc(transcriptAuditLogs.createdAt))
        : Promise.resolve([]),
    ]);

    return {
      transcript: mapTranscript(row, semRows.map(mapSemester), unitRows.map(mapUnit)),
      auditLogs: auditRows.map(mapAudit),
    };
  },

  async requestTranscript(
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<AcademicTranscript> {
    const isStaff = hasEventPermission(actor, TRANSCRIPT_PERMISSIONS.PREPARE);
    // Students can ONLY request their own transcript
    const studentId = isStaff && raw.studentId ? String(raw.studentId).trim() : actor.uid;
    const studentName = isStaff && raw.studentName
      ? String(raw.studentName).trim().slice(0, 220)
      : actor.displayName || 'Student';
    const admissionNumber = isStaff && raw.admissionNumber !== undefined
      ? String(raw.admissionNumber).trim().slice(0, 100)
      : actor.registrationNumber || '';
    const programmeId = String(raw.programmeId ?? 'prog-general').trim().slice(0, 100) || 'prog-general';
    const programmeName = String(raw.programmeName ?? '').trim().slice(0, 250);
    const qualificationName = String(raw.qualificationName ?? programmeName).trim().slice(0, 250);
    const transcriptType: TranscriptType =
      String(raw.transcriptType ?? 'INTERIM').trim().toUpperCase() === 'FINAL' ? 'FINAL' : 'INTERIM';
    const purpose = raw.purpose ? String(raw.purpose).trim().slice(0, 600) : null;

    if (!programmeName || programmeName.length < 2) {
      throw new EventApiError(400, 'INVALID_PROGRAMME', 'Programme name is required.');
    }

    const created = await db.transaction(async (tx) => {
      const transcriptNumber = await allocateTranscriptNumber(tx);
      const [row] = await tx
        .insert(academicTranscripts)
        .values({
          transcriptNumber,
          studentId,
          studentName,
          admissionNumber,
          programmeId,
          programmeName,
          qualificationName: qualificationName || programmeName,
          transcriptType,
          gradingSchemeId: isValidUuid(raw.gradingSchemeId) ? String(raw.gradingSchemeId) : null,
          status: 'DRAFT',
          purpose,
          version: 1,
          requestedBy: actor.uid,
        })
        .returning();

      await tx.insert(transcriptAuditLogs).values({
        transcriptId: row.id,
        action: 'TRANSCRIPT_REQUESTED',
        previousStatus: null,
        newStatus: 'DRAFT',
        actorUid: actor.uid,
        metadata: { transcriptNumber, transcriptType },
      });

      return row;
    });

    const ntf = buildTranscriptNotification(created.transcriptNumber, 'DRAFT', transcriptType);
    await dispatchPortalNotification({ recipientUid: studentId, ...ntf });

    return mapTranscript(created);
  },

  async prepareTranscript(
    id: string,
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<AcademicTranscript> {
    const validId = assertValidUuid(id, 'transcript ID');
    const [existing] = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'TRANSCRIPT_NOT_FOUND', 'Transcript not found.');
    if (existing.status === 'REVOKED' || existing.status === 'SUPERSEDED') {
      throw new EventApiError(
        409,
        'TRANSCRIPT_IMMUTABLE',
        `Cannot prepare a ${existing.status} transcript. Create a new request instead.`
      );
    }

    const schemes = await this.listGradingSchemes();
    const schemeId = isValidUuid(raw.gradingSchemeId)
      ? String(raw.gradingSchemeId)
      : existing.gradingSchemeId ?? schemes[0]?.id ?? null;
    const scheme = schemeId ? schemes.find((s) => s.id === schemeId) ?? schemes[0] ?? null : null;

    const rawUnits = Array.isArray(raw.units) ? (raw.units as Array<Record<string, unknown>>) : [];
    const normalizedUnits: TranscriptUnitSnapshot[] = rawUnits.map((u, idx) => {
      const unitCode = String(u.unitCode ?? '').trim().toUpperCase().slice(0, 40);
      const unitName = String(u.unitName ?? '').trim().slice(0, 220);
      const academicYear = String(u.academicYear ?? '2026').trim().slice(0, 30);
      const semester = String(u.semester ?? 'Semester 1').trim().slice(0, 50);
      const creditUnits = Math.max(0.5, Math.min(60, Number(u.creditUnits ?? 3) || 3));
      const courseworkScore = numOrNull(u.courseworkScore as string | number | null);
      const examinationScore = numOrNull(u.examinationScore as string | number | null);
      let finalScore = numOrNull(u.finalScore as string | number | null);
      if (finalScore === null && (courseworkScore !== null || examinationScore !== null)) {
        finalScore = calculateFinalScore({
          courseworkScore,
          examinationScore,
          mode: u.scoreMode === 'ADDITIVE' ? 'ADDITIVE' : 'WEIGHTED',
          maximumScore: scheme?.maximumScore ?? 100,
        });
      }

      let grade = u.grade ? String(u.grade).trim().toUpperCase().slice(0, 20) : null;
      let gradePoints = numOrNull(u.gradePoints as string | number | null);
      if (finalScore !== null && scheme && (!grade || (scheme.method === 'GPA' && gradePoints === null))) {
        const calc = calculateGrade(finalScore, scheme);
        if (calc) {
          grade = grade ?? calc.grade;
          if (gradePoints === null) gradePoints = calc.gradePoints;
        }
      }

      const attemptRaw = String(u.attemptType ?? 'REGULAR').trim().toUpperCase();
      const attemptType: UnitAttemptType = VALID_ATTEMPT_TYPES.includes(attemptRaw as UnitAttemptType)
        ? (attemptRaw as UnitAttemptType)
        : 'REGULAR';

      if (!unitCode || !unitName) {
        throw new EventApiError(400, 'INVALID_UNIT', `Unit row #${idx + 1} requires unitCode and unitName.`);
      }

      return {
        sourceResultId: u.sourceResultId ? String(u.sourceResultId).slice(0, 120) : null,
        sourceResultVersion: Math.max(1, Math.floor(Number(u.sourceResultVersion ?? 1) || 1)),
        unitId: String(u.unitId ?? unitCode).slice(0, 100),
        unitCode,
        unitName,
        academicYear,
        semester,
        creditUnits,
        courseworkScore,
        examinationScore,
        finalScore,
        grade,
        gradePoints,
        resultStatus: String(u.resultStatus ?? 'DRAFT').trim().toUpperCase(),
        attemptType,
      };
    });

    const transcriptType: TranscriptType =
      raw.transcriptType !== undefined
        ? String(raw.transcriptType).trim().toUpperCase() === 'FINAL'
          ? 'FINAL'
          : 'INTERIM'
        : existing.transcriptType === 'FINAL'
        ? 'FINAL'
        : 'INTERIM';

    const programmeCompletionApproved = Boolean(raw.programmeCompletionApproved);
    const hasActiveMalpracticeHold = Boolean(raw.hasActiveMalpracticeHold);

    const eligCheck = evaluateTranscriptEligibility({
      transcriptType,
      units: normalizedUnits,
      programmeCompletionApproved,
      hasActiveMalpracticeHold,
    });
    if (!eligCheck.eligible) {
      throw new EventApiError(400, 'TRANSCRIPT_NOT_ELIGIBLE', eligCheck.reasons.join(' '));
    }

    const semesters = summarizeTranscriptSemesters(normalizedUnits, scheme?.passingScore ?? 40);
    const cumulativeGpa = calculateGpa(normalizedUnits);
    const cumulativeAverage = calculateWeightedAverage(normalizedUnits);
    const classification =
      raw.classification !== undefined && raw.classification
        ? String(raw.classification).trim().slice(0, 100)
        : classifyCumulativePerformance(cumulativeGpa, cumulativeAverage);

    const prepared = await db.transaction(async (tx) => {
      // NEVER overwrite an ISSUED transcript — create a new version instead
      let targetRow: typeof academicTranscripts.$inferSelect;
      if (existing.status === 'ISSUED') {
        const nextVersion = existing.version + 1;
        const newNumber = `${existing.transcriptNumber.replace(/-V\d+$/, '')}-V${nextVersion}`;
        const [createdNew] = await tx
          .insert(academicTranscripts)
          .values({
            transcriptNumber: newNumber,
            studentId: existing.studentId,
            studentName: existing.studentName,
            admissionNumber: existing.admissionNumber,
            programmeId: existing.programmeId,
            qualificationName: existing.qualificationName,
            programmeName: existing.programmeName,
            transcriptType,
            gradingSchemeId: scheme?.id ?? null,
            status: 'PENDING_APPROVAL',
            cumulativeGpa: cumulativeGpa !== null ? String(cumulativeGpa) : null,
            cumulativeAverage: cumulativeAverage !== null ? String(cumulativeAverage) : null,
            classification,
            purpose: existing.purpose,
            version: nextVersion,
            requestedBy: existing.requestedBy,
            preparedBy: actor.uid,
          })
          .returning();

        // Point old issued row to new version; old row stays ISSUED until new version is issued
        await tx
          .update(academicTranscripts)
          .set({ supersededById: createdNew.id, updatedAt: new Date() })
          .where(eq(academicTranscripts.id, existing.id));

        await tx.insert(transcriptAuditLogs).values({
          transcriptId: existing.id,
          action: 'TRANSCRIPT_NEW_VERSION_CREATED',
          previousStatus: existing.status,
          newStatus: existing.status,
          actorUid: actor.uid,
          metadata: { newTranscriptId: createdNew.id, newVersion: nextVersion },
        });

        targetRow = createdNew;
      } else {
        await tx.delete(transcriptSemesterRecords).where(eq(transcriptSemesterRecords.transcriptId, existing.id));
        await tx.delete(transcriptUnitSnapshots).where(eq(transcriptUnitSnapshots.transcriptId, existing.id));
        const [updated] = await tx
          .update(academicTranscripts)
          .set({
            transcriptType,
            gradingSchemeId: scheme?.id ?? null,
            status: 'PENDING_APPROVAL',
            cumulativeGpa: cumulativeGpa !== null ? String(cumulativeGpa) : null,
            cumulativeAverage: cumulativeAverage !== null ? String(cumulativeAverage) : null,
            classification,
            preparedBy: actor.uid,
            updatedAt: new Date(),
          })
          .where(eq(academicTranscripts.id, existing.id))
          .returning();
        targetRow = updated;
      }

      if (semesters.length > 0) {
        await tx.insert(transcriptSemesterRecords).values(
          semesters.map((s) => ({
            transcriptId: targetRow.id,
            academicYear: s.academicYear,
            semester: s.semester,
            creditsAttempted: String(s.creditsAttempted),
            creditsEarned: String(s.creditsEarned),
            semesterGpa: s.semesterGpa !== null ? String(s.semesterGpa) : null,
            averageScore: s.averageScore !== null ? String(s.averageScore) : null,
            approved: s.approved,
          }))
        );
      }

      if (normalizedUnits.length > 0) {
        await tx.insert(transcriptUnitSnapshots).values(
          normalizedUnits.map((u) => ({
            transcriptId: targetRow.id,
            sourceResultId: u.sourceResultId ?? null,
            sourceResultVersion: u.sourceResultVersion ?? 1,
            unitId: u.unitId,
            unitCode: u.unitCode,
            unitName: u.unitName,
            academicYear: u.academicYear,
            semester: u.semester,
            creditUnits: String(u.creditUnits),
            courseworkScore: u.courseworkScore !== null && u.courseworkScore !== undefined ? String(u.courseworkScore) : null,
            examinationScore: u.examinationScore !== null && u.examinationScore !== undefined ? String(u.examinationScore) : null,
            finalScore: u.finalScore !== null && u.finalScore !== undefined ? String(u.finalScore) : null,
            grade: u.grade ?? null,
            gradePoints: u.gradePoints !== null && u.gradePoints !== undefined ? String(u.gradePoints) : null,
            resultStatus: u.resultStatus,
            attemptType: u.attemptType,
          }))
        );
      }

      await tx.insert(transcriptAuditLogs).values({
        transcriptId: targetRow.id,
        action: 'TRANSCRIPT_PREPARED',
        previousStatus: existing.status,
        newStatus: 'PENDING_APPROVAL',
        actorUid: actor.uid,
        metadata: {
          unitCount: normalizedUnits.length,
          cumulativeGpa,
          cumulativeAverage,
          transcriptType,
          version: targetRow.version,
        },
      });

      return mapTranscript(targetRow, semesters, normalizedUnits);
    });

    const ntf = buildTranscriptNotification(prepared.transcriptNumber, 'PENDING_APPROVAL', transcriptType);
    await dispatchPortalNotification({ recipientUid: prepared.studentId, ...ntf });

    return prepared;
  },

  async approveTranscript(
    id: string,
    reason: string | undefined,
    actor: EventAuthenticatedUser
  ): Promise<AcademicTranscript> {
    const validId = assertValidUuid(id, 'transcript ID');
    const [existing] = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'TRANSCRIPT_NOT_FOUND', 'Transcript not found.');
    if (existing.status !== 'PENDING_APPROVAL') {
      throw new EventApiError(409, 'INVALID_TRANSITION', `Only PENDING_APPROVAL transcripts can be approved (currently ${existing.status}).`);
    }

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(academicTranscripts)
        .set({
          status: 'APPROVED',
          approvedBy: actor.uid,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(academicTranscripts.id, validId))
        .returning();
      await tx.insert(transcriptAuditLogs).values({
        transcriptId: validId,
        action: 'TRANSCRIPT_APPROVED',
        previousStatus: existing.status,
        newStatus: 'APPROVED',
        actorUid: actor.uid,
        reason: reason?.trim().slice(0, 500) || null,
      });
      return rows;
    });

    const ntf = buildTranscriptNotification(
      updated.transcriptNumber,
      'APPROVED',
      updated.transcriptType === 'FINAL' ? 'FINAL' : 'INTERIM'
    );
    await dispatchPortalNotification({ recipientUid: updated.studentId, ...ntf });

    return mapTranscript(updated);
  },

  async issueTranscript(
    id: string,
    baseUrl: string,
    actor: EventAuthenticatedUser
  ): Promise<AcademicTranscript> {
    const validId = assertValidUuid(id, 'transcript ID');
    const [existing] = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'TRANSCRIPT_NOT_FOUND', 'Transcript not found.');
    if (existing.status !== 'APPROVED') {
      throw new EventApiError(409, 'INVALID_TRANSITION', `Only APPROVED transcripts can be issued (currently ${existing.status}).`);
    }

    const [semRows, unitRows] = await Promise.all([
      db
        .select()
        .from(transcriptSemesterRecords)
        .where(eq(transcriptSemesterRecords.transcriptId, validId))
        .orderBy(asc(transcriptSemesterRecords.academicYear), asc(transcriptSemesterRecords.semester)),
      db
        .select()
        .from(transcriptUnitSnapshots)
        .where(eq(transcriptUnitSnapshots.transcriptId, validId))
        .orderBy(asc(transcriptUnitSnapshots.academicYear), asc(transcriptUnitSnapshots.semester)),
    ]);

    const semesters = semRows.map(mapSemester);
    const units = unitRows.map(mapUnit);
    const issuedAt = new Date();
    const { rawToken, tokenHash } = generateVerificationToken();
    const verificationUrl = `${baseUrl}/verify-transcript/${rawToken}`;
    const transcriptType: TranscriptType = existing.transcriptType === 'FINAL' ? 'FINAL' : 'INTERIM';

    const { buffer, documentHash } = await generateTranscriptPdf({
      transcriptNumber: existing.transcriptNumber,
      transcriptType,
      version: existing.version,
      studentName: existing.studentName,
      admissionNumber: existing.admissionNumber,
      programmeName: existing.programmeName,
      qualificationName: existing.qualificationName,
      cumulativeGpa: numOrNull(existing.cumulativeGpa),
      cumulativeAverage: numOrNull(existing.cumulativeAverage),
      classification: existing.classification,
      issuedAt,
      semesters,
      units,
      verificationUrl,
    });

    const storageKey = `${existing.id}-v${existing.version}.pdf`;
    await writeTranscriptPdfConfined(storageKey, buffer);

    const [updated] = await db.transaction(async (tx) => {
      // Supersede any earlier issued transcript pointing to this version
      const priorRows = await tx
        .update(academicTranscripts)
        .set({ status: 'SUPERSEDED', updatedAt: issuedAt })
        .where(
          and(
            eq(academicTranscripts.supersededById, validId),
            eq(academicTranscripts.status, 'ISSUED')
          )
        )
        .returning({ id: academicTranscripts.id, transcriptNumber: academicTranscripts.transcriptNumber });

      for (const prior of priorRows) {
        await tx.insert(transcriptAuditLogs).values({
          transcriptId: prior.id,
          action: 'TRANSCRIPT_SUPERSEDED',
          previousStatus: 'ISSUED',
          newStatus: 'SUPERSEDED',
          actorUid: actor.uid,
          metadata: { supersededById: validId },
        });
      }

      const rows = await tx
        .update(academicTranscripts)
        .set({
          status: 'ISSUED',
          issuedBy: actor.uid,
          issuedAt,
          documentStorageKey: storageKey,
          documentHash,
          verificationTokenHash: tokenHash,
          updatedAt: issuedAt,
        })
        .where(eq(academicTranscripts.id, validId))
        .returning();

      // NEVER log rawToken
      await tx.insert(transcriptAuditLogs).values({
        transcriptId: validId,
        action: 'TRANSCRIPT_ISSUED',
        previousStatus: existing.status,
        newStatus: 'ISSUED',
        actorUid: actor.uid,
        documentHash,
        metadata: { issuedAt: issuedAt.toISOString(), version: existing.version },
      });

      return rows;
    });

    const ntf = buildTranscriptNotification(updated.transcriptNumber, 'ISSUED', transcriptType);
    await dispatchPortalNotification({ recipientUid: updated.studentId, ...ntf });

    return {
      ...mapTranscript(updated, semesters, units),
      verificationUrl,
    };
  },

  async revokeTranscript(
    id: string,
    reasonRaw: string,
    actor: EventAuthenticatedUser
  ): Promise<AcademicTranscript> {
    const validId = assertValidUuid(id, 'transcript ID');
    const reason = String(reasonRaw ?? '').trim();
    if (reason.length < 5) {
      throw new EventApiError(400, 'REASON_REQUIRED', 'A revocation reason of at least 5 characters is required.');
    }

    const [existing] = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'TRANSCRIPT_NOT_FOUND', 'Transcript not found.');
    if (existing.status !== 'APPROVED' && existing.status !== 'ISSUED') {
      throw new EventApiError(409, 'INVALID_TRANSITION', `Cannot revoke a transcript in ${existing.status} status.`);
    }

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(academicTranscripts)
        .set({ status: 'REVOKED', updatedAt: new Date() })
        .where(eq(academicTranscripts.id, validId))
        .returning();
      await tx.insert(transcriptAuditLogs).values({
        transcriptId: validId,
        action: 'TRANSCRIPT_REVOKED',
        previousStatus: existing.status,
        newStatus: 'REVOKED',
        actorUid: actor.uid,
        reason: reason.slice(0, 1000),
      });
      return rows;
    });

    const ntf = buildTranscriptNotification(
      updated.transcriptNumber,
      'REVOKED',
      updated.transcriptType === 'FINAL' ? 'FINAL' : 'INTERIM'
    );
    await dispatchPortalNotification({ recipientUid: updated.studentId, ...ntf });

    return mapTranscript(updated);
  },

  async requestCorrection(
    id: string,
    noteRaw: string,
    actor: EventAuthenticatedUser
  ): Promise<AcademicTranscript> {
    const validId = assertValidUuid(id, 'transcript ID');
    const note = String(noteRaw ?? '').trim();
    if (note.length < 6) {
      throw new EventApiError(400, 'NOTE_REQUIRED', 'Please describe the requested correction (at least 6 characters).');
    }

    const [existing] = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.id, validId))
      .limit(1);
    if (!existing) throw new EventApiError(404, 'TRANSCRIPT_NOT_FOUND', 'Transcript not found.');
    if (existing.studentId !== actor.uid && !hasEventPermission(actor, TRANSCRIPT_PERMISSIONS.VIEW)) {
      throw new EventApiError(403, 'PERMISSION_DENIED', 'Only the student may request a transcript correction.');
    }

    const [updated] = await db.transaction(async (tx) => {
      const rows = await tx
        .update(academicTranscripts)
        .set({ correctionRequestNote: note.slice(0, 1000), updatedAt: new Date() })
        .where(eq(academicTranscripts.id, validId))
        .returning();
      await tx.insert(transcriptAuditLogs).values({
        transcriptId: validId,
        action: 'TRANSCRIPT_CORRECTION_REQUESTED',
        previousStatus: existing.status,
        newStatus: existing.status,
        actorUid: actor.uid,
        reason: note.slice(0, 1000),
      });
      return rows;
    });
    return mapTranscript(updated);
  },

  async readTranscriptPdf(
    id: string,
    actor: EventAuthenticatedUser
  ): Promise<{ buffer: Buffer; filename: string }> {
    const validId = assertValidUuid(id, 'transcript ID');
    const [row] = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.id, validId))
      .limit(1);
    if (!row) throw new EventApiError(404, 'TRANSCRIPT_NOT_FOUND', 'Transcript not found.');

    const isOwner = row.studentId === actor.uid;
    const isStaff = hasEventPermission(actor, TRANSCRIPT_PERMISSIONS.DOWNLOAD);
    if (!isOwner && !isStaff) {
      throw new EventApiError(403, 'PERMISSION_DENIED', 'You are not authorised to download this transcript.');
    }
    if (row.status !== 'ISSUED') {
      throw new EventApiError(
        403,
        'TRANSCRIPT_NOT_ISSUED',
        'Transcripts can only be downloaded once officially issued.'
      );
    }
    if (!row.documentStorageKey) {
      throw new EventApiError(404, 'DOCUMENT_MISSING', 'Transcript PDF artifact is unavailable.');
    }

    const filePath = resolveConfinedStoragePath(TRANSCRIPT_STORAGE_DIR, row.documentStorageKey);
    let buffer: Buffer;
    try {
      buffer = await fs.readFile(filePath);
    } catch {
      throw new EventApiError(404, 'DOCUMENT_MISSING', 'Transcript PDF file could not be read.');
    }

    if (row.documentHash && computeDocumentSha256(buffer) !== row.documentHash) {
      throw new EventApiError(
        500,
        'DOCUMENT_INTEGRITY_MISMATCH',
        'Transcript integrity check failed. Please contact the Academic Registrar.'
      );
    }

    const safeName = row.transcriptNumber.replace(/[^A-Za-z0-9_-]/g, '-');
    return { buffer, filename: `HIGHTECH-Transcript-${safeName}.pdf` };
  },

  async exportTranscriptCsv(
    id: string,
    actor: EventAuthenticatedUser
  ): Promise<{ content: string; filename: string }> {
    const validId = assertValidUuid(id, 'transcript ID');
    const [row] = await db
      .select()
      .from(academicTranscripts)
      .where(eq(academicTranscripts.id, validId))
      .limit(1);
    if (!row) throw new EventApiError(404, 'TRANSCRIPT_NOT_FOUND', 'Transcript not found.');

    const isOwner = row.studentId === actor.uid;
    const isStaff = hasEventPermission(actor, TRANSCRIPT_PERMISSIONS.DOWNLOAD);
    if (!isOwner && !isStaff) {
      throw new EventApiError(
        403,
        'PERMISSION_DENIED',
        'You are not authorised to download this transcript.'
      );
    }
    if (row.status !== 'ISSUED') {
      throw new EventApiError(
        403,
        'TRANSCRIPT_NOT_ISSUED',
        'Transcripts can only be exported once officially issued.'
      );
    }

    const [semRows, unitRows] = await Promise.all([
      db
        .select()
        .from(transcriptSemesterRecords)
        .where(eq(transcriptSemesterRecords.transcriptId, validId))
        .orderBy(asc(transcriptSemesterRecords.academicYear), asc(transcriptSemesterRecords.semester)),
      db
        .select()
        .from(transcriptUnitSnapshots)
        .where(eq(transcriptUnitSnapshots.transcriptId, validId))
        .orderBy(
          asc(transcriptUnitSnapshots.academicYear),
          asc(transcriptUnitSnapshots.semester),
          asc(transcriptUnitSnapshots.unitCode)
        ),
    ]);

    const semesters = semRows.map(mapSemester);
    const units = unitRows.map(mapUnit);
    const exported = generateOfficialTranscriptCsv(mapTranscript(row, semesters, units), semesters, units);

    await db.insert(transcriptAuditLogs).values({
      transcriptId: validId,
      action: 'TRANSCRIPT_EXPORTED_CSV',
      previousStatus: row.status,
      newStatus: row.status,
      actorUid: actor.uid,
      metadata: { format: 'csv', unitCount: units.length },
    });

    return exported;
  },

  async exportTranscriptQueueCsv(
    statusFilter?: string
  ): Promise<{ content: string; filename: string }> {
    const list = await this.listAllTranscripts(statusFilter);
    return generateTranscriptQueueCsv(list);
  },

  async verifyPublicToken(rawToken: string): Promise<PublicTranscriptVerificationResult> {
    const trimmed = String(rawToken ?? '').trim();
    if (!isValidVerificationTokenSyntax(trimmed) || !isPostgresConfigured()) {
      return {
        valid: false,
        status: 'NOT_FOUND',
        message: 'No matching issued transcript was found for this verification token.',
      };
    }

    const hash = hashVerificationToken(trimmed);
    const [row] = await db
      .select({
        transcriptNumber: academicTranscripts.transcriptNumber,
        transcriptType: academicTranscripts.transcriptType,
        programmeName: academicTranscripts.programmeName,
        qualificationName: academicTranscripts.qualificationName,
        status: academicTranscripts.status,
        version: academicTranscripts.version,
        issuedAt: academicTranscripts.issuedAt,
        studentName: academicTranscripts.studentName,
        verificationTokenHash: academicTranscripts.verificationTokenHash,
      })
      .from(academicTranscripts)
      .where(eq(academicTranscripts.verificationTokenHash, hash))
      .limit(1);

    if (!row) {
      return evaluatePublicTranscriptVerification(trimmed, null);
    }

    return evaluatePublicTranscriptVerification(trimmed, {
      ...row,
      transcriptType: row.transcriptType === 'FINAL' ? 'FINAL' : 'INTERIM',
      status: row.status as TranscriptStatus,
      issuedAt: row.issuedAt ? row.issuedAt.toISOString() : null,
    });
  },
};
