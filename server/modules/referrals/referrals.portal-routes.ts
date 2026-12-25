import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';

import { db } from '../../../src/db/index.ts';
import {
  admissionsApplications,
  recruitmentLeads,
  studentReferralCodes,
  studentReferralVisits,
} from '../../../src/db/schema.ts';
import {
  createDefaultStudentReferralCampaignConfig,
  getDb,
  saveDb,
} from '../../data/store.ts';
import {
  requireAuth,
  requirePermission,
  requirePortalAuth,
} from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import * as recruitmentService from '../recruitment/recruitment.service.ts';
import {
  isValidLeadStatus,
  validatePublicLeadInput,
} from '../recruitment/recruitment.validation.ts';
import { isReferralsPgReady, isRecruitmentPgReady } from './ensure-tables.ts';
import { computeAmbassadorTier } from './ambassador-levels.service.ts';
import {
  getPublicCollegeUrl,
  getReferralHmacSecret,
  isReferralAnalyticsEnabled,
  isStudentReferralsEnabled,
} from './student-referrals.config.ts';
import {
  createStudentReferralCode,
  isAdmittedReferralStatus,
  isStudentReferralCodeFormatValid,
  sanitizeLandingPath,
} from './student-referrals.policy.ts';
import {
  createRequestFingerprint,
  normalizeCode,
  referralErrorResponse,
  safeCampaignValue,
  safeText,
} from './referrals.security.ts';
import { referralErrorHandler } from './referrals.error-handler.ts';

const router = Router();
const rateBuckets = new Map<string, number[]>();

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `${req.baseUrl}${req.path}:${req.ip ?? 'unknown'}`;
    const timestamps = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (timestamps.length >= maxRequests) {
      res.status(429).json({
        success: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }
    timestamps.push(now);
    rateBuckets.set(key, timestamps);
    if (rateBuckets.size > 5000) {
      for (const [bucketKey, list] of rateBuckets.entries()) {
        const active = list.filter((ts) => now - ts < windowMs);
        if (active.length === 0) rateBuckets.delete(bucketKey);
        else rateBuckets.set(bucketKey, active);
      }
    }
    next();
  };
}

const visitLimit = Math.max(
  10,
  Number.parseInt(process.env.REFERRAL_VISIT_RATE_LIMIT ?? '60', 10) || 60
);
const enquiryLimit = Math.max(
  5,
  Number.parseInt(process.env.REFERRAL_ENQUIRY_RATE_LIMIT ?? '10', 10) || 10
);

const publicVisitRateLimit = createRateLimiter(visitLimit, 60_000);
const publicEnquiryRateLimit = createRateLimiter(enquiryLimit, 15 * 60_000);

function parsePagination(rawPage: unknown, rawPageSize: unknown) {
  const parsedPage = Number.parseInt(String(rawPage ?? '1'), 10);
  const parsedSize = Number.parseInt(String(rawPageSize ?? '20'), 10);
  return {
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    pageSize:
      Number.isFinite(parsedSize) && parsedSize > 0 ? Math.min(parsedSize, 100) : 20,
  };
}

function getCampaignConfig() {
  return getDb().studentReferralCampaign ?? createDefaultStudentReferralCampaignConfig();
}

function maskPersonName(firstName: string, lastName?: string | null): string {
  const cleanFirst = safeText(firstName, 60) || 'Prospective';
  const cleanLast = safeText(lastName ?? '', 60);
  return cleanLast ? `${cleanFirst} ${cleanLast.charAt(0).toUpperCase()}.` : cleanFirst;
}

function resolveStudentIdentity(req: Request) {
  const portal = req.portalUser;
  if (!portal) {
    const err = new Error('Authentication is required.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 401;
    err.code = 'AUTHENTICATION_REQUIRED';
    throw err;
  }
  const role = portal.primaryRole.trim().toUpperCase();
  const isStudent = role === 'STUDENT';
  const campaign = getCampaignConfig();
  const isEligibleStaff = campaign.allowStaffAmbassadors && Boolean(req.staffUser);
  if (!isStudent && !isEligibleStaff) {
    const err = new Error('This feature is available to student accounts.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 403;
    err.code = 'STUDENT_ACCOUNT_REQUIRED';
    throw err;
  }
  const registrationNumber =
    portal.registrationNumber ||
    req.staffUser?.employeeNumber ||
    `STAFF-${portal.uid.slice(0, 8).toUpperCase()}`;

  return {
    uid: portal.uid,
    registrationNumber,
    fullName: portal.fullName,
    role: isStudent ? 'STUDENT' : role,
  };
}

async function getOrCreateReferralCode(identity: ReturnType<typeof resolveStudentIdentity>) {
  if (await isReferralsPgReady()) {
    const existing = await db
      .select()
      .from(studentReferralCodes)
      .where(eq(studentReferralCodes.referrerUid, identity.uid))
      .limit(1);
    if (existing[0]) return existing[0];

    const record = {
      id: crypto.randomUUID(),
      code: createStudentReferralCode(),
      referrerUid: identity.uid,
      registrationNumber: identity.registrationNumber,
      referrerName: identity.fullName,
      role: identity.role,
      active: true,
    };

    try {
      const inserted = await db
        .insert(studentReferralCodes)
        .values(record)
        .returning();
      return inserted[0];
    } catch (error) {
      const raced = await db
        .select()
        .from(studentReferralCodes)
        .where(eq(studentReferralCodes.referrerUid, identity.uid))
        .limit(1);
      if (raced[0]) return raced[0];
      throw error;
    }
  }

  const store = getDb();
  const existing = store.studentReferralCodes.find((r) => r.referrerUid === identity.uid);
  if (existing) return existing;

  let code = createStudentReferralCode();
  while (store.studentReferralCodes.some((r) => r.code === code)) {
    code = createStudentReferralCode();
  }

  const created = {
    id: crypto.randomUUID(),
    code,
    referrerUid: identity.uid,
    registrationNumber: identity.registrationNumber,
    referrerName: identity.fullName,
    role: identity.role,
    active: true,
    createdAt: new Date().toISOString(),
  };
  store.studentReferralCodes.push(created);
  saveDb(store);
  return created;
}

async function findActiveReferralCode(code: string) {
  if (!isStudentReferralCodeFormatValid(code)) return null;
  if (await isReferralsPgReady()) {
    const rows = await db
      .select()
      .from(studentReferralCodes)
      .where(
        and(eq(studentReferralCodes.code, code), eq(studentReferralCodes.active, true))
      )
      .limit(1);
    return rows[0] ?? null;
  }
  return (
    getDb().studentReferralCodes.find((r) => r.code === code && r.active) ?? null
  );
}

router.get('/public/referrals/health', (_req, res) => {
  res.json({
    success: true,
    module: 'referrals',
    status: isStudentReferralsEnabled() ? 'available' : 'paused',
    privacyNoticeVersion: process.env.REFERRAL_PRIVACY_NOTICE_VERSION || '1.0',
  });
});

router.get('/student/referrals/dashboard', requirePortalAuth, async (req, res) => {
  try {
    if (!isStudentReferralsEnabled()) {
      res.status(503).json({
        success: false,
        code: 'REFERRAL_PROGRAMME_DISABLED',
        message: 'The referral programme is temporarily unavailable.',
      });
      return;
    }

    const identity = resolveStudentIdentity(req);
    const referral = await getOrCreateReferralCode(identity);

    let visits = 0;
    let leads = 0;
    let applications = 0;
    let admitted = 0;
    let enrolled = 0;
    const recentActivity: Array<{
      id: string;
      type: string;
      description: string;
      createdAt: string;
    }> = [];

    if (await isReferralsPgReady()) {
      const [visitRows, appRows] = await Promise.all([
        db
          .select({
            id: studentReferralVisits.id,
            landingPath: studentReferralVisits.landingPath,
            createdAt: studentReferralVisits.createdAt,
          })
          .from(studentReferralVisits)
          .where(eq(studentReferralVisits.referralCode, referral.code))
          .orderBy(desc(studentReferralVisits.createdAt))
          .limit(200),
        db
          .select({
            id: admissionsApplications.id,
            status: admissionsApplications.status,
            submittedAt: admissionsApplications.submittedAt,
          })
          .from(admissionsApplications)
          .where(eq(admissionsApplications.referralCode, referral.code))
          .orderBy(desc(admissionsApplications.submittedAt)),
      ]);

      visits = visitRows.length;
      applications = appRows.length;
      admitted = appRows.filter((a) => isAdmittedReferralStatus(a.status)).length;
      enrolled = appRows.filter((a) => a.status === 'REGISTERED').length;

      for (const v of visitRows.slice(0, 5)) {
        recentActivity.push({
          id: v.id,
          type: 'VISIT',
          description: `Referral link visited (${v.landingPath || '/refer'}).`,
          createdAt: v.createdAt instanceof Date ? v.createdAt.toISOString() : String(v.createdAt),
        });
      }
      for (const a of appRows.slice(0, 5)) {
        recentActivity.push({
          id: a.id,
          type: 'APPLICATION',
          description: `Referred application status: ${a.status}.`,
          createdAt:
            a.submittedAt instanceof Date ? a.submittedAt.toISOString() : String(a.submittedAt),
        });
      }
    } else {
      const store = getDb();
      const visitRows = store.studentReferralVisits.filter(
        (v) => v.referralCode === referral.code
      );
      const appRows = store.admissionApplications.filter(
        (a) => a.referralCode === referral.code
      );
      visits = visitRows.length;
      applications = appRows.length;
      admitted = appRows.filter((a) => isAdmittedReferralStatus(a.status)).length;
      enrolled = appRows.filter((a) => a.status === 'REGISTERED').length;

      for (const v of visitRows.slice(-5).reverse()) {
        recentActivity.push({
          id: v.id,
          type: 'VISIT',
          description: `Referral link visited (${v.landingPath || '/refer'}).`,
          createdAt: v.createdAt,
        });
      }
      for (const a of appRows.slice(-5).reverse()) {
        recentActivity.push({
          id: a.id,
          type: 'APPLICATION',
          description: `Referred application status: ${a.status}.`,
          createdAt: a.submittedAt,
        });
      }
    }

    if (await isRecruitmentPgReady()) {
      const leadRows = await db
        .select({
          id: recruitmentLeads.id,
          firstName: recruitmentLeads.firstName,
          lastName: recruitmentLeads.lastName,
          status: recruitmentLeads.status,
          createdAt: recruitmentLeads.createdAt,
        })
        .from(recruitmentLeads)
        .where(eq(recruitmentLeads.referralCode, referral.code))
        .orderBy(desc(recruitmentLeads.createdAt));

      leads = leadRows.length;
      for (const l of leadRows.slice(0, 5)) {
        recentActivity.push({
          id: l.id,
          type: 'LEAD',
          description: `${maskPersonName(l.firstName, l.lastName)} submitted an enquiry (${l.status}).`,
          createdAt: l.createdAt instanceof Date ? l.createdAt.toISOString() : String(l.createdAt),
        });
      }
    } else {
      const leadRows = (getDb().recruitmentLeads ?? []).filter(
        (l) => l.referralCode === referral.code
      );
      leads = leadRows.length;
      for (const l of leadRows.slice(-5).reverse()) {
        recentActivity.push({
          id: l.id,
          type: 'LEAD',
          description: `${maskPersonName(l.firstName, l.lastName)} submitted an enquiry (${l.status}).`,
          createdAt: l.createdAt,
        });
      }
    }

    recentActivity.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const totalBase = Math.max(leads, applications);
    const conversionRate =
      totalBase > 0 ? Math.round((admitted / totalBase) * 1000) / 10 : 0;

    let baseUrl = 'http://localhost:3000';
    try {
      baseUrl = getPublicCollegeUrl();
    } catch {
      baseUrl = '';
    }

    const referralUrl = baseUrl
      ? `${baseUrl}/refer/${encodeURIComponent(referral.code)}`
      : `/refer/${encodeURIComponent(referral.code)}`;

    res.json({
      success: true,
      data: {
        referralCode: referral.code,
        referralUrl,
        isActive: referral.active,
        tier: computeAmbassadorTier(enrolled),
        statistics: {
          visits,
          leads,
          applications,
          admitted,
          enrolled,
          conversionRate,
        },
        recentActivity: recentActivity.slice(0, 10),
      },
    });
  } catch (err) {
    referralErrorResponse(err, res);
  }
});

router.get('/student/referrals/leads', requirePortalAuth, async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const referral = await getOrCreateReferralCode(identity);
    const { page, pageSize } = parsePagination(req.query.page, req.query.pageSize);

    let allLeads: Array<{
      id: string;
      firstName: string;
      lastName: string;
      county: string | null;
      preferredCourse: string | null;
      status: string;
      createdAt: string;
    }> = [];

    if (await isRecruitmentPgReady()) {
      const rows = await db
        .select({
          id: recruitmentLeads.id,
          firstName: recruitmentLeads.firstName,
          lastName: recruitmentLeads.lastName,
          county: recruitmentLeads.county,
          preferredCourse: recruitmentLeads.preferredCourse,
          status: recruitmentLeads.status,
          createdAt: recruitmentLeads.createdAt,
        })
        .from(recruitmentLeads)
        .where(eq(recruitmentLeads.referralCode, referral.code))
        .orderBy(desc(recruitmentLeads.createdAt));

      allLeads = rows.map((r) => ({
        id: r.id,
        firstName: r.firstName,
        lastName: r.lastName,
        county: r.county ?? null,
        preferredCourse: r.preferredCourse ?? null,
        status: r.status,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      }));
    } else {
      allLeads = (getDb().recruitmentLeads ?? [])
        .filter((l) => l.referralCode === referral.code)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((l) => ({
          id: l.id,
          firstName: l.firstName,
          lastName: l.lastName,
          county: l.county ?? null,
          preferredCourse: l.preferredCourse ?? null,
          status: l.status,
          createdAt: l.createdAt,
        }));
    }

    const total = allLeads.length;
    const start = (page - 1) * pageSize;
    const sliced = allLeads.slice(start, start + pageSize);

    // Privacy-minimized rows for peer students (no full email/phone exposed)
    const rows = sliced.map((l) => ({
      id: l.id,
      fullName: maskPersonName(l.firstName, l.lastName),
      email: null,
      phone: null,
      county: l.county,
      preferredCourse: l.preferredCourse,
      leadStatus: l.status,
      createdAt: l.createdAt,
    }));

    res.json({
      success: true,
      data: {
        rows,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      },
    });
  } catch (err) {
    referralErrorResponse(err, res);
  }
});

router.post('/public/referrals/:code/visit', publicVisitRateLimit, async (req, res) => {
  try {
    const code = normalizeCode(req.params.code);
    if (!code || !isStudentReferralCodeFormatValid(code)) {
      res.status(400).json({
        success: false,
        code: 'INVALID_REFERRAL_CODE',
        message: 'The referral code is invalid.',
      });
      return;
    }

    const activeCode = await findActiveReferralCode(code);
    if (!activeCode) {
      res.status(404).json({
        success: false,
        code: 'REFERRAL_NOT_ACTIVE',
        message: 'This referral link is not currently active.',
      });
      return;
    }

    if (!isReferralAnalyticsEnabled() || !getCampaignConfig().analyticsEnabled) {
      res.status(202).json({
        success: true,
        message: 'Referral visit acknowledged.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const landingPath = sanitizeLandingPath(body.landingPath || `/refer/${code}`);
    const visitorHash = createRequestFingerprint(req, getReferralHmacSecret());
    const campaignSource = safeCampaignValue(body.campaignSource);
    const campaignMedium = safeCampaignValue(body.campaignMedium);
    const campaignName = safeCampaignValue(body.campaignName);

    if (await isReferralsPgReady()) {
      const existing = await db
        .select({ id: studentReferralVisits.id })
        .from(studentReferralVisits)
        .where(
          and(
            eq(studentReferralVisits.referralCode, code),
            eq(studentReferralVisits.visitorHash, visitorHash)
          )
        )
        .limit(1);

      if (!existing[0]) {
        await db.insert(studentReferralVisits).values({
          id: crypto.randomUUID(),
          referralCode: code,
          visitorHash,
          landingPath,
          campaignSource: campaignSource ?? null,
          campaignMedium: campaignMedium ?? null,
          campaignName: campaignName ?? null,
        } as typeof studentReferralVisits.$inferInsert);
      }
    } else {
      const store = getDb();
      const duplicate = store.studentReferralVisits.some(
        (v) => v.referralCode === code && v.visitorHash === visitorHash
      );
      if (!duplicate) {
        store.studentReferralVisits.push({
          id: crypto.randomUUID(),
          referralCode: code,
          visitorHash,
          landingPath,
          createdAt: new Date().toISOString(),
        });
        saveDb(store);
      }
    }

    res.status(202).json({
      success: true,
      message: 'Referral visit recorded.',
    });
  } catch (err) {
    referralErrorResponse(err, res);
  }
});

router.post('/public/referrals/:code/enquiries', publicEnquiryRateLimit, async (req, res) => {
  try {
    const code = normalizeCode(req.params.code);
    if (!code || !isStudentReferralCodeFormatValid(code)) {
      res.status(400).json({
        success: false,
        code: 'INVALID_REFERRAL_CODE',
        message: 'The referral code is invalid.',
      });
      return;
    }

    const activeCode = await findActiveReferralCode(code);
    if (!activeCode) {
      res.status(404).json({
        success: false,
        code: 'REFERRAL_NOT_ACTIVE',
        message: 'This referral link is not currently active.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const fullName = safeText(body.fullName, 120);
    const [firstFromFull, ...restFull] = fullName ? fullName.split(/\s+/) : [''];
    const normalizedInput = {
      ...body,
      firstName: body.firstName ?? firstFromFull,
      lastName: body.lastName ?? (restFull.join(' ') || 'Applicant'),
      preferredCourse: body.preferredCourse ?? body.interestedCourseId ?? null,
      source: 'REFERRAL',
      referralCode: code,
    };

    const validated = validatePublicLeadInput(normalizedInput);
    if (!validated.ok) {
      res.status(validated.error.statusCode).json({
        success: false,
        code: 'VALIDATION_FAILED',
        message: validated.error.message,
      });
      return;
    }

    const created = await recruitmentService.createPublicLead(validated.data);
    res.status(201).json({
      success: true,
      data: {
        id: created.leadNumber,
        status: 'NEW',
        message: 'Your enquiry has been received. Our admissions team will contact you shortly.',
      },
    });
  } catch (err) {
    referralErrorResponse(err, res);
  }
});

router.get(
  '/admin/referrals/overview',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (_req, res) => {
    try {
      let codes: Array<{ code: string; referrerUid: string; active: boolean }> = [];
      let visits: Array<{ referralCode: string }> = [];
      let apps: Array<{ referralCode: string | null; status: string }> = [];
      let leads: Array<{ referralCode: string | null; status: string }> = [];

      if (await isReferralsPgReady()) {
        [codes, visits, apps] = await Promise.all([
          db
            .select({
              code: studentReferralCodes.code,
              referrerUid: studentReferralCodes.referrerUid,
              active: studentReferralCodes.active,
            })
            .from(studentReferralCodes),
          db
            .select({ referralCode: studentReferralVisits.referralCode })
            .from(studentReferralVisits),
          db
            .select({
              referralCode: admissionsApplications.referralCode,
              status: admissionsApplications.status,
            })
            .from(admissionsApplications),
        ]);
      } else {
        const store = getDb();
        codes = store.studentReferralCodes.map((r) => ({
          code: r.code,
          referrerUid: r.referrerUid,
          active: r.active,
        }));
        visits = store.studentReferralVisits.map((v) => ({ referralCode: v.referralCode }));
        apps = store.admissionApplications.map((a) => ({
          referralCode: a.referralCode ?? null,
          status: a.status,
        }));
      }

      if (await isRecruitmentPgReady()) {
        leads = await db
          .select({
            referralCode: recruitmentLeads.referralCode,
            status: recruitmentLeads.status,
          })
          .from(recruitmentLeads);
      } else {
        leads = (getDb().recruitmentLeads ?? []).map((l) => ({
          referralCode: l.referralCode ?? null,
          status: l.status,
        }));
      }

      const refApps = apps.filter((a) => Boolean(a.referralCode));
      const refLeads = leads.filter((l) => Boolean(l.referralCode));

      const topReferrers = codes
        .map((c) => {
          const codeApps = refApps.filter((a) => a.referralCode === c.code);
          const codeLeads = refLeads.filter((l) => l.referralCode === c.code);
          return {
            studentId: c.referrerUid,
            referralCode: c.code,
            referrals: codeLeads.length,
            applications: codeApps.length,
            enrolled: codeApps.filter((a) => a.status === 'REGISTERED').length,
          };
        })
        .sort((a, b) => b.enrolled - a.enrolled || b.applications - a.applications || b.referrals - a.referrals)
        .slice(0, 10);

      res.json({
        success: true,
        data: {
          totalCodes: codes.length,
          activeCodes: codes.filter((c) => c.active).length,
          totalVisits: visits.length,
          totalLeads: refLeads.length,
          totalApplications: refApps.length,
          totalAdmitted: refApps.filter((a) => isAdmittedReferralStatus(a.status)).length,
          totalEnrolled: refApps.filter((a) => a.status === 'REGISTERED').length,
          topReferrers,
        },
      });
    } catch (err) {
      referralErrorResponse(err, res);
    }
  }
);

router.get(
  '/admin/referrals/leads',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const { page, pageSize } = parsePagination(req.query.page, req.query.pageSize);
      const status = safeText(req.query.status, 30).toUpperCase();
      const search = safeText(req.query.search, 100);
      const referralCodeRaw = req.query.referralCode ? normalizeCode(req.query.referralCode) : null;
      if (req.query.referralCode && !referralCodeRaw) {
        res.status(400).json({
          success: false,
          code: 'INVALID_REFERRAL_FILTER',
          message: 'Invalid referral code filter.',
        });
        return;
      }

      const listed = await recruitmentService.listLeads({
        page: referralCodeRaw ? 1 : page,
        limit: referralCodeRaw ? 500 : pageSize,
        status: isValidLeadStatus(status) ? status : undefined,
        source: 'REFERRAL',
        search: search || undefined,
      });

      const filteredRows = referralCodeRaw
        ? listed.leads.filter(
            (lead) => (lead.referralCode ?? '').toUpperCase() === referralCodeRaw
          )
        : listed.leads;
      const total = referralCodeRaw ? filteredRows.length : listed.total;
      const rows = referralCodeRaw
        ? filteredRows.slice((page - 1) * pageSize, page * pageSize)
        : filteredRows;

      res.json({
        success: true,
        data: {
          rows,
          total,
          pagination: {
            page,
            pageSize,
            total,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
          },
        },
      });
    } catch (err) {
      referralErrorResponse(err, res);
    }
  }
);

router.patch(
  '/admin/referrals/:code/suspend',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      if (!code || !isStudentReferralCodeFormatValid(code)) {
        res.status(400).json({
          success: false,
          code: 'INVALID_REFERRAL_CODE',
          message: 'Invalid referral code.',
        });
        return;
      }

      const reason = safeText(req.body?.reason, 500);
      if (!reason) {
        res.status(400).json({
          success: false,
          code: 'SUSPENSION_REASON_REQUIRED',
          message: 'A suspension reason is required.',
        });
        return;
      }

      if (await isReferralsPgReady()) {
        const updated = await db
          .update(studentReferralCodes)
          .set({ active: false })
          .where(eq(studentReferralCodes.code, code))
          .returning();
        if (!updated[0]) {
          res.status(404).json({
            success: false,
            code: 'REFERRAL_NOT_ACTIVE',
            message: 'The referral code was not found or is already inactive.',
          });
          return;
        }
      } else {
        const store = getDb();
        const found = store.studentReferralCodes.find((r) => r.code === code);
        if (!found) {
          res.status(404).json({
            success: false,
            code: 'REFERRAL_NOT_ACTIVE',
            message: 'The referral code was not found or is already inactive.',
          });
          return;
        }
        found.active = false;
        saveDb(store);
      }

      res.json({ success: true, message: 'Referral code suspended.' });
    } catch (err) {
      referralErrorResponse(err, res);
    }
  }
);

router.patch(
  '/admin/referrals/attributions/:id/verify',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const id = safeText(req.params.id, 100);
      const status = String(req.body?.status ?? '').trim().toUpperCase();
      if (status !== 'ADMITTED' && status !== 'ENROLLED' && status !== 'REJECTED') {
        res.status(400).json({
          success: false,
          code: 'INVALID_VERIFICATION_STATUS',
          message: 'Invalid verification status.',
        });
        return;
      }

      const mapped =
        status === 'ENROLLED'
          ? 'ENROLLED'
          : status === 'ADMITTED'
            ? 'ADMITTED'
            : 'LOST';

      const actorId = req.staffUser?.id || req.portalUser?.uid || 'ADMIN';
      await recruitmentService.updateLeadStatus(id, mapped, actorId);

      res.json({
        success: true,
        message: 'Referral attribution updated.',
      });
    } catch (err) {
      referralErrorResponse(err, res);
    }
  }
);

router.use(referralErrorHandler);

export default router;
