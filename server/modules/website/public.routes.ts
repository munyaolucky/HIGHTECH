import crypto from 'node:crypto';
import { Router } from 'express';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db as pgDb, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  academicPeriods,
  campuses as pgCampuses,
  departments as pgDepartments,
  programmes as pgProgrammes,
  studentProfiles as pgStudentProfiles,
} from '../../../src/db/schema.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import { createDefaultReceptionState } from '../reception/reception.state.ts';
import type {
  ReceptionDepartment,
  ReceptionEnquiryCategory,
} from '../reception/reception.types.ts';
import { createCampusServicesModuleSeed } from '../operations/operationalDomains.state.ts';
import type { AdmissionsEnquiry } from '../../../src/types/campusServices.ts';
import { websiteService } from './website.service.ts';
import { getStoreLiveStats, homepageCmsService } from './homepageCms.service.ts';
import { buildPublicCampuses, buildPublicProgrammes } from './publicCatalogue.ts';

const router = Router();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function inferEnquiryRouting(rawDepartment: string, rawProgramme: string): {
  routedDepartment: ReceptionDepartment;
  category: ReceptionEnquiryCategory;
} {
  const combined = `${rawDepartment} ${rawProgramme}`.toLowerCase();
  if (combined.includes('finance') || combined.includes('fee') || combined.includes('bursary')) {
    return { routedDepartment: 'FINANCE', category: 'FEES_FINANCE' };
  }
  if (combined.includes('registrar') || combined.includes('transcript') || combined.includes('cert')) {
    return { routedDepartment: 'REGISTRAR', category: 'REGISTRAR' };
  }
  if (combined.includes('exam') || combined.includes('knec') || combined.includes('cdacc')) {
    return { routedDepartment: 'REGISTRAR', category: 'EXAMS' };
  }
  if (combined.includes('hostel') || combined.includes('welfare')) {
    return { routedDepartment: 'STUDENT_AFFAIRS', category: 'HOSTELS' };
  }
  if (combined.includes('hr') || combined.includes('career') || combined.includes('job')) {
    return { routedDepartment: 'HR', category: 'HR' };
  }
  if (combined.includes('principal')) {
    return { routedDepartment: 'PRINCIPALS_OFFICE', category: 'GENERAL' };
  }
  if (combined.includes('admission') || combined.includes('enrol') || rawProgramme.trim()) {
    return { routedDepartment: 'ADMISSIONS', category: 'ADMISSIONS' };
  }
  return { routedDepartment: 'GENERAL', category: 'GENERAL' };
}

/**
 * Unauthenticated Public College Overview & Enquiries APIs.
 * STRICT PRIVACY: Exposes aggregate public institutional metadata only.
 */
router.get('/overview', async (_req, res) => {
  try {
    if (isPostgresConfigured()) {
      try {
        await ensurePostgresSeeded();
      } catch {
        // Proceed cleanly even if initial lazy seed skipped
      }

      const [campusRows, deptRows, progRows, periodRows, studentCountRows] = await Promise.all([
        pgDb
          .select({
            id: pgCampuses.id,
            code: pgCampuses.code,
            name: pgCampuses.name,
            address: pgCampuses.address,
            phone: pgCampuses.phone,
            email: pgCampuses.email,
            isMain: pgCampuses.isMain,
            active: pgCampuses.active,
          })
          .from(pgCampuses)
          .where(eq(pgCampuses.active, true))
          .orderBy(asc(pgCampuses.code)),
        pgDb
          .select({
            id: pgDepartments.id,
            code: pgDepartments.code,
            name: pgDepartments.name,
            facultyName: pgDepartments.facultyName,
            campusId: pgDepartments.campusId,
            active: pgDepartments.active,
          })
          .from(pgDepartments)
          .where(eq(pgDepartments.active, true))
          .orderBy(asc(pgDepartments.code)),
        pgDb
          .select({
            id: pgProgrammes.id,
            code: pgProgrammes.code,
            title: pgProgrammes.title,
            level: pgProgrammes.level,
            examBody: pgProgrammes.examBody,
            departmentId: pgProgrammes.departmentId,
            durationSemesters: pgProgrammes.durationSemesters,
            tuitionPerSemesterKes: pgProgrammes.tuitionPerSemesterKes,
            minimumKcseGrade: pgProgrammes.minimumKcseGrade,
            tvetaApproved: pgProgrammes.tvetaApproved,
            active: pgProgrammes.active,
          })
          .from(pgProgrammes)
          .where(eq(pgProgrammes.active, true))
          .orderBy(asc(pgProgrammes.code)),
        pgDb
          .select({
            id: academicPeriods.id,
            academicYear: academicPeriods.academicYear,
            semesterName: academicPeriods.semesterName,
            intakeCode: academicPeriods.intakeCode,
            registrationOpen: academicPeriods.registrationOpen,
            isCurrent: academicPeriods.isCurrent,
            status: academicPeriods.status,
          })
          .from(academicPeriods)
          .orderBy(desc(academicPeriods.startDate)),
        pgDb.select({ count: sql<number>`count(*)::int` }).from(pgStudentProfiles),
      ]);

      const deptMap = new Map(deptRows.map((d) => [d.id, d.name]));
      const mappedProgrammes = progRows.map((p) => ({
        ...p,
        departmentName: deptMap.get(p.departmentId) || 'Academic Department',
      }));

      res.json({
        success: true,
        data: {
          stats: {
            studentsEnrolled: Number(studentCountRows[0]?.count ?? 0),
            academicProgrammes: mappedProgrammes.length,
            activeCampuses: campusRows.length,
            departmentsCount: deptRows.length,
          },
          campuses: campusRows,
          departments: deptRows,
          programmes: mappedProgrammes,
          periods: periodRows,
        },
      });
      return;
    }

    const store = getDb();
    const activeCampuses = store.campuses.filter((c) => c.active);
    const activeDepts = store.departments.filter((d) => d.active);
    const activeProgs = store.programmes.filter((p) => p.active);
    const deptMap = new Map(activeDepts.map((d) => [d.id, d.name]));

    res.json({
      success: true,
      data: {
        stats: {
          studentsEnrolled: store.studentAccounts.length,
          academicProgrammes: activeProgs.length,
          activeCampuses: activeCampuses.length,
          departmentsCount: activeDepts.length,
        },
        campuses: activeCampuses.map((c, idx) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          address: c.address,
          phone: c.phone,
          email: null,
          isMain: idx === 0,
          active: c.active,
        })),
        departments: activeDepts.map((d) => ({
          id: d.id,
          code: d.code,
          name: d.name,
          facultyName: d.name,
          campusId: d.campusId,
          active: d.active,
        })),
        programmes: activeProgs.map((p) => ({
          id: p.id,
          code: p.code,
          title: p.name,
          level: p.level,
          examBody: 'TVETA / CDACC',
          departmentId: p.departmentId,
          departmentName: deptMap.get(p.departmentId) || 'Academic Department',
          durationSemesters: 6,
          tuitionPerSemesterKes: 28500,
          minimumKcseGrade: p.minimumKcseGrade || 'C-',
          tvetaApproved: true,
          active: p.active,
        })),
        periods: store.intakes
          .filter((i) => i.active)
          .map((i) => ({
            id: i.id,
            academicYear: '2026',
            semesterName: i.name,
            intakeCode: i.code,
            registrationOpen: i.active,
            isCurrent: i.active,
            status: 'ACTIVE',
          })),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load public college overview.',
    });
  }
});

router.post('/enquiries', (req, res) => {
  if (req.body?.website || req.body?.honeypot) {
    res.status(400).json({ success: false, error: 'Automated enquiry submission rejected.' });
    return;
  }
  if (req.body?.consentGiven !== true) {
    res.status(400).json({
      success: false,
      error: 'Data privacy consent (ODPC Kenya) must be explicitly accepted before submitting.',
    });
    return;
  }

  const fullName = String(req.body?.fullName ?? req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const phone = String(req.body?.phone ?? '').trim();
  const targetDepartment = String(req.body?.targetDepartment ?? req.body?.department ?? '').trim();
  const programmeInterest = String(
    req.body?.programmeInterest ?? targetDepartment ?? 'General Admissions Enquiry'
  ).trim();
  const preferredCampus = String(req.body?.preferredCampus ?? 'Nairobi Main Campus').trim();
  const intake = String(req.body?.intake ?? 'Upcoming Intake').trim();
  const message = String(req.body?.message ?? '').trim();

  if (!fullName || !email || !EMAIL_PATTERN.test(email) || !phone || !message) {
    res.status(400).json({
      success: false,
      error: 'Valid full name, email address, phone number, and message are required.',
    });
    return;
  }

  const db = getDb();
  if (!db.receptionState) {
    db.receptionState = createDefaultReceptionState();
  }
  if (!db.campusServicesState) {
    db.campusServicesState = cleanOperationalSliceIfNoDemo(
      'campusServicesState',
      createCampusServicesModuleSeed()
    );
  }

  const nowIso = new Date().toISOString();
  const reference = `HCA-ENQ-${new Date().getFullYear()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;
  const { routedDepartment, category } = inferEnquiryRouting(targetDepartment, programmeInterest);

  const receptionEnquiryId = `rec-enq-${crypto.randomUUID().slice(0, 8)}`;
  db.receptionState.enquiries.unshift({
    id: receptionEnquiryId,
    reference,
    enquirerName: fullName,
    enquirerType: 'PROSPECTIVE_STUDENT',
    phone,
    email,
    channel: 'WEBSITE',
    category,
    routedDepartment,
    subject: programmeInterest,
    details: `${message} (Campus: ${preferredCampus}, Intake: ${intake})`,
    priority: 'NORMAL',
    status: 'PENDING',
    handledByName: 'Website Public Desk',
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const dup = db.campusServicesState.enquiries.find(
    (e) => e.email.toLowerCase() === email || e.phone.trim() === phone
  );

  const campusEnquiry: AdmissionsEnquiry = {
    id: `enq-${crypto.randomUUID().slice(0, 8)}`,
    reference,
    fullName,
    email,
    phone,
    programmeInterest,
    preferredCampus,
    intake,
    message,
    consentGiven: true,
    stage: 'NEW',
    duplicateWarning: dup
      ? `Matches existing enquiry ${dup.reference} (${dup.email}).`
      : undefined,
    contactLogs: [
      {
        id: `clog-${Date.now()}`,
        actor: 'Public Website Enquiry',
        note: `Submitted online for ${targetDepartment || programmeInterest} with ODPC consent.`,
        createdAt: nowIso,
      },
    ],
    createdAt: nowIso,
  };
  db.campusServicesState.enquiries.unshift(campusEnquiry);
  db.campusServicesState.lastPublicEnquiryMs = Date.now();
  saveDb(db);

  res.status(201).json({
    success: true,
    data: {
      id: receptionEnquiryId,
      reference,
      routedDepartment,
      createdAt: nowIso,
    },
  });
});

/**
 * Unauthenticated Public College Website APIs.
 * STRICT PRIVACY: Only PUBLISHED + showOnPublicWebsite records are exposed;
 * phone numbers, home addresses, contracts, and salary bands are stripped.
 */
router.get('/staff', (req, res) => {
  const data = websiteService.listPublicStaff({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    pageSize: req.query.pageSize ? Number(req.query.pageSize) : 12,
  });
  res.json({ success: true, data });
});

router.get('/staff/:slug', (req, res) => {
  const profile = websiteService.getPublicStaffBySlug(String(req.params.slug));
  if (!profile) {
    res.status(404).json({
      success: false,
      error: 'Published staff profile not found.',
    });
    return;
  }
  res.json({ success: true, data: profile });
});

router.get('/programmes', (_req, res) => {
  res.json({ success: true, data: buildPublicProgrammes(getDb()) });
});

router.get('/campuses', (_req, res) => {
  res.json({ success: true, data: buildPublicCampuses(getDb().campuses) });
});

router.get('/departments', (req, res) => {
  const data = websiteService.listPublicDepartments({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    pageSize: req.query.pageSize ? Number(req.query.pageSize) : 12,
  });
  res.json({ success: true, data });
});

router.get('/departments/:slug', (req, res) => {
  const department = websiteService.getPublicDepartmentBySlug(String(req.params.slug));
  if (!department) {
    res.status(404).json({
      success: false,
      error: 'Published department profile not found.',
    });
    return;
  }
  res.json({ success: true, data: department });
});

router.post('/newsletter/subscribe', (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const source = typeof req.body?.source === 'string' && req.body.source.trim()
    ? req.body.source.trim().slice(0, 48)
    : 'website-footer';

  if (!rawEmail || !EMAIL_PATTERN.test(rawEmail)) {
    res.status(400).json({
      success: false,
      error: 'Please enter a valid email address.',
    });
    return;
  }

  const db = getDb();
  const existing = db.newsletterSubscribers.find((sub) => sub.email === rawEmail);
  if (existing) {
    res.status(200).json({
      success: true,
      data: {
        alreadySubscribed: true,
        email: existing.email,
        message: 'This email address is already subscribed to HI-TECH College updates.',
      },
    });
    return;
  }

  const record = {
    id: `news-sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    email: rawEmail,
    source,
    status: 'ACTIVE' as const,
    subscribedAt: new Date().toISOString(),
  };

  db.newsletterSubscribers.unshift(record);
  saveDb(db);

  res.status(201).json({
    success: true,
    data: {
      alreadySubscribed: false,
      email: record.email,
      message: 'Thank you! Your subscription has been confirmed.',
    },
  });
});

const ALLOWED_CONSENT_ACTIONS = new Set([
  'accept_all',
  'reject_optional',
  'customize',
  'withdraw',
]);

router.post('/cookie-consent', (req, res) => {
  const version =
    typeof req.body?.version === 'string' && req.body.version.trim()
      ? req.body.version.trim().slice(0, 32)
      : '2026-11-v1';
  const rawAction = typeof req.body?.action === 'string' ? req.body.action.trim() : 'customize';
  const action = ALLOWED_CONSENT_ACTIONS.has(rawAction)
    ? (rawAction as 'accept_all' | 'reject_optional' | 'customize' | 'withdraw')
    : 'customize';

  const record = {
    id: `consent-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    version,
    action,
    functional: Boolean(req.body?.functional),
    analytics: Boolean(req.body?.analytics),
    marketing: Boolean(req.body?.marketing),
    recordedAt: new Date().toISOString(),
  };

  const db = getDb();
  db.cookieConsentAudits.unshift(record);
  if (db.cookieConsentAudits.length > 500) {
    db.cookieConsentAudits.length = 500;
  }
  saveDb(db);

  res.status(201).json({
    success: true,
    data: {
      id: record.id,
      version: record.version,
      action: record.action,
      recordedAt: record.recordedAt,
    },
  });
});

router.get('/homepage', async (_req, res) => {
  try {
    let liveStats = getStoreLiveStats();
    if (isPostgresConfigured()) {
      try {
        await ensurePostgresSeeded();
      } catch {
        // Proceed cleanly even if initial lazy seed skipped
      }
      try {
        const [studentCountRows, progCountRows, campusCountRows, deptCountRows] = await Promise.all([
          pgDb.select({ count: sql<number>`count(*)::int` }).from(pgStudentProfiles),
          pgDb
            .select({ count: sql<number>`count(*)::int` })
            .from(pgProgrammes)
            .where(eq(pgProgrammes.active, true)),
          pgDb
            .select({ count: sql<number>`count(*)::int` })
            .from(pgCampuses)
            .where(eq(pgCampuses.active, true)),
          pgDb
            .select({ count: sql<number>`count(*)::int` })
            .from(pgDepartments)
            .where(eq(pgDepartments.active, true)),
        ]);
        liveStats = {
          studentsEnrolled: Number(studentCountRows[0]?.count ?? 0),
          academicProgrammes: Number(progCountRows[0]?.count ?? 0),
          activeCampuses: Number(campusCountRows[0]?.count ?? 0),
          departmentsCount: Number(deptCountRows[0]?.count ?? 0),
        };
      } catch {
        // Fall back to store counts if transient DB error occurs
      }
    }
    res.json({ success: true, data: homepageCmsService.getPublicPayload(liveStats) });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load public homepage settings.',
    });
  }
});

export default router;
