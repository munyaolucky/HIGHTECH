import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { QrHttpError, qrService } from './qr.service.ts';
import type { QrActor } from './qr.types.ts';

function buildActor(req: Request): QrActor {
  const isStudent =
    !req.staffUser ||
    req.portalUser?.primaryRole?.trim().toUpperCase() === 'STUDENT';

  if (req.staffUser && !isStudent) {
    return {
      id: req.staffUser.id,
      name: req.staffUser.fullName,
      role: String(req.staffUser.role),
      permissions: req.staffUser.permissions || [],
      registrationNumber: null,
      isStudent: false,
    };
  }

  return {
    id: req.portalUser?.uid || 'unknown',
    name: req.portalUser?.fullName || 'Student Candidate',
    role: req.portalUser?.primaryRole || 'STUDENT',
    permissions: [],
    registrationNumber: req.portalUser?.registrationNumber || null,
    isStudent: true,
  };
}

function handleError(res: Response, err: unknown): void {
  if (err instanceof QrHttpError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      error: err.message,
    });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : 'QR service error.',
  });
}

const qrCodesRouter = Router();
qrCodesRouter.use(requirePortalAuth);

qrCodesRouter.get('/', (req, res) => {
  try {
    const data = qrService.listQrCodes(buildActor(req), {
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

qrCodesRouter.post('/', (req, res) => {
  try {
    const data = qrService.createQrCode(req.body || {}, buildActor(req));
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

qrCodesRouter.post('/scan', (req, res) => {
  try {
    const ipAddress =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || null;
    const deviceInfo =
      typeof req.body?.deviceInfo === 'string'
        ? req.body.deviceInfo
        : typeof req.headers['user-agent'] === 'string'
        ? req.headers['user-agent'].slice(0, 120)
        : undefined;

    const data = qrService.scanQrCode(
      {
        token: req.body?.token,
        purpose: req.body?.purpose,
        studentRegNo: req.body?.studentRegNo,
        deviceInfo,
        ipAddress,
      },
      buildActor(req)
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

qrCodesRouter.get('/student/:studentId', (req, res) => {
  try {
    const data = qrService.getAuthorizedStudentQr(
      String(req.params.studentId),
      buildActor(req)
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

qrCodesRouter.get('/attendance/:sessionId', (req, res) => {
  try {
    const expiresInMinutes =
      typeof req.query.expiresInMinutes === 'string'
        ? Number(req.query.expiresInMinutes)
        : undefined;
    const data = qrService.getAttendanceSessionQr(
      String(req.params.sessionId),
      buildActor(req),
      expiresInMinutes
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

qrCodesRouter.get('/:id/history', (req, res) => {
  try {
    const data = qrService.getQrHistory(String(req.params.id), buildActor(req));
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

qrCodesRouter.post('/:id/revoke', (req, res) => {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const data = qrService.revokeQrCode(String(req.params.id), buildActor(req), reason);
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

qrCodesRouter.post('/:id/renew', (req, res) => {
  try {
    const expiresInMinutes =
      typeof req.body?.expiresInMinutes === 'number'
        ? req.body.expiresInMinutes
        : undefined;
    const data = qrService.renewQrCode(
      String(req.params.id),
      buildActor(req),
      expiresInMinutes
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

qrCodesRouter.get('/:id', (req, res) => {
  try {
    const data = qrService.getQrById(String(req.params.id), buildActor(req));
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

export default qrCodesRouter;
