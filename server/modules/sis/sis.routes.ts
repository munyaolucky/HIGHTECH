import crypto from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { Router, type Request, type Response } from 'express';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  academicPeriods,
  academicRegistrations,
  notifications,
  registrationNumberSequences,
  studentChangeRequests,
  studentEmergencyContacts,
  studentGuardians,
  studentProfiles,
  studentStatusHistory,
  users,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { hashPasswordArgon2id, validatePasswordStrength } from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { syncGuardianConsentToStakeholderState } from '../portal/stakeholder.routes.ts';
import { registrationIssuancesService } from '../registration/registration-issuances.service.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  buildAcademicReportData,
  createExportRateLimiter,
  generateAcademicReportCsv,
  generateAcademicReportPdf,
  parseExportFormat,
  parseReportKind,
  sendExportFile,
} from '../academics/academicExport.service.ts';
import {
  commitBulkStudentsToPostgres,
  validateBulkStudentsForPostgres,
} from './sis.bulkImport.ts';

export interface GuardianConsentPref {
  guardianId: string;
  studentId: string;
  portalAccess: boolean;
  canViewAttendance: boolean;
  canViewFees: boolean;
  canViewResults: boolean;
  canReceiveNotices: boolean;
  updatedAt: string;
  revokedAt: string | null;
}

export interface SisTranscriptRequestRecord {
  id: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  purpose: string;
  destinationEmail?: string;
  copies: number;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'ISSUED';
  requestedById: string;
  requestedByName: string;
  approvedById?: string;
  approvedByName?: string;
  reviewComment?: string;
  verificationCode?: string;
  createdAt: string;
  reviewedAt?: string;
}

const router = Router();
router.use(requirePortalAuth);

const SIS_VIEW_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ACADEMIC_DEAN',
  'REGISTRAR',
  'ADMISSIONS_OFFICER',
  'HOD',
  'LECTURER',
  'FINANCE_MANAGER',
  'FINANCE_OFFICER',
  'ACCOUNTANT',
  'CASHIER',
  'STUDENT_AFFAIRS',
  'LIBRARIAN',
  'EXAMINATIONS_OFFICER',
  'QUALITY_ASSURANCE',
]);

const SIS_ACADEMIC_EXPORT_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ACADEMIC_DEAN',
  'REGISTRAR',
  'EXAMINATIONS_OFFICER',
  'HOD',
  'LECTURER',
  'QUALITY_ASSURANCE',
]);

const academicExportLimiter = createExportRateLimiter(40, 60_000);

const SIS_CREATE_ROLES = new Set(['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'ADMISSIONS_OFFICER']);
const SIS_APPROVE_ROLES = new Set(['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN', 'REGISTRAR', 'HOD']);
const TRANSCRIPT_APPROVE_ROLES = new Set(['REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN']);
const FINANCE_ROLES = new Set([
  'FINANCE_MANAGER',
  'FINANCE_OFFICER',
  'ACCOUNTANT',
  'CASHIER',
  'REGISTRAR',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
]);
const WELFARE_ROLES = new Set(['STUDENT_AFFAIRS', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']);

async function fetchRegisteredUnitsForStudent(profileId: string): Promise<
  Array<{ code: string; title: string; credits: number; grade: string | null; semester?: string }>
> {
  if (!isPostgresConfigured()) return [];
  try {
    const rows = await db
      .select({
        unitsJson: academicRegistrations.unitsJson,
        approvalStatus: academicRegistrations.approvalStatus,
        semesterName: academicPeriods.semesterName,
        academicYear: academicPeriods.academicYear,
      })
      .from(academicRegistrations)
      .leftJoin(academicPeriods, eq(academicRegistrations.academicPeriodId, academicPeriods.id))
      .where(eq(academicRegistrations.studentProfileId, profileId))
      .orderBy(desc(academicRegistrations.createdAt));

    const units: Array<{
      code: string;
      title: string;
      credits: number;
      grade: string | null;
      semester?: string;
    }> = [];
    for (const row of rows) {
      if (row.approvalStatus === 'REJECTED') continue;
      const semLabel =
        row.academicYear && row.semesterName
          ? `${row.academicYear} · ${row.semesterName}`
          : undefined;
      for (const u of row.unitsJson ?? []) {
        units.push({
          code: u.code,
          title: u.title,
          credits: Number(u.credits ?? 0),
          grade: null,
          semester: semLabel,
        });
      }
    }
    return units;
  } catch {
    return [];
  }
}

async function allocateAtomicStudentNumber(): Promise<string> {
  const year = 2026;
  const result = await db.transaction(async (tx) => {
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

    if (updated[0]) {
      return updated[0].lastSequence;
    }

    const [inserted] = await tx
      .insert(registrationNumberSequences)
      .values({ category: 'STU', academicYear: year, lastSequence: 10 })
      .returning();
    return inserted.lastSequence;
  });

  return `HCA/STU/${year}/${String(result).padStart(4, '0')}`;
}

function getTabPermissions(role: string, isOwnProfile: boolean) {
  return {
    canEditPersonal: isOwnProfile || ['ADMIN', 'REGISTRAR', 'ADMISSIONS_OFFICER'].includes(role),
    canViewFinance: isOwnProfile || FINANCE_ROLES.has(role),
    canViewWelfare: isOwnProfile || WELFARE_ROLES.has(role),
    canManageStatus: ['REGISTRAR', 'PRINCIPAL'].includes(role),
    canApproveChanges: SIS_APPROVE_ROLES.has(role),
    canRequestChanges:
      isOwnProfile || ['REGISTRAR', 'ADMISSIONS_OFFICER', 'STUDENT_AFFAIRS', 'HOD'].includes(role),
    canManageGuardians: isOwnProfile || ['REGISTRAR', 'ADMISSIONS_OFFICER', 'STUDENT_AFFAIRS'].includes(role),
    canViewAudit: ['REGISTRAR', 'PRINCIPAL', 'ADMIN', 'QUALITY_ASSURANCE'].includes(role),
    canExportAcademicRecords: isOwnProfile || SIS_ACADEMIC_EXPORT_ROLES.has(role),
  };
}

function sanitizeStudentRow(
  row: typeof studentProfiles.$inferSelect,
  role: string,
  isOwnProfile: boolean
) {
  const perms = getTabPermissions(role, isOwnProfile);
  return {
    ...row,
    feeBalanceKes: perms.canViewFinance ? row.feeBalanceKes : null,
    feeCategory: perms.canViewFinance ? row.feeCategory : 'RESTRICTED',
    welfareFlag: perms.canViewWelfare ? row.welfareFlag : null,
  };
}

router.get('/lookups', (_req, res) => {
  const store = getDb();
  res.json({
    success: true,
    data: {
      campuses: store.campuses,
      departments: store.departments,
      programmes: store.programmes,
      intakes: store.intakes,
    },
  });
});

router.get('/students', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const allRows = await db
      .select()
      .from(studentProfiles)
      .orderBy(desc(studentProfiles.createdAt));

    // Strict record-level scoping: Students only see their own profile unless staff with SIS view
    const isStaffViewer = Boolean(staff && SIS_VIEW_ROLES.has(staff.role));
    let scoped = allRows;

    if (!isStaffViewer) {
      scoped = allRows.filter(
        (s) =>
          (portal?.pgUserId && s.userId === portal.pgUserId) ||
          (portal?.email && s.email.toLowerCase() === portal.email.toLowerCase())
      );
    } else if (staff && (staff.role === 'HOD' || staff.role === 'LECTURER') && staff.departmentId) {
      scoped = allRows.filter((s) => !s.departmentId || s.departmentId === staff.departmentId);
    }

    const search = String(req.query.search ?? '').trim().toLowerCase();
    const statusFilter = String(req.query.status ?? 'ALL').toUpperCase();
    const campusFilter = String(req.query.campusId ?? 'ALL');

    const filtered = scoped.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (campusFilter !== 'ALL' && s.campusId !== campusFilter) return false;
      if (search) {
        return (
          s.fullName.toLowerCase().includes(search) ||
          s.registrationNumber.toLowerCase().includes(search) ||
          s.email.toLowerCase().includes(search) ||
          (s.programmeName ?? '').toLowerCase().includes(search)
        );
      }
      return true;
    });

    const stats = {
      totalStudents: scoped.length,
      activeStudents: scoped.filter((s) => s.status === 'ACTIVE').length,
      admittedStudents: scoped.filter((s) => s.status === 'ADMITTED').length,
      deferredStudents: scoped.filter((s) => s.status === 'DEFERRED').length,
      completedOrGraduated: scoped.filter((s) =>
        ['COMPLETED', 'GRADUATED'].includes(s.status)
      ).length,
    };

    res.json({
      success: true,
      data: {
        items: filtered.map((record) => {
          const isOwnProfile = Boolean(
            (portal?.pgUserId && record.userId === portal.pgUserId) ||
              (portal?.email &&
                record.email.trim().toLowerCase() ===
                  portal.email.trim().toLowerCase())
          );

          return sanitizeStudentRow(record, role, isOwnProfile);
        }),
        stats,
        canCreate: SIS_CREATE_ROLES.has(role),
        canApproveChanges: SIS_APPROVE_ROLES.has(role),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch student records.',
    });
  }
});

router.post('/students', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_CREATE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Creating student master records requires Admissions Officer, Registrar, Principal, or Admin role.',
      });
      return;
    }

    const fullName = String(req.body?.fullName ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const phoneNumber = String(req.body?.phoneNumber ?? '').trim();
    const gender = String(req.body?.gender ?? 'NOT_SPECIFIED').toUpperCase();
    const campusId = String(req.body?.campusId ?? 'cmp-nairobi');
    const programmeId = String(req.body?.programmeId ?? 'prog-dict-l6');
    const intakeName = String(req.body?.intakeName ?? 'September 2026 Intake');

    if (!fullName || !email) {
      res.status(400).json({ success: false, error: 'Full name and email are required.' });
      return;
    }

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing[0]) {
      res.status(409).json({
        success: false,
        error: 'A central portal identity with this email already exists (duplicate protection).',
      });
      return;
    }

    const store = getDb();
    const campus = store.campuses.find((c) => c.id === campusId);
    const programme = store.programmes.find((p) => p.id === programmeId);
    const department = store.departments.find((d) => d.id === programme?.departmentId);

    const requestedTempPassword =
      typeof req.body?.temporaryPassword === 'string' && req.body.temporaryPassword.trim()
        ? req.body.temporaryPassword.trim()
        : '';
    if (requestedTempPassword) {
      const strengthError = validatePasswordStrength(requestedTempPassword);
      if (strengthError) {
        res.status(400).json({ success: false, error: strengthError });
        return;
      }
    }

    const registrationNumber = await allocateAtomicStudentNumber();
    const uid = `acc-stu-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const initialSecret = requestedTempPassword
      ? requestedTempPassword
      : process.env.SEED_DEFAULT_PASSWORD && process.env.SEED_DEFAULT_PASSWORD.length >= 12
        ? process.env.SEED_DEFAULT_PASSWORD
        : crypto.randomBytes(24).toString('base64url');
    const defaultPass = await hashPasswordArgon2id(initialSecret);

    const [createdUser] = await db
      .insert(users)
      .values({
        uid,
        email,
        registrationNumber,
        fullName,
        primaryRole: 'STUDENT',
        accountStatus: 'ACTIVE',
        passwordHash: defaultPass,
        mustChangePassword: true,
        emailVerifiedAt: null,
        emailVerificationRequired: true,
        requiresProfileCompletion: true,
        campusId: campus?.id ?? campusId,
        departmentId: department?.id ?? 'dept-computing',
      })
      .returning();

    const profileId = `sis-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const [profile] = await db
      .insert(studentProfiles)
      .values({
        id: profileId,
        userId: createdUser.id,
        registrationNumber,
        fullName,
        email,
        gender,
        phoneNumber: phoneNumber || null,
        campusId: campus?.id ?? campusId,
        campusName: campus?.name ?? 'Nairobi Main Campus',
        departmentId: department?.id ?? 'dept-computing',
        departmentName: department?.name ?? 'School of Computing & Informatics',
        programmeId: programme?.id ?? programmeId,
        programmeName: programme?.name ?? 'Diploma in Information Communication Technology (Level 6)',
        intakeName,
        admissionDate: new Date(),
        status: 'ADMITTED',
        profileCompleted: false,
      })
      .returning();

    await db.insert(studentStatusHistory).values({
      id: `sth-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      studentId: profileId,
      previousStatus: null,
      newStatus: 'ADMITTED',
      reason: 'Student profile created and official registration number generated.',
      changedById: staff.id,
      changedByName: staff.fullName,
    });

    if (req.body?.guardianName) {
      await db.insert(studentGuardians).values({
        id: `grd-${Date.now()}`,
        studentId: profileId,
        fullName: String(req.body.guardianName),
        relationship: String(req.body.guardianRelationship || 'Guardian'),
        phoneNumber: String(req.body.guardianPhone || ''),
        email: String(req.body.guardianEmail || ''),
        isPrimary: true,
        portalAccess: false,
      });
    }

    res.status(201).json({ success: true, data: profile });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create student record.',
    });
  }
});

router.post('/students/bulk-validate', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_CREATE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Bulk student validation requires Registrar, Admissions Officer, Principal, or Admin role.',
      });
      return;
    }

    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    const year = req.body?.year ? Number(req.body.year) : 2026;
    const result = await validateBulkStudentsForPostgres(csvText, year);

    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to validate student CSV.',
    });
  }
});

router.post('/students/bulk-import', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_CREATE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Bulk student database import requires Registrar, Admissions Officer, Principal, or Admin role.',
      });
      return;
    }

    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    const year = req.body?.year ? Number(req.body.year) : 2026;
    const commitValidOnly = Boolean(req.body?.commitValidOnly);

    const result = await commitBulkStudentsToPostgres(
      { id: staff.id, fullName: staff.fullName },
      csvText,
      year,
      commitValidOnly
    );

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to import student CSV.';
    const status = message.includes('Validation found') || message.includes('CSV') || message.includes('No valid')
      ? 400
      : 500;
    res.status(status).json({
      success: false,
      error: message,
    });
  }
});

async function resolveOwnStudentProfile(req: Request) {
  const portal = req.portalUser;
  if (!portal) return null;
  if (portal.pgUserId) {
    const [byUid] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, portal.pgUserId))
      .limit(1);
    if (byUid) return byUid;
  }
  if (portal.registrationNumber) {
    const [byReg] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.registrationNumber, portal.registrationNumber))
      .limit(1);
    if (byReg) return byReg;
  }
  if (portal.email) {
    const [byEmail] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.email, portal.email.toLowerCase()))
      .limit(1);
    if (byEmail) return byEmail;
  }
  return null;
}

async function buildStudentDetailPayload(
  profile: typeof studentProfiles.$inferSelect,
  role: string,
  isOwn: boolean
) {
  const tabPerms = getTabPermissions(role, isOwn);
  const [portalAccount] = await db
    .select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      primaryRole: users.primaryRole,
      accountStatus: users.accountStatus,
      mfaEnabled: users.mfaEnabled,
      mustChangePassword: users.mustChangePassword,
      lastLoginAt: users.lastLoginAt,
    })
    .from(users)
    .where(eq(users.id, profile.userId))
    .limit(1);

  const guardians = await db
    .select()
    .from(studentGuardians)
    .where(eq(studentGuardians.studentId, profile.id));
  const emergencyContacts = await db
    .select()
    .from(studentEmergencyContacts)
    .where(eq(studentEmergencyContacts.studentId, profile.id));
  const statusHistory = await db
    .select()
    .from(studentStatusHistory)
    .where(eq(studentStatusHistory.studentId, profile.id))
    .orderBy(desc(studentStatusHistory.effectiveAt));
  const changeRequests = await db
    .select()
    .from(studentChangeRequests)
    .where(eq(studentChangeRequests.studentId, profile.id))
    .orderBy(desc(studentChangeRequests.createdAt));

  const store = getDb();
  const docs = store.documents.filter(
    (d) =>
      d.recipientEmail?.toLowerCase() === profile.email.toLowerCase() ||
      d.recipientLabel.toLowerCase().includes(profile.fullName.toLowerCase()) ||
      d.confidentiality === 'PUBLIC'
  );
  const registeredUnits = await fetchRegisteredUnitsForStudent(profile.id);
  const consentPrefs = store.guardianConsentPrefs ?? {};

  return {
    profile: sanitizeStudentRow(profile, role, isOwn),
    portalAccount,
    guardians: guardians.map((g) => ({
      ...g,
      consentPref: consentPrefs[g.id] ?? null,
    })),
    emergencyContacts,
    statusHistory,
    changeRequests,
    documents: docs.map((d) => ({
      id: d.id,
      title: d.title,
      referenceNumber: d.referenceNumber,
      category: d.category,
      status: d.status,
      issuedAt: d.issuedAt,
    })),
    registeredUnits,
    permissions: tabPerms,
  };
}

router.get('/students/me', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';
    const profile = await resolveOwnStudentProfile(req);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student master profile not found for current session.' });
      return;
    }
    const data = await buildStudentDetailPayload(profile, role, true);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load own student profile.',
    });
  }
});

router.patch('/students/me', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const profile = await resolveOwnStudentProfile(req);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student master profile not found for current session.' });
      return;
    }
    const [updated] = await db
      .update(studentProfiles)
      .set({
        phoneNumber: req.body?.phoneNumber !== undefined ? String(req.body.phoneNumber) : profile.phoneNumber,
        alternatePhone: req.body?.alternatePhone !== undefined ? String(req.body.alternatePhone) : profile.alternatePhone,
        address: req.body?.address !== undefined ? String(req.body.address) : profile.address,
        nationality: req.body?.nationality !== undefined ? String(req.body.nationality) : profile.nationality,
        profileCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(studentProfiles.id, profile.id))
      .returning();

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update own student profile.',
    });
  }
});

router.get('/students/:id', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);

    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }

    const isOwn = Boolean(
      (portal?.pgUserId && profile.userId === portal.pgUserId) ||
        (portal?.email && profile.email.toLowerCase() === portal.email.toLowerCase())
    );
    if (!isOwn && !(staff && SIS_VIEW_ROLES.has(staff.role))) {
      res.status(403).json({ success: false, error: 'Access denied to this student profile.' });
      return;
    }

    const data = await buildStudentDetailPayload(profile, role, isOwn);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load student master profile.',
    });
  }
});

router.get('/students/:id/academic-export', academicExportLimiter, async (req: Request, res: Response) => {
  try {
    const rawId = String(req.params.id ?? '').trim();
    if (!rawId || rawId.length > 120) {
      res.status(400).json({ success: false, error: 'Invalid student profile identifier.' });
      return;
    }

    const format = parseExportFormat(req.query.format, 'pdf');
    if (!format) {
      res.status(400).json({ success: false, error: 'Unsupported export format. Use "pdf" or "csv".' });
      return;
    }

    const kind = parseReportKind(req.query.type, 'report');
    if (!kind) {
      res.status(400).json({ success: false, error: 'Unsupported export type. Use "report" or "transcript".' });
      return;
    }

    const staff = req.staffUser;
    const portal = req.portalUser;
    if (!staff && !portal) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }

    const hasStaffExportRole = Boolean(staff && SIS_ACADEMIC_EXPORT_ROLES.has(staff.role));
    const isPortalStudent = portal?.primaryRole?.toUpperCase() === 'STUDENT';
    if (!hasStaffExportRole && !isPortalStudent) {
      res.status(403).json({
        success: false,
        error: 'Your role is not authorized to export student academic records.',
      });
      return;
    }

    if (!isPostgresConfigured()) {
      res.status(503).json({
        success: false,
        error: 'Student records database is currently unavailable.',
      });
      return;
    }

    await ensurePostgresSeeded();

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, rawId))
      .limit(1);

    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }

    const isOwn = Boolean(
      (portal?.pgUserId && profile.userId === portal.pgUserId) ||
        (portal?.email && profile.email.toLowerCase() === portal.email.toLowerCase()) ||
        (portal?.registrationNumber &&
          profile.registrationNumber.toUpperCase() === portal.registrationNumber.toUpperCase())
    );

    if (!isOwn && !hasStaffExportRole) {
      res.status(403).json({
        success: false,
        error: 'Access denied: you are not authorized to export this student academic record.',
      });
      return;
    }

    if (
      !isOwn &&
      staff &&
      (staff.role === 'HOD' || staff.role === 'LECTURER') &&
      staff.departmentId &&
      profile.departmentId &&
      staff.departmentId !== profile.departmentId
    ) {
      res.status(403).json({
        success: false,
        error: 'Access denied: you may only export academic records for students in your department.',
      });
      return;
    }

    const [portalAccount] = await db
      .select({ uid: users.uid })
      .from(users)
      .where(eq(users.id, profile.userId))
      .limit(1);

    const reportData = await buildAcademicReportData(
      {
        studentId: portalAccount?.uid ?? profile.id,
        pgUserId: profile.userId,
        studentRegNo: profile.registrationNumber,
        studentName: profile.fullName,
        departmentId: profile.departmentId ?? null,
      },
      {
        email: profile.email,
        programmeName: profile.programmeName,
        campusName: profile.campusName,
        departmentName: profile.departmentName,
        intakeName: profile.intakeName,
        studentStatus: profile.status,
        admissionDate: profile.admissionDate ? profile.admissionDate.toISOString() : null,
      }
    );

    if (staff) {
      const store = getDb();
      appendStaffAuditLog(store, {
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        action:
          kind === 'transcript'
            ? format === 'csv'
              ? 'SIS_STUDENT_TRANSCRIPT_EXPORTED_CSV'
              : 'SIS_STUDENT_TRANSCRIPT_EXPORTED_PDF'
            : format === 'csv'
            ? 'SIS_STUDENT_REPORT_EXPORTED_CSV'
            : 'SIS_STUDENT_REPORT_EXPORTED_PDF',
        description: `Exported ${kind} (${format.toUpperCase()}) for ${profile.registrationNumber}.`,
        campusId: profile.campusId,
        departmentId: profile.departmentId,
      });
      saveDb(store);
    }

    if (format === 'csv') {
      const { content, filename } = generateAcademicReportCsv(reportData, kind);
      sendExportFile(res, { format: 'csv', content, filename });
      return;
    }

    const { buffer, filename } = generateAcademicReportPdf(reportData, kind);
    sendExportFile(res, { format: 'pdf', buffer, filename });
  } catch {
    res.status(500).json({
      success: false,
      error: 'Unable to export student academic record.',
    });
  }
});

router.patch('/students/:id', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }
    const isOwn = Boolean(
      (portal?.pgUserId && profile.userId === portal.pgUserId) ||
        (portal?.email && profile.email.toLowerCase() === portal.email.toLowerCase())
    );
    const perms = getTabPermissions(role, isOwn);
    if (!perms.canEditPersonal) {
      res.status(403).json({ success: false, error: 'Not authorized to update personal details.' });
      return;
    }

    const [updated] = await db
      .update(studentProfiles)
      .set({
        phoneNumber: req.body?.phoneNumber !== undefined ? String(req.body.phoneNumber) : profile.phoneNumber,
        alternatePhone: req.body?.alternatePhone !== undefined ? String(req.body.alternatePhone) : profile.alternatePhone,
        address: req.body?.address !== undefined ? String(req.body.address) : profile.address,
        nationality: req.body?.nationality !== undefined ? String(req.body.nationality) : profile.nationality,
        profileCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(studentProfiles.id, profile.id))
      .returning();

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update student profile.',
    });
  }
});

router.post('/students/:id/guardians', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student not found.' });
      return;
    }
    const isOwn = Boolean(portal?.pgUserId && profile.userId === portal.pgUserId);
    if (!getTabPermissions(role, isOwn).canManageGuardians) {
      res.status(403).json({ success: false, error: 'Not authorized to manage guardian links.' });
      return;
    }

    const [created] = await db
      .insert(studentGuardians)
      .values({
        id: `grd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        studentId: profile.id,
        fullName: String(req.body?.fullName ?? '').trim(),
        relationship: String(req.body?.relationship ?? 'Guardian').trim(),
        phoneNumber: String(req.body?.phoneNumber ?? '').trim(),
        email: String(req.body?.email ?? '').trim(),
        portalAccess: Boolean(req.body?.portalAccess),
        consentRecordedAt: req.body?.portalAccess ? new Date() : null,
      })
      .returning();

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to add guardian.',
    });
  }
});

router.get('/change-requests', async (req, res) => {
  try {
    if (!isPostgresConfigured()) {
      res.json({ success: true, data: [] });
      return;
    }
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const isStaffViewer = Boolean(staff && SIS_VIEW_ROLES.has(staff.role));

    const rows = await db
      .select({
        id: studentChangeRequests.id,
        studentId: studentChangeRequests.studentId,
        changeType: studentChangeRequests.changeType,
        status: studentChangeRequests.status,
        reason: studentChangeRequests.reason,
        requestedById: studentChangeRequests.requestedById,
        requestedByName: studentChangeRequests.requestedByName,
        reviewedById: studentChangeRequests.reviewedById,
        reviewedByName: studentChangeRequests.reviewedByName,
        reviewComment: studentChangeRequests.reviewComment,
        effectiveDate: studentChangeRequests.effectiveDate,
        reviewedAt: studentChangeRequests.reviewedAt,
        createdAt: studentChangeRequests.createdAt,
        studentName: studentProfiles.fullName,
        registrationNumber: studentProfiles.registrationNumber,
        programmeName: studentProfiles.programmeName,
        campusName: studentProfiles.campusName,
        departmentId: studentProfiles.departmentId,
        studentUserId: studentProfiles.userId,
      })
      .from(studentChangeRequests)
      .innerJoin(studentProfiles, eq(studentChangeRequests.studentId, studentProfiles.id))
      .orderBy(desc(studentChangeRequests.createdAt));

    const statusFilter = String(req.query.status ?? 'ALL').trim().toUpperCase();

    const scoped = rows.filter((row) => {
      if (!isStaffViewer) {
        if (!portal?.pgUserId || row.studentUserId !== portal.pgUserId) return false;
      } else if (
        staff &&
        (staff.role === 'HOD' || staff.role === 'LECTURER') &&
        staff.departmentId &&
        row.departmentId &&
        row.departmentId !== staff.departmentId
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && row.status.toUpperCase() !== statusFilter) return false;
      return true;
    });

    res.json({ success: true, data: scoped });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load student change requests.',
    });
  }
});

router.post('/students/:id/change-requests', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }

    const isOwn = Boolean(portal?.pgUserId && profile.userId === portal.pgUserId);
    if (!getTabPermissions(role, isOwn).canRequestChanges) {
      res.status(403).json({ success: false, error: 'Not authorized to submit lifecycle change requests.' });
      return;
    }

    const changeType = String(req.body?.changeType ?? 'DEFERMENT').toUpperCase();
    const reason = String(req.body?.reason ?? '').trim();
    if (!reason) {
      res.status(400).json({ success: false, error: 'Please provide a reason for this request.' });
      return;
    }

    const [created] = await db
      .insert(studentChangeRequests)
      .values({
        id: `scr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        studentId: profile.id,
        changeType,
        status: 'REQUESTED',
        reason,
        requestedById: staff?.id ?? portal?.uid ?? 'self',
        requestedByName: staff?.fullName ?? portal?.fullName ?? profile.fullName,
        effectiveDate: req.body?.effectiveDate ? new Date(String(req.body.effectiveDate)) : new Date(),
        metadata: req.body?.metadata ?? {},
      })
      .returning();

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to submit change request.',
    });
  }
});

router.post('/change-requests/:requestId/decide', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_APPROVE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Only Registrar, Principal, or HOD may approve or reject student lifecycle transitions.',
      });
      return;
    }

    const decision = String(req.body?.decision ?? '').toUpperCase();
    const reviewComment = String(req.body?.comment ?? '').trim();
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      res.status(400).json({ success: false, error: 'Decision must be APPROVED or REJECTED.' });
      return;
    }

    const [changeReq] = await db
      .select()
      .from(studentChangeRequests)
      .where(eq(studentChangeRequests.id, String(req.params.requestId)))
      .limit(1);

    if (!changeReq) {
      res.status(404).json({ success: false, error: 'Change request not found.' });
      return;
    }

    const [student] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, changeReq.studentId))
      .limit(1);

    if (!student) {
      res.status(404).json({ success: false, error: 'Linked student record missing.' });
      return;
    }

    const now = new Date();
    const finalReqStatus = decision === 'APPROVED' ? 'COMPLETED' : 'REJECTED';

    await db.transaction(async (tx) => {
      await tx
        .update(studentChangeRequests)
        .set({
          status: finalReqStatus,
          reviewedById: staff.id,
          reviewedByName: staff.fullName,
          reviewComment: reviewComment || (decision === 'APPROVED' ? 'Approved by Academic Registry' : 'Declined'),
          reviewedAt: now,
          completedAt: decision === 'APPROVED' ? now : null,
          updatedAt: now,
        })
        .where(eq(studentChangeRequests.id, changeReq.id));

      if (decision === 'APPROVED') {
        let nextStatus = student.status;
        let nextCampusName = student.campusName;
        let nextCampusId = student.campusId;
        let nextProgrammeName = student.programmeName;
        let nextProgrammeId = student.programmeId;
        let completionDate = student.completionDate;
        let graduationDate = student.graduationDate;

        const meta = (changeReq.metadata ?? {}) as Record<string, string>;
        const store = getDb();

        if (changeReq.changeType === 'DEFERMENT') {
          nextStatus = 'DEFERRED';
        } else if (changeReq.changeType === 'RESUMPTION') {
          nextStatus = 'ACTIVE';
        } else if (changeReq.changeType === 'WITHDRAWAL') {
          nextStatus = 'WITHDRAWN';
        } else if (changeReq.changeType === 'GRADUATION') {
          nextStatus = 'GRADUATED';
          completionDate = completionDate ?? now;
          graduationDate = now;
        } else if (changeReq.changeType === 'PROGRAMME_TRANSFER' && meta.targetProgrammeId) {
          const prog = store.programmes.find((p) => p.id === meta.targetProgrammeId);
          if (prog) {
            nextProgrammeId = prog.id;
            nextProgrammeName = prog.name;
          }
        } else if (changeReq.changeType === 'CAMPUS_TRANSFER' && meta.targetCampusId) {
          const cmp = store.campuses.find((c) => c.id === meta.targetCampusId);
          if (cmp) {
            nextCampusId = cmp.id;
            nextCampusName = cmp.name;
          }
        }

        await tx
          .update(studentProfiles)
          .set({
            status: nextStatus,
            campusId: nextCampusId,
            campusName: nextCampusName,
            programmeId: nextProgrammeId,
            programmeName: nextProgrammeName,
            completionDate,
            graduationDate,
            updatedAt: now,
          })
          .where(eq(studentProfiles.id, student.id));

        await tx.insert(studentStatusHistory).values({
          id: `sth-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          studentId: student.id,
          previousStatus: student.status,
          newStatus: nextStatus,
          reason: `${changeReq.changeType}: ${changeReq.reason}${reviewComment ? ` (${reviewComment})` : ''}`,
          changedById: staff.id,
          changedByName: staff.fullName,
          effectiveAt: now,
        });
      }
    });

    await db.insert(notifications).values({
      id: `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      recipientUserId: student.userId,
      category: 'ACADEMIC',
      priority: 'HIGH',
      title: `SIS Request ${decision === 'APPROVED' ? 'Approved' : 'Declined'}: ${changeReq.changeType.replaceAll('_', ' ')}`,
      message: `Your ${changeReq.changeType.replaceAll('_', ' ').toLowerCase()} request was ${decision.toLowerCase()} by ${staff.fullName}.`,
      senderName: 'Office of the Academic Registrar',
    });

    res.json({ success: true, data: { status: finalReqStatus } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to process change request decision.',
    });
  }
});

router.patch('/students/:id/guardians/:guardianId/consent', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }

    const isOwn = Boolean(
      (portal?.pgUserId && profile.userId === portal.pgUserId) ||
        (portal?.email && profile.email.toLowerCase() === portal.email.toLowerCase())
    );
    if (!isOwn && !['REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ADMIN'].includes(role)) {
      res.status(403).json({ success: false, error: 'Only the student or Academic Registrar can manage guardian consent.' });
      return;
    }

    const [guardian] = await db
      .select()
      .from(studentGuardians)
      .where(
        and(
          eq(studentGuardians.id, String(req.params.guardianId)),
          eq(studentGuardians.studentId, profile.id)
        )
      )
      .limit(1);

    const portalAccess = Boolean(req.body?.portalAccess);
    const canViewAttendance = portalAccess && Boolean(req.body?.canViewAttendance ?? true);
    const canViewFees = portalAccess && Boolean(req.body?.canViewFees ?? true);
    const canViewResults = portalAccess && Boolean(req.body?.canViewResults ?? true);
    const canReceiveNotices = portalAccess && Boolean(req.body?.canReceiveNotices ?? true);
    const nowIso = new Date().toISOString();

    if (guardian) {
      await db
        .update(studentGuardians)
        .set({
          portalAccess,
          consentRecordedAt: portalAccess ? new Date() : null,
        })
        .where(eq(studentGuardians.id, guardian.id));
    }

    const store = getDb();
    if (!store.guardianConsentPrefs) {
      store.guardianConsentPrefs = {};
    }
    const pref: GuardianConsentPref = {
      guardianId: String(req.params.guardianId),
      studentId: profile.id,
      portalAccess,
      canViewAttendance,
      canViewFees,
      canViewResults,
      canReceiveNotices,
      updatedAt: nowIso,
      revokedAt: portalAccess ? null : nowIso,
    };
    store.guardianConsentPrefs[pref.guardianId] = pref;

    syncGuardianConsentToStakeholderState({
      studentRegNo: profile.registrationNumber,
      guardianName: guardian?.fullName ?? String(req.body?.guardianName ?? 'Verified Guardian'),
      portalAccess,
      canViewAttendance,
      canViewFees,
      canViewResults,
      canReceiveNotices,
    });

    appendStaffAuditLog(store, {
      actorId: staff?.id ?? portal?.uid ?? profile.id,
      actorName: staff?.fullName ?? portal?.fullName ?? profile.fullName,
      actorRole: role,
      action: portalAccess ? 'SIS_GUARDIAN_CONSENT_GRANTED' : 'SIS_GUARDIAN_CONSENT_REVOKED',
      description: `${portalAccess ? 'Granted' : 'Revoked'} guardian consent for ${profile.registrationNumber} (guardian ${pref.guardianId}).`,
      campusId: profile.campusId,
      departmentId: profile.departmentId,
    });
    saveDb(store);

    res.json({ success: true, data: pref });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to update guardian consent.',
    });
  }
});

router.post('/students/:id/registration-check', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }

    const isOwn = Boolean(
      (portal?.pgUserId && profile.userId === portal.pgUserId) ||
        (portal?.email && profile.email.toLowerCase() === portal.email.toLowerCase())
    );
    if (!isOwn && !(staff && SIS_VIEW_ROLES.has(role))) {
      res.status(403).json({ success: false, error: 'Access denied to registration eligibility check.' });
      return;
    }

    const blockers: string[] = [];
    const statusOk = profile.status === 'ACTIVE';
    if (!statusOk) {
      blockers.push(`Student status is ${profile.status}; must be ACTIVE to register for semester units.`);
    }

    const store = getDb();
    const account = store.financeStudentAccounts.find(
      (a) =>
        a.studentId === profile.id ||
        a.studentRegNo.toUpperCase() === profile.registrationNumber.toUpperCase()
    );
    let feePercentPaid = 100;
    if (account) {
      const charges = store.financeLedgerCharges.filter(
        (c) => c.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase()
      );
      const totalFees = Math.max(
        0,
        charges.length > 0 ? charges.reduce((s, c) => s + c.amount, 0) : account.totalFees
      );
      const totalPaid = store.financePayments
        .filter(
          (p) =>
            p.status === 'CONFIRMED' &&
            p.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase()
        )
        .reduce((s, p) => s + p.amount, 0);
      feePercentPaid = totalFees > 0 ? Math.round((totalPaid / totalFees) * 100) : 100;
    } else if ((profile.feeBalanceKes ?? 0) > 0) {
      feePercentPaid = 0;
    }

    const feeCleared = feePercentPaid >= 50;
    if (!feeCleared) {
      blockers.push(`Minimum 50% fee payment required before unit registration (currently ${feePercentPaid}% paid).`);
    }

    const requestedCredits = Math.max(0, Number(req.body?.requestedCredits ?? req.body?.credits ?? 0));
    const currentUnits = await fetchRegisteredUnitsForStudent(profile.id);
    const existingCredits = currentUnits.reduce((sum, u) => sum + u.credits, 0);
    const creditsTotal = existingCredits + requestedCredits;
    const creditsOk = creditsTotal <= 24;
    if (!creditsOk) {
      blockers.push(`Credit load ${creditsTotal} exceeds the 24-credit semester maximum.`);
    }

    const today = new Date().toISOString().slice(0, 10);
    const studentLoans = (store.libraryState?.loans ?? []).filter(
      (l) => l.borrowerRegNo.toUpperCase() === profile.registrationNumber.toUpperCase()
    );
    const overdueLoans = studentLoans.filter(
      (l) =>
        l.status === 'OVERDUE' ||
        (l.status === 'BORROWED' && l.dueDate < today)
    );
    const totalLibraryFinesKes = studentLoans.reduce((sum, l) => sum + Number(l.fineAmount ?? 0), 0);
    const libraryClear = overdueLoans.length === 0 && totalLibraryFinesKes <= 0;
    if (!libraryClear) {
      blockers.push(
        `Library hold active: ${overdueLoans.length} overdue item(s), KES ${totalLibraryFinesKes} unpaid fine(s).`
      );
    }

    res.json({
      success: true,
      data: {
        studentId: profile.id,
        studentRegNo: profile.registrationNumber,
        eligible: blockers.length === 0,
        blockers,
        checks: {
          statusOk,
          currentStatus: profile.status,
          feePercentPaid,
          feeCleared,
          existingCredits,
          requestedCredits,
          creditsTotal,
          creditsOk,
          libraryClear,
          overdueLoansCount: overdueLoans.length,
          totalLibraryFinesKes,
        },
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to run registration eligibility check.',
    });
  }
});

router.get('/transcripts/requests', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';
    const store = getDb();
    const all = store.sisTranscriptRequests ?? [];

    const isStaffViewer = Boolean(staff && SIS_VIEW_ROLES.has(role));
    const items = isStaffViewer
      ? all
      : all.filter(
          (r) =>
            r.requestedById === (portal?.uid ?? staff?.id) ||
            (portal?.registrationNumber &&
              r.studentRegNo.toUpperCase() === portal.registrationNumber.toUpperCase())
        );

    res.json({ success: true, data: { items } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load transcript requests.',
    });
  }
});

router.post('/transcripts/requests', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const studentIdInput = String(req.body?.studentId ?? '').trim();
    const regNoInput = String(req.body?.studentRegNo ?? portal?.registrationNumber ?? '')
      .trim()
      .toUpperCase();
    const purpose = String(req.body?.purpose ?? '').trim();
    const destinationEmail = req.body?.destinationEmail
      ? String(req.body.destinationEmail).trim()
      : undefined;
    const copies = Math.max(1, Math.min(10, Number(req.body?.copies ?? 1)));

    if (!purpose) {
      res.status(400).json({ success: false, error: 'Purpose for official transcript request is required.' });
      return;
    }

    let profile: typeof studentProfiles.$inferSelect | null = null;
    if (studentIdInput) {
      const [found] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.id, studentIdInput))
        .limit(1);
      profile = found ?? null;
    } else if (regNoInput) {
      const [found] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.registrationNumber, regNoInput))
        .limit(1);
      profile = found ?? null;
    } else {
      profile = await resolveOwnStudentProfile(req);
    }

    const isStaffAllowed = Boolean(
      staff && ['REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN', 'ADMIN'].includes(role)
    );
    const isOwn = Boolean(
      profile &&
        ((portal?.pgUserId && profile.userId === portal.pgUserId) ||
          (portal?.email && profile.email.toLowerCase() === portal.email.toLowerCase()) ||
          (portal?.registrationNumber &&
            profile.registrationNumber.toUpperCase() === portal.registrationNumber.toUpperCase()))
    );

    if (!isOwn && !isStaffAllowed) {
      res.status(403).json({
        success: false,
        error: 'Not authorized to request a transcript for another student.',
      });
      return;
    }

    const resolvedRegNo = profile?.registrationNumber ?? regNoInput;
    if (!resolvedRegNo) {
      res.status(400).json({ success: false, error: 'Valid student registration number is required.' });
      return;
    }

    const store = getDb();
    if (!store.sisTranscriptRequests) {
      store.sisTranscriptRequests = [];
    }
    const actorId = staff?.id ?? portal?.uid ?? profile?.id ?? 'unknown';
    const actorName = staff?.fullName ?? portal?.fullName ?? profile?.fullName ?? 'Student';

    const record: SisTranscriptRequestRecord = {
      id: `TRQ-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      studentId: profile?.id ?? resolvedRegNo,
      studentRegNo: resolvedRegNo,
      studentName: profile?.fullName ?? String(req.body?.studentName ?? actorName),
      purpose,
      destinationEmail,
      copies,
      status: 'REQUESTED',
      requestedById: actorId,
      requestedByName: actorName,
      createdAt: new Date().toISOString(),
    };

    store.sisTranscriptRequests.unshift(record);
    appendStaffAuditLog(store, {
      actorId,
      actorName,
      actorRole: role,
      action: 'SIS_TRANSCRIPT_REQUESTED',
      description: `Requested ${copies} transcript copy/copies for ${resolvedRegNo} (${purpose}).`,
      campusId: profile?.campusId ?? null,
      departmentId: profile?.departmentId ?? null,
    });
    saveDb(store);

    res.status(201).json({ success: true, data: record });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to submit transcript request.',
    });
  }
});

router.post('/transcripts/requests/:requestId/approve', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !TRANSCRIPT_APPROVE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Transcript approval requires Registrar, Principal, Deputy Principal, or Academic Dean authorization.',
      });
      return;
    }

    const store = getDb();
    const reqItem = (store.sisTranscriptRequests ?? []).find(
      (r) => r.id === String(req.params.requestId)
    );
    if (!reqItem) {
      res.status(404).json({ success: false, error: 'Transcript request not found.' });
      return;
    }

    if (reqItem.requestedById === staff.id) {
      res.status(403).json({
        success: false,
        error: 'Dual-control violation: the requester cannot approve or issue their own transcript request.',
      });
      return;
    }

    if (reqItem.status === 'ISSUED' || reqItem.status === 'REJECTED') {
      res.status(409).json({
        success: false,
        error: `Transcript request is already finalized (${reqItem.status}).`,
      });
      return;
    }

    const decision = String(req.body?.decision ?? 'APPROVE').toUpperCase();
    const issueNow = Boolean(req.body?.issue);
    const comment = String(req.body?.comment ?? '').trim();

    if (decision === 'REJECT' && !comment) {
      res.status(400).json({ success: false, error: 'A review comment is required when rejecting a transcript request.' });
      return;
    }

    reqItem.status =
      decision === 'REJECT' ? 'REJECTED' : issueNow ? 'ISSUED' : 'APPROVED';
    reqItem.approvedById = staff.id;
    reqItem.approvedByName = staff.fullName;
    reqItem.reviewComment = comment || (decision === 'REJECT' ? 'Declined' : 'Approved by Academic Registry');
    reqItem.reviewedAt = new Date().toISOString();
    if (reqItem.status === 'APPROVED' || reqItem.status === 'ISSUED') {
      reqItem.verificationCode =
        reqItem.verificationCode ?? `TRV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    }

    appendStaffAuditLog(store, {
      actorId: staff.id,
      actorName: staff.fullName,
      actorRole: staff.role,
      action: `SIS_TRANSCRIPT_${reqItem.status}`,
      description: `Transcript request ${reqItem.id} for ${reqItem.studentRegNo} marked ${reqItem.status}.`,
    });
    saveDb(store);

    res.json({ success: true, data: reqItem });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to review transcript request.',
    });
  }
});

router.get('/reports/enrolment', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_VIEW_ROLES.has(staff.role)) {
      res.status(403).json({ success: false, error: 'SIS reports require authorized staff access.' });
      return;
    }
    const rows = await db.select().from(studentProfiles);

    const byCampus: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    const byProgramme: Record<string, number> = {};

    for (const s of rows) {
      const cName = s.campusName || 'Unassigned Campus';
      byCampus[cName] = (byCampus[cName] ?? 0) + 1;
      byStatus[s.status] = (byStatus[s.status] ?? 0) + 1;
      const pName = s.programmeName || 'Unassigned Programme';
      byProgramme[pName] = (byProgramme[pName] ?? 0) + 1;
    }

    res.json({
      success: true,
      data: {
        totalRecords: rows.length,
        byCampus,
        byStatus,
        byProgramme,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to compute enrolment reports.',
    });
  }
});

router.get('/registrar/overview', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_VIEW_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Academic Registrar overview requires authorized staff access.',
      });
      return;
    }

    const store = getDb();
    let enrolledStudents: Array<{
      id: string;
      registrationNumber: string;
      fullName: string;
      programmeName: string;
      campusName: string;
      status: string;
      admissionDate: string;
    }> = [];

    if (isPostgresConfigured()) {
      const pgRows = await db
        .select({
          id: studentProfiles.id,
          registrationNumber: studentProfiles.registrationNumber,
          fullName: studentProfiles.fullName,
          programmeName: studentProfiles.programmeName,
          campusName: studentProfiles.campusName,
          status: studentProfiles.status,
          admissionDate: studentProfiles.admissionDate,
          createdAt: studentProfiles.createdAt,
        })
        .from(studentProfiles)
        .orderBy(desc(studentProfiles.createdAt));

      enrolledStudents = pgRows.map((row) => ({
        id: row.id,
        registrationNumber: row.registrationNumber,
        fullName: row.fullName,
        programmeName: row.programmeName || 'Unassigned Programme',
        campusName: row.campusName || 'Nairobi Main Campus',
        status: row.status,
        admissionDate: row.admissionDate
          ? new Date(row.admissionDate).toISOString()
          : row.createdAt.toISOString(),
      }));
    } else {
      enrolledStudents = store.studentAccounts.map((acc) => ({
        id: acc.id,
        registrationNumber: acc.admissionNumber,
        fullName: acc.fullName,
        programmeName: acc.programme,
        campusName: acc.campusName,
        status: acc.status,
        admissionDate: acc.createdAt,
      }));
    }

    let changeRequests: Array<Record<string, unknown>> = [];
    if (isPostgresConfigured()) {
      const crRows = await db
        .select({
          id: studentChangeRequests.id,
          studentId: studentChangeRequests.studentId,
          changeType: studentChangeRequests.changeType,
          status: studentChangeRequests.status,
          reason: studentChangeRequests.reason,
          requestedByName: studentChangeRequests.requestedByName,
          reviewedByName: studentChangeRequests.reviewedByName,
          reviewComment: studentChangeRequests.reviewComment,
          effectiveDate: studentChangeRequests.effectiveDate,
          createdAt: studentChangeRequests.createdAt,
          studentName: studentProfiles.fullName,
          registrationNumber: studentProfiles.registrationNumber,
          programmeName: studentProfiles.programmeName,
          campusName: studentProfiles.campusName,
        })
        .from(studentChangeRequests)
        .innerJoin(studentProfiles, eq(studentChangeRequests.studentId, studentProfiles.id))
        .orderBy(desc(studentChangeRequests.createdAt));
      changeRequests = crRows;
    }

    let certificates: unknown[] = [];
    try {
      certificates = await registrationIssuancesService.list(staff, 'CERT');
    } catch {
      certificates = [];
    }

    const activeRegistrar = store.staffAccounts.find(
      (s) => s.role === 'REGISTRAR' && s.status === 'ACTIVE'
    );

    res.json({
      success: true,
      data: {
        chiefRegistrarName: activeRegistrar?.fullName ?? staff.fullName,
        enrolledStudents,
        changeRequests,
        transcriptRequests: store.sisTranscriptRequests ?? [],
        certificates,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load Registrar overview.',
    });
  }
});

router.post('/registrar/certificates', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (
      !staff ||
      (!staff.permissions.includes(STAFF_PERMISSIONS.CERTIFICATES_ISSUE) &&
        !['REGISTRAR', 'ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(staff.role))
    ) {
      res.status(403).json({
        success: false,
        error: 'Certificate issuance permission is required.',
      });
      return;
    }

    const recipientName = String(req.body?.recipientName ?? '').trim();
    const programmeOrRole = String(req.body?.programmeOrRole ?? '').trim();
    const identifierReference = String(req.body?.identifierReference ?? '').trim();
    const department = String(req.body?.department ?? 'Academic Registry').trim();
    const campus = String(req.body?.campus ?? 'Nairobi Main Campus').trim();
    const year = Number(req.body?.year ?? new Date().getFullYear());

    if (!recipientName || !identifierReference || !programmeOrRole) {
      res.status(400).json({
        success: false,
        error: 'Recipient name, student registration number, and programme title are required.',
      });
      return;
    }

    const certActor = staff.permissions.includes(STAFF_PERMISSIONS.CERTIFICATES_ISSUE)
      ? staff
      : { ...staff, permissions: [...staff.permissions, STAFF_PERMISSIONS.CERTIFICATES_ISSUE] };

    const issued = await registrationIssuancesService.issue(certActor, {
      recordType: 'CERT',
      year,
      institutionCode: 'HCA',
      recipientName,
      identifierReference,
      department,
      programmeOrRole,
      campus,
    });

    const store = getDb();
    appendStaffAuditLog(store, {
      actorId: staff.id,
      actorName: staff.fullName,
      actorRole: staff.role,
      action: 'REGISTRAR_CERTIFICATE_ISSUED',
      description: `Issued certificate ${issued.registrationNumber} to ${recipientName} (${identifierReference}).`,
    });
    saveDb(store);

    res.status(201).json({ success: true, data: issued });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to issue official certificate.',
    });
  }
});

export default router;
