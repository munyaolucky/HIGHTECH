import { Router, type NextFunction, type Response } from 'express';
import { GRADUATION_PERMISSIONS } from '../../../src/modules/college-events/graduation/graduation.permissions.ts';
import {
  createEventRateLimiter,
  requireAnyPermission,
  requirePermission,
} from './events.api.permissions.ts';
import type { EventRequest } from './events.api.types.ts';
import { attachOptionalEventUser, requireEventUser } from './events.auth.adapter.ts';
import { graduationService } from './graduation.service.ts';
import { requireParam } from './portalNotificationBridge.ts';

const router = Router();
const writeLimiter = createEventRateLimiter(45, 60_000);

// Public graduation overview & live countdown
router.get('/', attachOptionalEventUser, async (_req: EventRequest, res: Response, next: NextFunction) => {
  try {
    const data = await graduationService.getPublicActiveGraduation();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/countdown',
  attachOptionalEventUser,
  async (_req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.getPublicGraduationCountdown();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

// Authenticated student self-service overview (studentId strictly from session)
router.get('/me', requireEventUser, async (req: EventRequest, res: Response, next: NextFunction) => {
  try {
    const data = await graduationService.getStudentGraduationOverview(req.user!);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Create graduation event (supports both POST /graduation and POST /graduation/events)
const handleCreateEvent = async (req: EventRequest, res: Response, next: NextFunction) => {
  try {
    const data = await graduationService.createEvent((req.body ?? {}) as Record<string, unknown>, req.user!);
    res.status(201).json({ success: true, data, message: 'Graduation ceremony created.' });
  } catch (err) {
    next(err);
  }
};

router.post(
  '/',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.MANAGE_EVENTS),
  writeLimiter,
  handleCreateEvent
);

router.get(
  '/events',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.VIEW),
  async (_req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.listAllEvents();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/events',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.MANAGE_EVENTS),
  writeLimiter,
  handleCreateEvent
);

router.get(
  '/events/:eventId',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.VIEW),
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.getEventById(requireParam(req, 'eventId'));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/events/:eventId',
  requireEventUser,
  requireAnyPermission([GRADUATION_PERMISSIONS.MANAGE_EVENTS, GRADUATION_PERMISSIONS.PUBLISH_EVENTS]),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.updateEvent(
        requireParam(req, 'eventId'),
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.json({ success: true, data, message: 'Graduation ceremony updated.' });
    } catch (err) {
      next(err);
    }
  }
);

// Programme items
router.post(
  '/events/:eventId/programme',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.MANAGE_EVENTS),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.addProgrammeItem(
        requireParam(req, 'eventId'),
        (req.body ?? {}) as Record<string, unknown>
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/events/:eventId/programme/:itemId',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.MANAGE_EVENTS),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      await graduationService.deleteProgrammeItem(
        requireParam(req, 'eventId'),
        requireParam(req, 'itemId')
      );
      res.json({ success: true, message: 'Programme item removed.' });
    } catch (err) {
      next(err);
    }
  }
);

// Real-DB dashboard metrics
router.get(
  '/events/:eventId/dashboard',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.VIEW),
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.getDashboardSummary(requireParam(req, 'eventId'));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

// Eligibility evaluation & Registrar approval
router.get(
  '/events/:eventId/eligibility',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.VIEW_ELIGIBILITY),
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.listEligibility(requireParam(req, 'eventId'));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/events/:eventId/eligibility',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.EVALUATE_ELIGIBILITY),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.evaluateAndUpsertEligibility(
        requireParam(req, 'eventId'),
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/events/:eventId/eligibility/:eligibilityId/approve',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.APPROVE_ELIGIBILITY),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.approveEligibility(
        requireParam(req, 'eventId'),
        requireParam(req, 'eligibilityId'),
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.json({ success: true, data, message: 'Graduate eligibility approved.' });
    } catch (err) {
      next(err);
    }
  }
);

// Transactional student registration (derives studentId strictly from req.user.uid)
router.post(
  '/events/:eventId/register',
  requireEventUser,
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.registerStudent(
        requireParam(req, 'eventId'),
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.status(201).json({
        success: true,
        data,
        message: 'Graduation registration submitted. Departmental clearances are now pending.',
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/events/:eventId/registrations',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.VIEW_REGISTRATIONS),
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.listRegistrations(requireParam(req, 'eventId'));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/registrations/:registrationId/review',
  requireEventUser,
  requirePermission(GRADUATION_PERMISSIONS.REVIEW_REGISTRATIONS),
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.reviewRegistration(
        requireParam(req, 'registrationId'),
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/registrations/:registrationId/clearances/:department',
  requireEventUser,
  writeLimiter,
  async (req: EventRequest, res: Response, next: NextFunction) => {
    try {
      const data = await graduationService.updateClearance(
        requireParam(req, 'registrationId'),
        requireParam(req, 'department'),
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export const graduationRouter = router;
export default router;
