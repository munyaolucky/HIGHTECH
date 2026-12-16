import type { NextFunction, Response } from 'express';
import { collegeEventsApiService } from './events.api.service.ts';
import {
  validateCreateAsset,
  validateCreateEvent,
  validateUpdateEvent,
  validateUpsertMotivation,
  validateUpsertTheme,
  validateUpsertWelcome,
} from './events.api.validation.ts';
import type { EventRequest } from './events.api.types.ts';
import type { PortalSurface } from './events.types.ts';

function parseSurface(raw: unknown): PortalSurface | undefined {
  if (raw === 'website' || raw === 'student' || raw === 'staff' || raw === 'mobile') {
    return raw;
  }
  return undefined;
}

function getParamId(req: EventRequest): string {
  const id = req.params.id;
  return Array.isArray(id) ? id[0] : id;
}

function requestMeta(req: EventRequest) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') ?? undefined,
  };
}

export const collegeEventsController = {
  async getActive(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const surface = parseSurface(req.query.surface);
      const role = req.user?.role ?? (typeof req.query.role === 'string' ? req.query.role : undefined);
      const previewDateRaw = typeof req.query.previewDate === 'string' ? req.query.previewDate : undefined;
      const previewDate =
        previewDateRaw && /^\d{4}-\d{2}-\d{2}$/.test(previewDateRaw)
          ? new Date(`${previewDateRaw}T09:00:00+03:00`)
          : undefined;

      const data = await collegeEventsApiService.getActiveCollegeEvents({
        surface,
        role,
        date: previewDate,
      });

      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getCalendar(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const year = req.query.year ? Number(req.query.year) : undefined;
      const month = req.query.month ? Number(req.query.month) : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const includeDrafts = Boolean(
        req.user?.permissions?.includes('events.create') && req.query.includeDrafts === 'true'
      );

      const data = await collegeEventsApiService.getCollegeEventCalendar({
        year: Number.isFinite(year) ? year : undefined,
        month: Number.isFinite(month) ? month : undefined,
        category,
        includeDrafts,
      });

      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getCountdowns(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const limit = req.query.limit ? Math.min(12, Math.max(1, Number(req.query.limit))) : 6;
      const surface = parseSurface(req.query.surface);
      const data = await collegeEventsApiService.getUpcomingCountdowns(limit, surface);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getLoginWelcome(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const surface = parseSurface(req.query.surface) ?? 'student';
      const data = await collegeEventsApiService.getLoginWelcome(req.user!, surface);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getDailyMotivation(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const language = typeof req.query.language === 'string' ? req.query.language : 'en';
      const data = await collegeEventsApiService.getDailyMotivation(req.user, language);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getNotifications(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const surface = parseSurface(req.query.surface);
      const data = await collegeEventsApiService.getEventNotifications(req.user, surface);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getPreferences(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const data = await collegeEventsApiService.getUserEventPreferences(req.user!.uid);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async updatePreferences(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const data = await collegeEventsApiService.updateUserEventPreferences(req.user!, {
        ...(typeof body.showWelcome === 'boolean' ? { showWelcome: body.showWelcome } : {}),
        ...(typeof body.showCelebrations === 'boolean'
          ? { showCelebrations: body.showCelebrations }
          : {}),
        ...(typeof body.showAnimations === 'boolean' ? { showAnimations: body.showAnimations } : {}),
        ...(typeof body.showMotivation === 'boolean' ? { showMotivation: body.showMotivation } : {}),
        ...(typeof body.showBirthdayGreetings === 'boolean'
          ? { showBirthdayGreetings: body.showBirthdayGreetings }
          : {}),
        ...(typeof body.reducedMotion === 'boolean' ? { reducedMotion: body.reducedMotion } : {}),
        ...(typeof body.soundEnabled === 'boolean' ? { soundEnabled: body.soundEnabled } : {}),
        ...(typeof body.preferredLanguage === 'string'
          ? { preferredLanguage: body.preferredLanguage }
          : {}),
        ...(body.markWelcomeSeen === true ? { markWelcomeSeen: true } : {}),
      });
      res.json({ success: true, data, message: 'Celebration preferences saved.' });
    } catch (error) {
      next(error);
    }
  },

  // ==========================================================================
  // ADMIN & MANAGEMENT ENDPOINTS
  // ==========================================================================

  async listAdminEvents(_req: EventRequest, res: Response, next: NextFunction) {
    try {
      const data = await collegeEventsApiService.listAllCollegeEvents();
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getById(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const data = await collegeEventsApiService.getCollegeEventById(getParamId(req));
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async create(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const validation = validateCreateEvent(req.body);
      if (!validation.valid || !validation.value) {
        res.status(422).json({
          success: false,
          error: {
            code: 'EVENT_VALIDATION_FAILED',
            message: 'Please correct the event fields before submitting.',
            details: validation.errors,
          },
        });
        return;
      }

      const data = await collegeEventsApiService.createCollegeEvent(
        validation.value,
        req.user!,
        requestMeta(req)
      );
      res.status(201).json({ success: true, data, message: 'College event draft created.' });
    } catch (error) {
      next(error);
    }
  },

  async update(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const validation = validateUpdateEvent(req.body);
      if (!validation.valid || !validation.value) {
        res.status(422).json({
          success: false,
          error: {
            code: 'EVENT_VALIDATION_FAILED',
            message: 'Invalid event update payload.',
            details: validation.errors,
          },
        });
        return;
      }

      const data = await collegeEventsApiService.updateCollegeEvent(
        getParamId(req),
        validation.value,
        req.user!,
        requestMeta(req)
      );
      res.json({ success: true, data, message: 'College event updated.' });
    } catch (error) {
      next(error);
    }
  },

  async approve(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const data = await collegeEventsApiService.approveCollegeEvent(
        getParamId(req),
        req.user!,
        reason,
        requestMeta(req)
      );
      res.json({ success: true, data, message: 'Event approved.' });
    } catch (error) {
      next(error);
    }
  },

  async publish(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const data = await collegeEventsApiService.publishCollegeEvent(
        getParamId(req),
        req.user!,
        reason,
        requestMeta(req)
      );
      res.json({ success: true, data, message: 'Event published live.' });
    } catch (error) {
      next(error);
    }
  },

  async pause(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const data = await collegeEventsApiService.pauseCollegeEvent(
        getParamId(req),
        req.user!,
        reason,
        requestMeta(req)
      );
      res.json({ success: true, data, message: 'Event paused.' });
    } catch (error) {
      next(error);
    }
  },

  async resume(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const data = await collegeEventsApiService.resumeCollegeEvent(
        getParamId(req),
        req.user!,
        reason,
        requestMeta(req)
      );
      res.json({ success: true, data, message: 'Event resumed.' });
    } catch (error) {
      next(error);
    }
  },

  async cancel(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const data = await collegeEventsApiService.cancelCollegeEvent(
        getParamId(req),
        req.user!,
        reason,
        requestMeta(req)
      );
      res.json({ success: true, data, message: 'Event cancelled.' });
    } catch (error) {
      next(error);
    }
  },

  async listThemes(_req: EventRequest, res: Response, next: NextFunction) {
    try {
      const data = await collegeEventsApiService.listThemes();
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async upsertTheme(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const validation = validateUpsertTheme(req.body);
      if (!validation.valid || !validation.value) {
        res.status(422).json({
          success: false,
          error: {
            code: 'EVENT_THEME_VALIDATION_FAILED',
            message: 'Invalid theme configuration.',
            details: validation.errors,
          },
        });
        return;
      }

      const data = await collegeEventsApiService.upsertEventTheme(validation.value, req.user!);
      res.json({ success: true, data, message: 'Celebration theme updated.' });
    } catch (error) {
      next(error);
    }
  },

  async listGreetings(_req: EventRequest, res: Response, next: NextFunction) {
    try {
      const data = await collegeEventsApiService.listWelcomeMessages();
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async upsertGreeting(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const validation = validateUpsertWelcome(req.body);
      if (!validation.valid || !validation.value) {
        res.status(422).json({
          success: false,
          error: {
            code: 'EVENT_GREETING_VALIDATION_FAILED',
            message: 'Invalid welcome greeting payload.',
            details: validation.errors,
          },
        });
        return;
      }

      const data = await collegeEventsApiService.upsertWelcomeMessage(
        validation.value,
        req.user!
      );
      res.json({ success: true, data, message: 'Welcome greeting saved.' });
    } catch (error) {
      next(error);
    }
  },

  async deleteGreeting(req: EventRequest, res: Response, next: NextFunction) {
    try {
      await collegeEventsApiService.deleteWelcomeMessage(getParamId(req), req.user!);
      res.json({ success: true, data: { deleted: true } });
    } catch (error) {
      next(error);
    }
  },

  async listMotivations(_req: EventRequest, res: Response, next: NextFunction) {
    try {
      const data = await collegeEventsApiService.listMotivationMessages();
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async upsertMotivation(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const validation = validateUpsertMotivation(req.body);
      if (!validation.valid || !validation.value) {
        res.status(422).json({
          success: false,
          error: {
            code: 'EVENT_MOTIVATION_VALIDATION_FAILED',
            message: 'Invalid motivational message payload.',
            details: validation.errors,
          },
        });
        return;
      }

      const data = await collegeEventsApiService.upsertMotivationMessage(
        validation.value,
        req.user!
      );
      res.json({ success: true, data, message: 'Motivation message saved.' });
    } catch (error) {
      next(error);
    }
  },

  async deleteMotivation(req: EventRequest, res: Response, next: NextFunction) {
    try {
      await collegeEventsApiService.deleteMotivationMessage(getParamId(req), req.user!);
      res.json({ success: true, data: { deleted: true } });
    } catch (error) {
      next(error);
    }
  },

  async createAsset(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const validation = validateCreateAsset(req.body);
      if (!validation.valid || !validation.value) {
        res.status(422).json({
          success: false,
          error: {
            code: 'EVENT_ASSET_VALIDATION_FAILED',
            message: 'Invalid asset payload.',
            details: validation.errors,
          },
        });
        return;
      }

      const data = await collegeEventsApiService.createEventAsset(validation.value, req.user!);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async listAuditLogs(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const limit = req.query.limit ? Math.min(200, Math.max(1, Number(req.query.limit))) : 60;
      const data = await collegeEventsApiService.listAuditLogs(limit);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async listPublications(req: EventRequest, res: Response, next: NextFunction) {
    try {
      const limit = req.query.limit ? Math.min(200, Math.max(1, Number(req.query.limit))) : 50;
      const data = await collegeEventsApiService.listPublications(limit);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },
};
