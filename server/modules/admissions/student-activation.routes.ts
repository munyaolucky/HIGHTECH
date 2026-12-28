import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  allocateRegistrationRecord,
  listRegistrationAudit,
  listRegistrationRecords,
} from './registration-lifecycle.service.ts';
import {
  completeStudentPortalActivation,
  getLatestInvitationSummary,
  issueStudentPortalInvitation,
  listActivationAudit,
  revokeStudentPortalInvitation,
  StudentPortalActivationError,
  validateStudentActivationToken,
} from './student-portal.service.ts';

const router = Router();

const rateBuckets = new Map<string, number[]>();
function createRateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'local'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const recent = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        success: false,
        error: 'Too many requests. Please wait a few minutes and try again.',
      });
      return;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    next();
  };
}

function setNoStoreHeaders(res: Response): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function handleError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof StudentPortalActivationError) {
    res.status(err.statusCode).json({
      success: false,
      ...(err.code ? { code: err.code } : {}),
      error: err.message,
    });
    return;
  }
  const message = err instanceof Error ? err.message : fallback;
  res.status(500).json({ success: false, error: message });
}

// ============================================================================
// Staff routes: manage registration lifecycle records & send invitations
// ============================================================================

router.get(
  '/registrations',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE, STAFF_PERMISSIONS.REGISTRAR_ENROLMENT_VIEW),
  (_req, res) => {
    const records = listRegistrationRecords().map((rec) => ({
      ...rec,
      latestInvitation: getLatestInvitationSummary(rec.id),
    }));
    res.json({ success: true, data: records });
  }
);

router.post(
  '/registrations/allocate',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  async (req, res) => {
    try {
      const body = req.body ?? {};
      const applicationId = String(body.applicationId ?? '').trim();
      const studentName = String(body.studentName ?? '').trim();
      const studentEmail = String(body.studentEmail ?? '').trim();
      const campusId = String(body.campusId ?? 'nairobi-main').trim();
      const campusCode = String(body.campusCode ?? 'NRB').trim();
      const programmeId = String(body.programmeId ?? body.programmeName ?? '').trim();
      const intakeId = String(body.intakeId ?? body.intakeName ?? '').trim();

      if (!applicationId || !studentName || !studentEmail || !programmeId || !intakeId) {
        res.status(400).json({
          success: false,
          error: 'applicationId, studentName, studentEmail, programmeId, and intakeId are required.',
        });
        return;
      }

      const result = await allocateRegistrationRecord({
        applicationId,
        applicationNumber: typeof body.applicationNumber === 'string' ? body.applicationNumber : undefined,
        studentName,
        studentEmail,
        studentUserId: typeof body.studentUserId === 'string' ? body.studentUserId : null,
        campusId,
        campusCode,
        campusName: typeof body.campusName === 'string' ? body.campusName : undefined,
        programmeId,
        programmeName: typeof body.programmeName === 'string' ? body.programmeName : undefined,
        intakeId,
        intakeName: typeof body.intakeName === 'string' ? body.intakeName : undefined,
        registrationYear:
          typeof body.registrationYear === 'number' ? body.registrationYear : undefined,
        existingRegistrationNumber:
          typeof body.existingRegistrationNumber === 'string'
            ? body.existingRegistrationNumber
            : null,
        actorUserId: req.staffUser!.id,
        actorName: req.staffUser!.fullName,
        actorRole: req.staffUser!.role,
      });

      res.status(result.created ? 201 : 200).json({
        success: true,
        data: {
          record: result.record,
          created: result.created,
        },
      });
    } catch (err) {
      handleError(res, err, 'Unable to allocate registration record.');
    }
  }
);

router.get(
  '/registrations/:registrationId/audit',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE, STAFF_PERMISSIONS.REGISTRAR_ENROLMENT_VIEW),
  (req, res) => {
    const registrationId = String(req.params.registrationId);
    res.json({
      success: true,
      data: {
        lifecycleAudit: listRegistrationAudit(registrationId),
        activationAudit: listActivationAudit(registrationId),
      },
    });
  }
);

router.post(
  '/registrations/:registrationId/invite',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_INVITATION_SEND, STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  createRateLimit(20, 15 * 60 * 1000),
  async (req, res) => {
    try {
      const origin = `${req.protocol}://${req.get('host')}`;
      const expiryHours =
        typeof req.body?.expiryHours === 'number' ? req.body.expiryHours : undefined;
      const result = await issueStudentPortalInvitation({
        registrationId: String(req.params.registrationId),
        expiryHours,
        baseUrl: origin,
        actor: {
          id: req.staffUser!.id,
          name: req.staffUser!.fullName,
          role: req.staffUser!.role,
        },
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      handleError(res, err, 'Unable to send student portal invitation.');
    }
  }
);

router.post(
  '/registrations/:registrationId/revoke',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_INVITATION_SEND, STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const result = revokeStudentPortalInvitation({
      registrationId: String(req.params.registrationId),
      actor: {
        id: req.staffUser!.id,
        name: req.staffUser!.fullName,
        role: req.staffUser!.role,
      },
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    });
    res.json({ success: true, data: result });
  }
);

// ============================================================================
// Public student activation endpoints (strictly rate-limited & no-store)
// ============================================================================

router.post(
  '/activation/validate',
  createRateLimit(30, 15 * 60 * 1000),
  (req, res) => {
    setNoStoreHeaders(res);
    const result = validateStudentActivationToken(req.body?.token, {
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    });
    res.status(result.valid ? 200 : 400).json({
      success: result.valid,
      data: result,
    });
  }
);

router.post(
  '/activation/complete',
  createRateLimit(15, 15 * 60 * 1000),
  async (req, res) => {
    setNoStoreHeaders(res);
    try {
      const result = await completeStudentPortalActivation({
        token: req.body?.token,
        password: req.body?.password,
        confirmPassword: req.body?.confirmPassword,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      handleError(res, err, 'Unable to complete account activation.');
    }
  }
);

export default router;
