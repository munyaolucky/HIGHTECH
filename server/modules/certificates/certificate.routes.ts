import { Router, type NextFunction, type Response } from 'express';
import { CERTIFICATE_PERMISSIONS } from '../../../src/modules/college-events/graduation/graduation.permissions.ts';
import {
  createEventRateLimiter,
  createPublicVerifyRateLimiter,
  requirePermission,
} from '../college-events/events.api.permissions.ts';
import type { EventRequest } from '../college-events/events.api.types.ts';
import { requireEventUser } from '../college-events/events.auth.adapter.ts';
import {
  requireParam,
  resolvePublicBaseUrl,
} from '../college-events/portalNotificationBridge.ts';
import { certificateService } from './certificate.service.ts';

const router = Router();
const writeLimiter = createEventRateLimiter(40, 60_000);

// Student self-service (studentId strictly from session)
router.get('/me', requireEventUser, async (req: EventRequest, res: Response, next: NextFunction) => {
  try {
    const data = await certificateService.listMyCertificates(req.user!);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Staff management list & creation
router.get(
  '/',
  requireEventUser,
  requirePermission(CERTIFICATE_PERMISSIONS.VIEW),
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const data = await certificateService.listAllCertificates(status);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  requireEventUser,
  requirePermission(CERTIFICATE_PERMISSIONS.CREATE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await certificateService.createCertificate(
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.status(201).json({ success: true, data, message: 'Certificate draft created.' });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', requireEventUser, async (req: EventRequest, res: Response, next: NextFunction) => {
  try {
    const data = await certificateService.getCertificateDetail(requireParam(req, 'id'), req.user!);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/submit',
  requireEventUser,
  requirePermission(CERTIFICATE_PERMISSIONS.SUBMIT),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await certificateService.submitForApproval(requireParam(req, 'id'), req.user!);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/approve',
  requireEventUser,
  requirePermission(CERTIFICATE_PERMISSIONS.APPROVE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const body = (req.body ?? {}) as { reason?: string };
      const data = await certificateService.approveCertificate(
        requireParam(req, 'id'),
        body.reason,
        req.user!
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/generate',
  requireEventUser,
  requirePermission(CERTIFICATE_PERMISSIONS.GENERATE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await certificateService.generateCertificate(
        requireParam(req, 'id'),
        resolvePublicBaseUrl(req),
        req.user!
      );
      res.json({ success: true, data, message: 'Certificate PDF preview generated (not yet issued).' });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/issue',
  requireEventUser,
  requirePermission(CERTIFICATE_PERMISSIONS.ISSUE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await certificateService.issueCertificate(
        requireParam(req, 'id'),
        resolvePublicBaseUrl(req),
        req.user!
      );
      res.json({ success: true, data, message: 'Certificate officially issued.' });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/revoke',
  requireEventUser,
  requirePermission(CERTIFICATE_PERMISSIONS.REVOKE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const body = (req.body ?? {}) as { reason?: string };
      const data = await certificateService.revokeCertificate(
        requireParam(req, 'id'),
        body.reason ?? '',
        req.user!
      );
      res.json({ success: true, data, message: 'Certificate revoked.' });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/replace',
  requireEventUser,
  requirePermission(CERTIFICATE_PERMISSIONS.REPLACE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await certificateService.replaceCertificate(
        requireParam(req, 'id'),
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.status(201).json({ success: true, data, message: 'Replacement certificate draft created.' });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/correction',
  requireEventUser,
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const body = (req.body ?? {}) as { note?: string; reason?: string };
      const data = await certificateService.requestCorrection(
        requireParam(req, 'id'),
        body.note ?? body.reason ?? '',
        req.user!
      );
      res.json({ success: true, data, message: 'Correction request recorded.' });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/download',
  requireEventUser,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const { buffer, filename } = await certificateService.readCertificatePdf(
        requireParam(req, 'id'),
        req.user!
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  }
);

// Public rate-limited verification endpoint (NO PII, NO download link)
const publicRouter = Router();
const verifyLimiter = createPublicVerifyRateLimiter('public-cert-verify', 40, 60_000);

publicRouter.get(
  '/verify/:token',
  verifyLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await certificateService.verifyPublicToken(requireParam(req, 'token'));
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export const certificatesRouter = router;
export const publicCertificatesRouter = publicRouter;
