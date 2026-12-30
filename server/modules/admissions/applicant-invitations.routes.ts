import { Router, type NextFunction, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  cancelApplicantInvitation,
  createApplicantInvitation,
  inspectApplicantInvitation,
  listApplicantInvitations,
  resendApplicantInvitation,
} from './applicant-invitations.service.ts';

const router = Router();
const inspectRateBuckets = new Map<string, number[]>();

function rateLimitInspect(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `inv:${req.ip ?? 'unknown'}`;
    const active = (inspectRateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (active.length >= maxRequests) {
      res.status(429).json({
        success: false,
        error: 'Too many invitation checks. Please wait a minute and try again.',
      });
      return;
    }
    active.push(now);
    inspectRateBuckets.set(key, active);
    if (inspectRateBuckets.size > 5000) {
      for (const [bucketKey, timestamps] of inspectRateBuckets.entries()) {
        const recent = timestamps.filter((ts) => now - ts < windowMs);
        if (recent.length === 0) inspectRateBuckets.delete(bucketKey);
        else inspectRateBuckets.set(bucketKey, recent);
      }
    }
    next();
  };
}

function resolvePublicApplyUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) return `${configured}/apply`;
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  return `${proto}://${host}/apply`;
}

// Public invitation inspection — token is supplied in POST body (not URL query string).
router.post('/public/invitations/inspect', rateLimitInspect(20, 60_000), (req, res) => {
  const db = getDb();
  const result = inspectApplicantInvitation(db, req.body?.token);
  if (!result.ok) {
    res.status(result.status).json({ success: false, error: result.error });
    return;
  }
  saveDb(db);
  res.json({ success: true, data: result.data });
});

// Staff invitation management routes.
router.get(
  '/invitations',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_INVITATION_SEND),
  (req, res) => {
    const db = getDb();
    const data = listApplicantInvitations(db, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    saveDb(db);
    res.json({ success: true, data });
  },
);

router.post(
  '/invitations',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_INVITATION_SEND),
  (req, res) => {
    const db = getDb();
    const actor = {
      id: req.staffUser?.id || req.portalUser?.uid || 'system',
      fullName: req.staffUser?.fullName || req.portalUser?.fullName || 'Admissions Staff',
    };
    const result = createApplicantInvitation(db, req.body ?? {}, actor, resolvePublicApplyUrl(req));
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.status(201).json({
      success: true,
      data: {
        invitation: result.invitation,
        invitationUrl: result.invitationUrl,
      },
    });
  },
);

router.post(
  '/invitations/:id/resend',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_INVITATION_SEND),
  (req, res) => {
    const db = getDb();
    const actor = {
      id: req.staffUser?.id || req.portalUser?.uid || 'system',
      fullName: req.staffUser?.fullName || req.portalUser?.fullName || 'Admissions Staff',
    };
    const result = resendApplicantInvitation(
      db,
      String(req.params.id),
      req.body?.expiryHours,
      actor,
      resolvePublicApplyUrl(req),
    );
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.json({
      success: true,
      data: {
        invitation: result.invitation,
        invitationUrl: result.invitationUrl,
      },
    });
  },
);

router.post(
  '/invitations/:id/cancel',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_INVITATION_SEND),
  (req, res) => {
    const db = getDb();
    const actor = {
      id: req.staffUser?.id || req.portalUser?.uid || 'system',
      fullName: req.staffUser?.fullName || req.portalUser?.fullName || 'Admissions Staff',
    };
    const result = cancelApplicantInvitation(
      db,
      String(req.params.id),
      req.body?.reason,
      actor,
    );
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.json({ success: true, data: result.invitation });
  },
);

export default router;
