import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { and, eq } from 'drizzle-orm';
import QRCode from 'qrcode';

import { db } from '../../../src/db/index.ts';
import {
  admissionsApplications,
  studentReferralCodes,
  studentReferralVisits,
} from '../../../src/db/schema.ts';
import {
  createDefaultStudentReferralCampaignConfig,
  getDb,
  saveDb,
  type StudentReferralCampaignConfig,
} from '../../data/store.ts';
import {
  requireAuth,
  requirePermission,
  requirePortalAuth,
} from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  getPublicCollegeUrl,
  getReferralHmacSecret,
  isReferralAnalyticsEnabled,
  isStudentReferralsEnabled,
} from './student-referrals.config.ts';
import {
  createReferralVisitorHash,
  createStudentReferralCode,
  isAdmittedReferralStatus,
  isStudentReferralCodeFormatValid,
  normalizeStudentReferralCode,
  sanitizeLandingPath,
  STUDENT_REFERRAL_ADMITTED_STATUSES,
} from './student-referrals.policy.ts';
import { isReferralsPgReady } from './ensure-tables.ts';
import { computeAmbassadorTier } from './ambassador-levels.service.ts';

const router = Router();
const publicRateBuckets = new Map<string, number[]>();

function createPublicRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `${req.path}:${req.ip ?? 'unknown'}`;
    const timestamps = (publicRateBuckets.get(key) ?? []).filter(
      (ts) => now - ts < windowMs
    );

    if (timestamps.length >= maxRequests) {
      res.status(429).json({
        success: false,
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    timestamps.push(now);
    publicRateBuckets.set(key, timestamps);

    if (publicRateBuckets.size > 5000) {
      for (const [bucketKey, list] of publicRateBuckets.entries()) {
        const active = list.filter((ts) => now - ts < windowMs);
        if (active.length === 0) publicRateBuckets.delete(bucketKey);
        else publicRateBuckets.set(bucketKey, active);
      }
    }

    next();
  };
}

function getCampaignConfig(): StudentReferralCampaignConfig {
  const store = getDb();
  return store.studentReferralCampaign ?? createDefaultStudentReferralCampaignConfig();
}

function ensureProgrammeEnabled(res: Response): boolean {
  if (!isStudentReferralsEnabled()) {
    res.status(503).json({
      success: false,
      error: 'The referral programme is temporarily unavailable.',
    });
    return false;
  }

  const campaign = getCampaignConfig();
  if (!campaign.enabled) {
    res.status(503).json({
      success: false,
      error: 'The Refer & Grow campaign is currently paused.',
    });
    return false;
  }

  return true;
}

function getAmbassadorIdentity(req: Request) {
  const portal = req.portalUser;
  const campaign = getCampaignConfig();

  if (!portal) {
    const error = new Error(
      'Sign in with your student or eligible staff portal account to access your referral link.'
    ) as Error & { statusCode?: number };
    error.statusCode = 401;
    throw error;
  }

  const normalizedRole = portal.primaryRole.trim().toUpperCase();
  const isStudent = normalizedRole === 'STUDENT';
  const isEligibleStaff = campaign.allowStaffAmbassadors && Boolean(req.staffUser);

  if (!isStudent && !isEligibleStaff) {
    const error = new Error(
      'Only an authenticated student (or eligible staff member when enabled) can create an ambassador referral link.'
    ) as Error & { statusCode?: number };
    error.statusCode = 403;
    throw error;
  }

  if (isStudent && !portal.registrationNumber) {
    const error = new Error(
      'Your student registration number is not yet linked to your portal account. Contact the Registrar.'
    ) as Error & { statusCode?: number };
    error.statusCode = 409;
    throw error;
  }

  const identifier =
    portal.registrationNumber ||
    req.staffUser?.employeeNumber ||
    `STAFF-${portal.uid.slice(0, 8).toUpperCase()}`;

  return {
    uid: portal.uid,
    registrationNumber: identifier,
    fullName: portal.fullName,
    role: isStudent ? 'STUDENT' : normalizedRole,
  };
}

async function findOrCreateCode(identity: ReturnType<typeof getAmbassadorIdentity>) {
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
  const existing = store.studentReferralCodes.find(
    (row) => row.referrerUid === identity.uid
  );
  if (existing) return existing;

  let candidate = createStudentReferralCode();
  while (store.studentReferralCodes.some((row) => row.code === candidate)) {
    candidate = createStudentReferralCode();
  }

  const record = {
    id: crypto.randomUUID(),
    code: candidate,
    referrerUid: identity.uid,
    registrationNumber: identity.registrationNumber,
    referrerName: identity.fullName,
    role: identity.role,
    active: true,
    createdAt: new Date().toISOString(),
  };

  store.studentReferralCodes.push(record);
  saveDb(store);
  return record;
}

async function findActiveCode(code: string) {
  if (!isStudentReferralCodeFormatValid(code)) return null;

  if (await isReferralsPgReady()) {
    const rows = await db
      .select()
      .from(studentReferralCodes)
      .where(
        and(
          eq(studentReferralCodes.code, code),
          eq(studentReferralCodes.active, true)
        )
      )
      .limit(1);
    return rows[0] ?? null;
  }

  return (
    getDb().studentReferralCodes.find(
      (row) => row.code === code && row.active
    ) ?? null
  );
}

async function getCodeStats(code: string) {
  if (await isReferralsPgReady()) {
    const [visits, applications] = await Promise.all([
      db
        .select()
        .from(studentReferralVisits)
        .where(eq(studentReferralVisits.referralCode, code)),
      db
        .select()
        .from(admissionsApplications)
        .where(eq(admissionsApplications.referralCode, code)),
    ]);

    return {
      visits: visits.length,
      applications: applications.length,
      admitted: applications.filter((row) => isAdmittedReferralStatus(row.status)).length,
      enrolled: applications.filter((row) => row.status === 'REGISTERED').length,
    };
  }

  const store = getDb();
  const applications = store.admissionApplications.filter(
    (row) => row.referralCode === code
  );

  return {
    visits: store.studentReferralVisits.filter((row) => row.referralCode === code).length,
    applications: applications.length,
    admitted: applications.filter((row) => isAdmittedReferralStatus(row.status)).length,
    enrolled: applications.filter((row) => row.status === 'REGISTERED').length,
  };
}

export function referralCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = (/^[=+@-]/.test(raw) ? `'${raw}` : raw).replace(/"/g, '""');
  return `"${safe}"`;
}

router.get('/public/:code', createPublicRateLimiter(60, 60_000), async (req, res) => {
  try {
    const campaign = getCampaignConfig();
    if (!isStudentReferralsEnabled() || !campaign.enabled) {
      res.status(503).json({
        success: false,
        error: 'The referral programme is temporarily unavailable.',
      });
      return;
    }

    const code = normalizeStudentReferralCode(req.params.code);
    const referral = await findActiveCode(code);

    res.json({
      success: true,
      data: {
        valid: Boolean(referral),
        collegeName: 'HIGHTECH INTERNATIONAL COLLEGE',
        campus: campaign.campusLabel,
        campaignTitle: campaign.title,
        welcomeMessage: campaign.welcomeMessage,
      },
    });
  } catch {
    res.status(500).json({
      success: false,
      error: 'Unable to validate this referral link.',
    });
  }
});

router.post('/visit', createPublicRateLimiter(30, 60_000), async (req, res) => {
  try {
    if (!ensureProgrammeEnabled(res)) return;

    const campaign = getCampaignConfig();
    if (!isReferralAnalyticsEnabled() || !campaign.analyticsEnabled) {
      res.json({ success: true, data: { recorded: false, reason: 'ANALYTICS_DISABLED' } });
      return;
    }

    const code = normalizeStudentReferralCode(req.body?.code);
    const referral = await findActiveCode(code);
    if (!referral) {
      res.status(404).json({ success: false, error: 'This referral link is invalid or inactive.' });
      return;
    }

    const day = new Date().toISOString().slice(0, 10);
    const visitorHash = createReferralVisitorHash(
      req.ip ?? '',
      req.get('user-agent') ?? '',
      day,
      code,
      getReferralHmacSecret()
    );
    const landingPath = sanitizeLandingPath(req.body?.landingPath);

    if (await isReferralsPgReady()) {
      await db
        .insert(studentReferralVisits)
        .values({
          id: crypto.randomUUID(),
          referralCode: code,
          visitorHash,
          landingPath,
        })
        .onConflictDoNothing();
    } else {
      const store = getDb();
      const exists = store.studentReferralVisits.some(
        (row) => row.referralCode === code && row.visitorHash === visitorHash
      );
      if (!exists) {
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

    res.json({ success: true, data: { recorded: true } });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to record referral visit.' });
  }
});

router.get('/campaign', (_req, res) => {
  const campaign = getCampaignConfig();
  res.json({
    success: true,
    data: {
      enabled: isStudentReferralsEnabled() && campaign.enabled,
      title: campaign.title,
      campusLabel: campaign.campusLabel,
      welcomeMessage: campaign.welcomeMessage,
      allowStaffAmbassadors: campaign.allowStaffAmbassadors,
    },
  });
});

router.get('/qr', createPublicRateLimiter(60, 60_000), async (req, res) => {
  try {
    const code = normalizeStudentReferralCode(req.query.code);
    if (!code || !isStudentReferralCodeFormatValid(code)) {
      res.status(400).json({
        success: false,
        error: 'A valid referral code is required to generate a QR code.',
      });
      return;
    }

    const rawTarget = String(req.query.target ?? 'refer').trim().toLowerCase();
    const targetPath =
      rawTarget === 'enquire'
        ? `/enquire?ref=${encodeURIComponent(code)}`
        : rawTarget === 'apply'
          ? `/apply?ref=${encodeURIComponent(code)}`
          : `/refer?code=${encodeURIComponent(code)}`;

    const courseParam = typeof req.query.course === 'string' ? req.query.course.trim().slice(0, 120) : '';
    const fullUrl = `${getPublicCollegeUrl()}${targetPath}${
      courseParam ? `&course=${encodeURIComponent(courseParam)}` : ''
    }`;

    const format = String(req.query.format ?? 'svg').trim().toLowerCase();
    const wantsDownload = String(req.query.download ?? '') === '1';

    if (format === 'png') {
      const buffer = await QRCode.toBuffer(fullUrl, {
        type: 'png',
        width: 480,
        margin: 2,
        color: { dark: '#0f274a', light: '#ffffff' },
      });
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      if (wantsDownload) {
        res.setHeader('Content-Disposition', `attachment; filename="hitech-referral-${code}.png"`);
      }
      res.send(buffer);
      return;
    }

    const svg = await QRCode.toString(fullUrl, {
      type: 'svg',
      width: 320,
      margin: 1,
      color: { dark: '#0f274a', light: '#ffffff' },
    });
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (wantsDownload) {
      res.setHeader('Content-Disposition', `attachment; filename="hitech-referral-${code}.svg"`);
    }
    res.send(svg);
  } catch {
    res.status(500).json({ success: false, error: 'Unable to generate QR code.' });
  }
});

router.get('/me', requirePortalAuth, async (req, res) => {
  try {
    if (!ensureProgrammeEnabled(res)) return;

    const identity = getAmbassadorIdentity(req);
    const referral = await findOrCreateCode(identity);
    const stats = await getCodeStats(referral.code);
    const tier = computeAmbassadorTier(stats.enrolled);
    const campaign = getCampaignConfig();

    const baseUrl = getPublicCollegeUrl();
    const url = `${baseUrl}/refer?code=${encodeURIComponent(referral.code)}`;
    const joinUrl = `${baseUrl}/join?ref=${encodeURIComponent(referral.code)}`;
    const enquireUrl = `${baseUrl}/enquire?ref=${encodeURIComponent(referral.code)}`;

    res.json({
      success: true,
      data: {
        code: referral.code,
        url,
        joinUrl,
        enquireUrl,
        qrSvgUrl: `/api/referrals/qr?code=${encodeURIComponent(referral.code)}&format=svg`,
        qrPngUrl: `/api/referrals/qr?code=${encodeURIComponent(referral.code)}&format=png`,
        referrerName: referral.referrerName,
        role: referral.role,
        active: referral.active,
        stats,
        tier,
        campusLabel: campaign.campusLabel,
        message:
          `Hello!\n\n` +
          `I would like to invite you to explore HIGHTECH INTERNATIONAL COLLEGE, ${campaign.campusLabel}.\n\n` +
          `Explore our career-focused programmes, check admission requirements and apply online using my invitation link:\n\n` +
          `${url}\n\n` +
          `HIGHTECH INTERNATIONAL COLLEGE\nLEARN • INNOVATE • SUCCEED`,
      },
    });
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode ?? 500;
    res.status(status).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unable to load your referral dashboard.',
    });
  }
});

async function loadSummaryDataset() {
  let codes: Array<{
    code: string;
    referrerName: string;
    registrationNumber: string;
    role: string;
    active: boolean;
    createdAt?: string | Date;
  }>;
  let visits: Array<{ referralCode: string }>;
  let applications: Array<{ referralCode: string | null; status: string }>;

  if (await isReferralsPgReady()) {
    [codes, visits, applications] = await Promise.all([
      db
        .select({
          code: studentReferralCodes.code,
          referrerName: studentReferralCodes.referrerName,
          registrationNumber: studentReferralCodes.registrationNumber,
          role: studentReferralCodes.role,
          active: studentReferralCodes.active,
          createdAt: studentReferralCodes.createdAt,
        })
        .from(studentReferralCodes),
      db.select({ referralCode: studentReferralVisits.referralCode }).from(studentReferralVisits),
      db
        .select({
          referralCode: admissionsApplications.referralCode,
          status: admissionsApplications.status,
        })
        .from(admissionsApplications),
    ]);
    applications = applications.filter((row) => Boolean(row.referralCode));
  } else {
    const store = getDb();
    codes = store.studentReferralCodes;
    visits = store.studentReferralVisits;
    applications = store.admissionApplications
      .filter((row) => Boolean(row.referralCode))
      .map((row) => ({ referralCode: row.referralCode ?? null, status: row.status }));
  }

  return { codes, visits, applications };
}

router.get(
  '/admin/summary',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (_req, res) => {
    try {
      const { codes, visits, applications } = await loadSummaryDataset();
      const campaign = getCampaignConfig();

      const ambassadors = codes
        .map((code) => {
          const referredApps = applications.filter((app) => app.referralCode === code.code);
          const enrolled = referredApps.filter((app) => app.status === 'REGISTERED').length;
          return {
            code: code.code,
            referrerName: code.referrerName,
            registrationNumber: code.registrationNumber,
            role: code.role || 'STUDENT',
            active: code.active,
            visits: visits.filter((visit) => visit.referralCode === code.code).length,
            applications: referredApps.length,
            admitted: referredApps.filter((app) =>
              STUDENT_REFERRAL_ADMITTED_STATUSES.includes(app.status as never)
            ).length,
            enrolled,
            tier: computeAmbassadorTier(enrolled),
          };
        })
        .sort(
          (a, b) =>
            b.enrolled - a.enrolled ||
            b.admitted - a.admitted ||
            b.applications - a.applications ||
            b.visits - a.visits
        );

      res.json({
        success: true,
        data: {
          campaign,
          totals: {
            ambassadors: codes.length,
            activeAmbassadors: codes.filter((row) => row.active).length,
            visits: visits.length,
            applications: applications.length,
            admitted: applications.filter((app) =>
              STUDENT_REFERRAL_ADMITTED_STATUSES.includes(app.status as never)
            ).length,
            enrolled: applications.filter((app) => app.status === 'REGISTERED').length,
          },
          ambassadors,
        },
      });
    } catch {
      res.status(500).json({ success: false, error: 'Unable to load referral performance.' });
    }
  }
);

router.get(
  '/admin/leaderboard',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const { codes, visits, applications } = await loadSummaryDataset();
      const limitParam = Number(req.query.limit ?? 20);
      const limit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, Math.floor(limitParam))) : 20;

      const ranked = codes
        .map((code) => {
          const referredApps = applications.filter((app) => app.referralCode === code.code);
          const enrolled = referredApps.filter((app) => app.status === 'REGISTERED').length;
          const admitted = referredApps.filter((app) =>
            STUDENT_REFERRAL_ADMITTED_STATUSES.includes(app.status as never)
          ).length;
          return {
            code: code.code,
            referrerName: code.referrerName,
            registrationNumber: code.registrationNumber,
            role: code.role || 'STUDENT',
            active: code.active,
            visits: visits.filter((v) => v.referralCode === code.code).length,
            applications: referredApps.length,
            admitted,
            enrolled,
            tier: computeAmbassadorTier(enrolled),
          };
        })
        .sort(
          (a, b) =>
            b.enrolled - a.enrolled ||
            b.admitted - a.admitted ||
            b.applications - a.applications ||
            b.visits - a.visits
        )
        .slice(0, limit)
        .map((entry, idx) => ({ rank: idx + 1, ...entry }));

      res.json({
        success: true,
        data: {
          policyNote: 'Rankings and tiers are calculated strictly from verified enrolments (non-cash recognition).',
          leaderboard: ranked,
        },
      });
    } catch {
      res.status(500).json({ success: false, error: 'Unable to load ambassador leaderboard.' });
    }
  }
);

router.patch(
  '/admin/campaign',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    try {
      const store = getDb();
      const current =
        store.studentReferralCampaign ?? createDefaultStudentReferralCampaignConfig();
      const body = req.body ?? {};

      const updated: StudentReferralCampaignConfig = {
        enabled: typeof body.enabled === 'boolean' ? body.enabled : current.enabled,
        analyticsEnabled:
          typeof body.analyticsEnabled === 'boolean' ? body.analyticsEnabled : current.analyticsEnabled,
        allowStaffAmbassadors:
          typeof body.allowStaffAmbassadors === 'boolean'
            ? body.allowStaffAmbassadors
            : current.allowStaffAmbassadors,
        title:
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim().slice(0, 80)
            : current.title,
        campusLabel:
          typeof body.campusLabel === 'string' && body.campusLabel.trim()
            ? body.campusLabel.trim().slice(0, 80)
            : current.campusLabel,
        welcomeMessage:
          typeof body.welcomeMessage === 'string' && body.welcomeMessage.trim()
            ? body.welcomeMessage.trim().slice(0, 320)
            : current.welcomeMessage,
        updatedAt: new Date().toISOString(),
        updatedByName: req.portalUser?.fullName || req.staffUser?.fullName || 'Admissions Admin',
      };

      store.studentReferralCampaign = updated;
      saveDb(store);
      res.json({ success: true, data: updated });
    } catch {
      res.status(500).json({ success: false, error: 'Unable to update referral campaign settings.' });
    }
  }
);

router.get(
  '/admin/export.csv',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (_req, res) => {
    try {
      const { codes, visits, applications } = await loadSummaryDataset();
      const lines = [
        ['Ambassador', 'Role', 'Registration Number', 'Referral Code', 'Tier', 'Status', 'Visits', 'Applications', 'Admitted', 'Enrolled'].join(','),
      ];

      for (const code of codes) {
        const referred = applications.filter((app) => app.referralCode === code.code);
        const enrolled = referred.filter((app) => app.status === 'REGISTERED').length;
        const row = [
          code.referrerName,
          code.role || 'STUDENT',
          code.registrationNumber,
          code.code,
          computeAmbassadorTier(enrolled).code,
          code.active ? 'ACTIVE' : 'SUSPENDED',
          visits.filter((visit) => visit.referralCode === code.code).length,
          referred.length,
          referred.filter((app) =>
            STUDENT_REFERRAL_ADMITTED_STATUSES.includes(app.status as never)
          ).length,
          enrolled,
        ];
        lines.push(row.map(referralCsvCell).join(','));
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="hitech-student-referrals.csv"');
      res.send(lines.join('\r\n'));
    } catch {
      res.status(500).json({ success: false, error: 'Unable to export referral performance.' });
    }
  }
);

router.patch(
  '/admin/:code/status',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    const code = normalizeStudentReferralCode(req.params.code);
    const active = req.body?.active;
    if (typeof active !== 'boolean') {
      res.status(400).json({ success: false, error: 'The active field must be true or false.' });
      return;
    }

    try {
      if (await isReferralsPgReady()) {
        const updated = await db
          .update(studentReferralCodes)
          .set({ active })
          .where(eq(studentReferralCodes.code, code))
          .returning({ code: studentReferralCodes.code });
        if (!updated.length) {
          res.status(404).json({ success: false, error: 'Referral code not found.' });
          return;
        }
      } else {
        const store = getDb();
        const record = store.studentReferralCodes.find((row) => row.code === code);
        if (!record) {
          res.status(404).json({ success: false, error: 'Referral code not found.' });
          return;
        }
        record.active = active;
        saveDb(store);
      }
      res.json({ success: true, data: { code, active } });
    } catch {
      res.status(500).json({ success: false, error: 'Unable to update referral code.' });
    }
  }
);

function periodStart(scope: 'weekly' | 'monthly'): Date {
  const now = new Date();

  if (scope === 'monthly') {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }

  const start = new Date(now);
  const day = start.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + diff);
  start.setHours(0, 0, 0, 0);
  return start;
}

async function loadLeaderboardDataset() {
  let codes: Array<{
    code: string;
    referrerName: string;
    registrationNumber: string;
    role: string;
    active: boolean;
    referrerUid?: string;
    createdAt?: string | Date;
  }>;
  let visits: Array<{ referralCode: string; createdAt?: string | Date }>;
  let applications: Array<{
    referralCode: string | null;
    status: string;
    submittedAt?: string | Date;
  }>;

  if (await isReferralsPgReady()) {
    [codes, visits, applications] = await Promise.all([
      db
        .select({
          code: studentReferralCodes.code,
          referrerName: studentReferralCodes.referrerName,
          registrationNumber: studentReferralCodes.registrationNumber,
          role: studentReferralCodes.role,
          active: studentReferralCodes.active,
          referrerUid: studentReferralCodes.referrerUid,
          createdAt: studentReferralCodes.createdAt,
        })
        .from(studentReferralCodes),
      db
        .select({
          referralCode: studentReferralVisits.referralCode,
          createdAt: studentReferralVisits.createdAt,
        })
        .from(studentReferralVisits),
      db
        .select({
          referralCode: admissionsApplications.referralCode,
          status: admissionsApplications.status,
          submittedAt: admissionsApplications.submittedAt,
        })
        .from(admissionsApplications),
    ]);
    applications = applications.filter((row) => Boolean(row.referralCode));
  } else {
    const store = getDb();
    codes = store.studentReferralCodes.map((row) => ({
      ...row,
      createdAt: row.createdAt,
    }));
    visits = store.studentReferralVisits.map((row) => ({
      referralCode: row.referralCode,
      createdAt: row.createdAt,
    }));
    applications = store.admissionApplications
      .filter((row) => Boolean(row.referralCode))
      .map((row) => ({
        referralCode: row.referralCode ?? null,
        status: row.status,
        submittedAt: row.submittedAt,
      }));
  }

  return { codes, visits, applications };
}

interface LeaderboardEntry {
  code: string;
  referrerName: string;
  registrationNumber: string;
  role: string;
  active: boolean;
  visits: number;
  applications: number;
  admitted: number;
  enrolled: number;
  tier: ReturnType<typeof computeAmbassadorTier>;
}

function buildLeaderboardEntries(
  codes: Array<{
    code: string;
    referrerName: string;
    registrationNumber: string;
    role: string;
    active: boolean;
    referrerUid?: string;
  }>,
  visits: Array<{ referralCode: string; createdAt?: string | Date }>,
  applications: Array<{
    referralCode: string | null;
    status: string;
    submittedAt?: string | Date;
  }>,
  start: Date | null,
): LeaderboardEntry[] {
  const within = (value: string | Date | undefined | null): boolean => {
    if (!start) return true;
    if (!value) return false;
    const time = new Date(value).getTime();
    return Number.isFinite(time) && time >= start.getTime();
  };

  return codes
    .map((code) => {
      const codeVisits = visits.filter(
        (visit) =>
          visit.referralCode === code.code && within(visit.createdAt),
      );
      const codeApplications = applications.filter(
        (app) =>
          app.referralCode === code.code && within(app.submittedAt),
      );
      const enrolled = codeApplications.filter(
        (app) => app.status === 'REGISTERED',
      ).length;
      const admitted = codeApplications.filter((app) =>
        STUDENT_REFERRAL_ADMITTED_STATUSES.includes(app.status as never),
      ).length;

      return {
        code: code.code,
        referrerName: code.referrerName,
        registrationNumber: code.registrationNumber,
        role: code.role || 'STUDENT',
        active: code.active,
        visits: codeVisits.length,
        applications: codeApplications.length,
        admitted,
        enrolled,
        tier: computeAmbassadorTier(enrolled),
      };
    })
    .sort(
      (a, b) =>
        b.enrolled - a.enrolled ||
        b.admitted - a.admitted ||
        b.applications - a.applications ||
        b.visits - a.visits ||
        a.referrerName.localeCompare(b.referrerName),
    );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCertificateSvg(params: {
  name: string;
  code: string;
  tierLabel: string;
  enrolled: number;
  date: string;
}): string {
  const { name, code, tierLabel, enrolled, date } = params;
  const safeName = escapeXml(name);
  const safeTier = escapeXml(tierLabel);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620" viewBox="0 0 900 620">
  <rect width="900" height="620" fill="#ffffff"/>
  <rect x="18" y="18" width="864" height="584" fill="none" stroke="#123b68" stroke-width="6"/>
  <rect x="34" y="34" width="832" height="552" fill="none" stroke="#c9a227" stroke-width="2"/>
  <text x="450" y="120" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="#123b68" font-weight="bold">HIGHTECH INTERNATIONAL COLLEGE</text>
  <text x="450" y="160" text-anchor="middle" font-family="Georgia, serif" font-size="20" fill="#444">Student Ambassador Certificate</text>
  <text x="450" y="240" text-anchor="middle" font-family="Georgia, serif" font-size="16" fill="#666">This is to certify that</text>
  <text x="450" y="310" text-anchor="middle" font-family="Georgia, serif" font-size="34" fill="#102d50" font-weight="bold">${safeName}</text>
  <text x="450" y="360" text-anchor="middle" font-family="Georgia, serif" font-size="18" fill="#444">has successfully recruited and supported prospective students</text>
  <text x="450" y="400" text-anchor="middle" font-family="Georgia, serif" font-size="18" fill="#444">reaching <tspan font-weight="bold">${enrolled}</tspan> verified enrolments and earned the <tspan font-weight="bold">${safeTier}</tspan> recognition.</text>
  <text x="450" y="460" text-anchor="middle" font-family="monospace" font-size="16" fill="#123b68">Referral code: ${escapeXml(code)}</text>
  <text x="450" y="520" text-anchor="middle" font-family="Georgia, serif" font-size="16" fill="#666">Date: ${escapeXml(date)}</text>
  <text x="240" y="560" text-anchor="middle" font-family="Georgia, serif" font-size="14" fill="#444">Admissions Officer</text>
  <text x="660" y="560" text-anchor="middle" font-family="Georgia, serif" font-size="14" fill="#444">College Principal</text>
</svg>`;
}

router.get('/leaderboard', requirePortalAuth, async (req, res) => {
  try {
    const rawScope = String(req.query.scope ?? 'all');
    const scope: 'weekly' | 'monthly' | 'all' =
      rawScope === 'weekly' || rawScope === 'monthly'
        ? rawScope
        : 'all';

    const { codes, visits, applications } = await loadLeaderboardDataset();
    const start = scope === 'all' ? null : periodStart(scope);
    const ranked = buildLeaderboardEntries(codes, visits, applications, start);

    let me: (LeaderboardEntry & { rank: number }) | null = null;
    try {
      const identity = getAmbassadorIdentity(req);
      const myIndex = ranked.findIndex(
        (entry) =>
          codes.find(
            (code) =>
              code.code === entry.code &&
              code.referrerUid === identity.uid,
          ) !== undefined,
      );
      if (myIndex >= 0) {
        me = { ...ranked[myIndex], rank: myIndex + 1 };
      }
    } catch {
      me = null;
    }

    res.json({
      success: true,
      data: {
        scope,
        policyNote:
          'Rankings and tiers are calculated strictly from verified enrolments (non-cash recognition).',
        leaderboard: ranked.slice(0, 50).map((entry, idx) => ({
          rank: idx + 1,
          ...entry,
        })),
        me,
        totalAmbassadors: ranked.length,
      },
    });
  } catch {
    res.status(500).json({
      success: false,
      error: 'Unable to load the referral leaderboard.',
    });
  }
});

router.get('/achievements', requirePortalAuth, async (req, res) => {
  try {
    const identity = getAmbassadorIdentity(req);
    const referral = await findOrCreateCode(identity);
    const stats = await getCodeStats(referral.code);
    const tier = computeAmbassadorTier(stats.enrolled);

    const badges = [
      {
        id: 'first-visit',
        label: 'First Contact',
        description: 'A referral link has been visited.',
        unlocked: stats.visits > 0,
      },
      {
        id: 'first-enquiry',
        label: 'First Enquiry',
        description: 'A prospective student submitted an enquiry.',
        unlocked: stats.applications > 0,
      },
      {
        id: 'admitted',
        label: 'Admission Achieved',
        description: 'A referred applicant was admitted.',
        unlocked: stats.admitted > 0,
      },
      {
        id: 'bronze',
        label: 'Bronze Ambassador',
        description: '3 verified enrolments.',
        unlocked: stats.enrolled >= 3,
      },
      {
        id: 'silver',
        label: 'Silver Ambassador',
        description: '5 verified enrolments.',
        unlocked: stats.enrolled >= 5,
      },
      {
        id: 'gold',
        label: 'Gold Ambassador',
        description: '10 verified enrolments.',
        unlocked: stats.enrolled >= 10,
      },
      {
        id: 'platinum',
        label: 'Platinum Ambassador',
        description: '20 verified enrolments.',
        unlocked: stats.enrolled >= 20,
      },
    ];

    res.json({
      success: true,
      data: {
        code: referral.code,
        referrerName: referral.referrerName,
        enrolled: stats.enrolled,
        tier,
        badges,
        certificateAvailable: stats.enrolled >= 3,
        certificateUrl: `/api/referrals/certificate?code=${encodeURIComponent(referral.code)}`,
      },
    });
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode ?? 500;
    res.status(status).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unable to load achievements.',
    });
  }
});

router.get('/certificate', requirePortalAuth, async (req, res) => {
  try {
    const identity = getAmbassadorIdentity(req);
    const referral = await findOrCreateCode(identity);
    const stats = await getCodeStats(referral.code);

    if (stats.enrolled < 3) {
      res.status(403).json({
        success: false,
        error: 'A Bronze certificate requires at least 3 verified enrolments.',
      });
      return;
    }

    const tier = computeAmbassadorTier(stats.enrolled);
    const svg = buildCertificateSvg({
      name: referral.referrerName,
      code: referral.code,
      tierLabel: tier.label,
      enrolled: stats.enrolled,
      date: new Date().toISOString().slice(0, 10),
    });

    const wantsDownload = String(req.query.download ?? '') === '1';
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (wantsDownload) {
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="hitech-ambassador-certificate-${referral.code}.svg"`,
      );
    }
    res.send(svg);
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode ?? 500;
    res.status(status).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unable to generate certificate.',
    });
  }
});

const CAMPAIGN_TEMPLATES = [
  {
    id: 'intake-2026-jan',
    label: 'January Intake',
    intake: '2026-JAN',
    kind: 'intake',
    startsAt: '2025-11-01',
    endsAt: '2026-01-31',
  },
  {
    id: 'intake-2026-may',
    label: 'May Intake',
    intake: '2026-MAY',
    kind: 'intake',
    startsAt: '2026-02-15',
    endsAt: '2026-05-15',
  },
  {
    id: 'intake-2026-sep',
    label: 'September Intake',
    intake: '2026-SEP',
    kind: 'intake',
    startsAt: '2026-07-15',
    endsAt: '2026-09-30',
  },
  {
    id: 'short-courses-2026',
    label: 'Short Courses',
    intake: 'ONGOING',
    kind: 'short-course',
    startsAt: '2026-01-01',
    endsAt: '2026-12-31',
  },
  {
    id: 'professional-2026',
    label: 'Professional Programmes',
    intake: 'ONGOING',
    kind: 'professional',
    startsAt: '2026-01-01',
    endsAt: '2026-12-31',
  },
  {
    id: 'open-days-2026',
    label: 'Open Days & Campus Visits',
    intake: 'EVENTS',
    kind: 'event',
    startsAt: '2026-01-01',
    endsAt: '2026-12-31',
  },
];

router.get('/campaigns', (_req, res) => {
  const campaign = getCampaignConfig();
  res.json({
    success: true,
    data: {
      active: {
        title: campaign.title,
        campusLabel: campaign.campusLabel,
        enabled: isStudentReferralsEnabled() && campaign.enabled,
        analyticsEnabled: campaign.analyticsEnabled,
      },
      templates: CAMPAIGN_TEMPLATES,
    },
  });
});

export default router;
