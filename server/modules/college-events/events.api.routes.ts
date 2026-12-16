import { Router } from 'express';
import {
  attachOptionalEventUser,
  requireEventUser,
} from './events.auth.adapter.ts';
import {
  createEventRateLimiter,
  requireAnyPermission,
  requireEventPermission,
} from './events.api.permissions.ts';
import type { EventRequest } from './events.api.types.ts';
import type { PortalSurface } from './events.types.ts';
import { collegeEventsController } from './events.api.controller.ts';
import { countdownService } from './countdown.service.ts';
import { graduationRouter } from './graduation.routes.ts';
import { requireParam } from './portalNotificationBridge.ts';

const router = Router();
const writeLimiter = createEventRateLimiter(45, 60_000);
const prefLimiter = createEventRateLimiter(30, 60_000);

// Public & optional-auth read routes (must sit before /:id wildcard)
router.get('/active', attachOptionalEventUser, collegeEventsController.getActive);
router.get('/calendar', attachOptionalEventUser, collegeEventsController.getCalendar);
router.get('/countdowns', attachOptionalEventUser, async (req: EventRequest, res, next) => {
  try {
    const limit = req.query.limit ? Math.min(24, Math.max(1, Number(req.query.limit) || 6)) : 6;
    const rawSurface = req.query.surface;
    const surface: PortalSurface | undefined =
      rawSurface === 'website' || rawSurface === 'student' || rawSurface === 'staff' || rawSurface === 'mobile'
        ? rawSurface
        : undefined;
    const includeCompleted = req.query.includeCompleted === 'true';
    const data = await countdownService.listPublicCountdowns({ limit, surface, includeCompleted });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/countdowns/featured', attachOptionalEventUser, async (req: EventRequest, res, next) => {
  try {
    const rawSurface = req.query.surface;
    const surface: PortalSurface | undefined =
      rawSurface === 'website' || rawSurface === 'student' || rawSurface === 'staff' || rawSurface === 'mobile'
        ? rawSurface
        : undefined;
    const data = await countdownService.getFeaturedCountdown(surface);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/countdowns/admin',
  requireEventUser,
  requireAnyPermission(['graduation.countdowns.manage', 'events.create', 'events.update']),
  async (_req: EventRequest, res, next) => {
    try {
      const data = await countdownService.listAdminCountdowns();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/countdowns',
  requireEventUser,
  requireAnyPermission(['graduation.countdowns.manage', 'events.create']),
  writeLimiter,
  async (req: EventRequest, res, next) => {
    try {
      const data = await countdownService.createCountdown(
        (req.body ?? {}) as Record<string, unknown>,
        req.user!
      );
      res.status(201).json({ success: true, data, message: 'Countdown created.' });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/countdowns/:id',
  requireEventUser,
  requireAnyPermission(['graduation.countdowns.manage', 'events.update']),
  writeLimiter,
  async (req: EventRequest, res, next) => {
    try {
      const data = await countdownService.updateCountdown(
        requireParam(req, 'id'),
        (req.body ?? {}) as Record<string, unknown>
      );
      res.json({ success: true, data, message: 'Countdown updated.' });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/countdowns/:id',
  requireEventUser,
  requireAnyPermission(['graduation.countdowns.manage', 'events.delete']),
  writeLimiter,
  async (req: EventRequest, res, next) => {
    try {
      await countdownService.deleteCountdown(requireParam(req, 'id'));
      res.json({ success: true, message: 'Countdown deleted.' });
    } catch (err) {
      next(err);
    }
  }
);

// Part 6/7 Graduation celebration & administration routes (must sit before /:id wildcard)
router.use('/graduation', graduationRouter);
router.get(
  '/motivation/daily',
  attachOptionalEventUser,
  collegeEventsController.getDailyMotivation
);
router.get(
  '/notifications',
  attachOptionalEventUser,
  collegeEventsController.getNotifications
);

// Authenticated user welcome & preference routes
router.get('/welcome', requireEventUser, collegeEventsController.getLoginWelcome);
router.get(
  '/preferences',
  requireEventUser,
  requireEventPermission('events.manage_preferences'),
  collegeEventsController.getPreferences
);
router.put(
  '/preferences',
  requireEventUser,
  requireEventPermission('events.manage_preferences'),
  prefLimiter,
  collegeEventsController.updatePreferences
);

// Administrative & governance routes
router.get(
  '/admin/events',
  requireEventUser,
  requireEventPermission('events.view'),
  collegeEventsController.listAdminEvents
);
router.get(
  '/admin/audit',
  requireEventUser,
  requireEventPermission('events.view'),
  collegeEventsController.listAuditLogs
);
router.get(
  '/admin/publications',
  requireEventUser,
  requireEventPermission('events.view'),
  collegeEventsController.listPublications
);

router.get(
  '/themes',
  requireEventUser,
  requireEventPermission('events.view'),
  collegeEventsController.listThemes
);
router.put(
  '/themes',
  requireEventUser,
  requireEventPermission('events.manage_themes'),
  writeLimiter,
  collegeEventsController.upsertTheme
);

router.get(
  '/greetings',
  requireEventUser,
  requireEventPermission('events.view'),
  collegeEventsController.listGreetings
);
router.post(
  '/greetings',
  requireEventUser,
  requireEventPermission('events.manage_greetings'),
  writeLimiter,
  collegeEventsController.upsertGreeting
);
router.delete(
  '/greetings/:id',
  requireEventUser,
  requireEventPermission('events.manage_greetings'),
  writeLimiter,
  collegeEventsController.deleteGreeting
);

router.get(
  '/motivation',
  requireEventUser,
  requireEventPermission('events.view'),
  collegeEventsController.listMotivations
);
router.post(
  '/motivation',
  requireEventUser,
  requireEventPermission('events.manage_motivation'),
  writeLimiter,
  collegeEventsController.upsertMotivation
);
router.delete(
  '/motivation/:id',
  requireEventUser,
  requireEventPermission('events.manage_motivation'),
  writeLimiter,
  collegeEventsController.deleteMotivation
);

router.post(
  '/assets',
  requireEventUser,
  requireEventPermission('events.manage_themes'),
  writeLimiter,
  collegeEventsController.createAsset
);

// Event CRUD & lifecycle transitions
router.post(
  '/',
  requireEventUser,
  requireEventPermission('events.create'),
  writeLimiter,
  collegeEventsController.create
);
router.get(
  '/:id',
  requireEventUser,
  requireEventPermission('events.view'),
  collegeEventsController.getById
);
router.patch(
  '/:id',
  requireEventUser,
  requireEventPermission('events.update'),
  writeLimiter,
  collegeEventsController.update
);
router.post(
  '/:id/approve',
  requireEventUser,
  requireEventPermission('events.approve'),
  writeLimiter,
  collegeEventsController.approve
);
router.post(
  '/:id/publish',
  requireEventUser,
  requireEventPermission('events.publish'),
  writeLimiter,
  collegeEventsController.publish
);
router.post(
  '/:id/pause',
  requireEventUser,
  requireEventPermission('events.publish'),
  writeLimiter,
  collegeEventsController.pause
);
router.post(
  '/:id/resume',
  requireEventUser,
  requireEventPermission('events.publish'),
  writeLimiter,
  collegeEventsController.resume
);
router.delete(
  '/:id',
  requireEventUser,
  requireEventPermission('events.delete'),
  writeLimiter,
  collegeEventsController.cancel
);

export const collegeEventsRouter = router;
export default router;
