import { Router, type NextFunction, type Response } from 'express';
import { TRANSCRIPT_PERMISSIONS } from '../../../src/modules/college-events/graduation/graduation.permissions.ts';
import {
  createEventRateLimiter,
  createPublicVerifyRateLimiter,
  requireAnyPermission,
  requirePermission,
} from '../college-events/events.api.permissions.ts';
import type { EventRequest } from '../college-events/events.api.types.ts';
import { requireEventUser } from '../college-events/events.auth.adapter.ts';
import {
  requireParam,
  resolvePublicBaseUrl,
} from '../college-events/portalNotificationBridge.ts';
import {
  createExportRateLimiter,
  parseExportFormat,
  sendExportFile,
} from '../academics/academicExport.service.ts';
import { EventApiError } from '../college-events/events.api.errors.ts';
import { transcriptService } from './transcript.service.ts';

const router = Router();
const writeLimiter = createEventRateLimiter(40, 60_000);
const exportLimiter = createExportRateLimiter(40, 60_000);

// Grading schemes management
router.get(
  '/grading-schemes',
  requireEventUser,
  async (_req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await transcriptService.listGradingSchemes();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/grading-schemes',
  requireEventUser,
  requirePermission(TRANSCRIPT_PERMISSIONS.MANAGE_GRADING),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await transcriptService.createGradingScheme(
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.status(201).json({ success: true, data, message: 'Grading scheme created.' });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/grading-schemes/:id',
  requireEventUser,
  requirePermission(TRANSCRIPT_PERMISSIONS.MANAGE_GRADING),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await transcriptService.updateGradingScheme(
        requireParam(req, 'id'),
        (req.body ?? {}) as Record<string, unknown>
      );
      res.json({ success: true, data, message: 'Grading scheme updated.' });
    } catch (err) {
      next(err);
    }
  }
);

// Student self-service
router.get('/me', requireEventUser, async (req: EventRequest, res: Response, next: NextFunction) => {
  try {
    const data = await transcriptService.listMyTranscripts(req.user!);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/request',
  requireEventUser,
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await transcriptService.requestTranscript(
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.status(201).json({ success: true, data, message: 'Transcript request created.' });
    } catch (err) {
      next(err);
    }
  }
);

// Staff queue & detail
router.get(
  '/',
  requireEventUser,
  requirePermission(TRANSCRIPT_PERMISSIONS.VIEW),
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const data = await transcriptService.listAllTranscripts(status);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/export',
  requireEventUser,
  requirePermission(TRANSCRIPT_PERMISSIONS.VIEW),
  exportLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const format = parseExportFormat(req.query.format, 'csv');
      if (format !== 'csv') {
        throw new EventApiError(
          400,
          'INVALID_EXPORT_FORMAT',
          'Transcript register export supports CSV format only (?format=csv).'
        );
      }
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const { content, filename } = await transcriptService.exportTranscriptQueueCsv(status);
      sendExportFile(res, { format: 'csv', content, filename });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', requireEventUser, async (req: EventRequest, res: Response, next: NextFunction) => {
  try {
    const data = await transcriptService.getTranscriptDetail(requireParam(req, 'id'), req.user!);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/prepare',
  requireEventUser,
  requireAnyPermission([TRANSCRIPT_PERMISSIONS.PREPARE, TRANSCRIPT_PERMISSIONS.APPROVE]),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await transcriptService.prepareTranscript(
        requireParam(req, 'id'),
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.json({ success: true, data, message: 'Transcript prepared and queued for approval.' });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/approve',
  requireEventUser,
  requirePermission(TRANSCRIPT_PERMISSIONS.APPROVE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const body = (req.body ?? {}) as { reason?: string };
      const data = await transcriptService.approveTranscript(
        requireParam(req, 'id'),
        body.reason,
        req.user!
      );
      res.json({ success: true, data, message: 'Transcript approved.' });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/issue',
  requireEventUser,
  requirePermission(TRANSCRIPT_PERMISSIONS.ISSUE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await transcriptService.issueTranscript(
        requireParam(req, 'id'),
        resolvePublicBaseUrl(req),
        req.user!
      );
      res.json({ success: true, data, message: 'Transcript officially issued.' });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/revoke',
  requireEventUser,
  requirePermission(TRANSCRIPT_PERMISSIONS.REVOKE),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const body = (req.body ?? {}) as { reason?: string };
      const data = await transcriptService.revokeTranscript(
        requireParam(req, 'id'),
        body.reason ?? '',
        req.user!
      );
      res.json({ success: true, data, message: 'Transcript revoked.' });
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
      const data = await transcriptService.requestCorrection(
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

async function handleTranscriptExport(
  req: EventRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const format = parseExportFormat(req.query.format, 'pdf');
    if (!format) {
      throw new EventApiError(
        400,
        'INVALID_EXPORT_FORMAT',
        'Unsupported export format. Use "pdf" or "csv".'
      );
    }
    const id = requireParam(req, 'id');
    if (format === 'csv') {
      const { content, filename } = await transcriptService.exportTranscriptCsv(id, req.user!);
      sendExportFile(res, { format: 'csv', content, filename });
      return;
    }
    const { buffer, filename } = await transcriptService.readTranscriptPdf(id, req.user!);
    sendExportFile(res, { format: 'pdf', buffer, filename });
  } catch (err) {
    next(err);
  }
}

router.get('/:id/download', requireEventUser, exportLimiter, handleTranscriptExport);
router.get('/:id/export', requireEventUser, exportLimiter, handleTranscriptExport);

// Public rate-limited verification endpoint (NO marks, NO GPA, NO PII)
const publicRouter = Router();
const verifyLimiter = createPublicVerifyRateLimiter('public-transcript-verify', 40, 60_000);

publicRouter.get(
  '/verify/:token',
  verifyLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await transcriptService.verifyPublicToken(requireParam(req, 'token'));
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export const transcriptsRouter = router;
export const publicTranscriptsRouter = publicRouter;
