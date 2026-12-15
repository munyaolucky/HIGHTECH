import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor } from '../../lib/moduleActor.ts';
import { AcademicCalendarService } from './academic-calendar.service.ts';
import { StoreAcademicCalendarRepository } from './academic-calendar.store.ts';
import { AcademicCalendarConflictError, AcademicCalendarNotFoundError } from './academic-calendar.repository.ts';
import type { AcademicCalendarActor } from './academic-calendar.permissions.ts';

const repository = new StoreAcademicCalendarRepository();
const service = new AcademicCalendarService(repository, {
  async record(input) {
    const db = getDb();
    db.registrationAuditLogs.unshift({
      id: `aud-${randomUUID()}`,
      registrationId: null,
      actorId: String(input.actorId),
      actorName: 'Academic Calendar',
      actorRole: 'SYSTEM',
      action: input.action,
      category: 'SYSTEM',
      detail: `${input.recordId}: ${JSON.stringify(input.details ?? {})}`,
      isConfidential: false,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
  },
});

function actor(req: Request): AcademicCalendarActor {
  const resolved = resolveModuleActor(req);
  return { userId: resolved.userId, permissions: resolved.permissions };
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

router.get('/overview', wrap(async (req, res) => {
  res.json({ success: true, data: await service.getOverview(actor(req)) });
}));

router.get('/years', wrap(async (req, res) => {
  res.json({ success: true, data: await repository.listYears() });
}));

router.post('/years', wrap(async (req, res) => {
  const year = await service.createYear(actor(req), (req.body ?? {}) as Record<string, unknown>);
  res.status(201).json({ success: true, data: year });
}));

router.post('/years/:yearId/activate', wrap(async (req, res) => {
  res.json({ success: true, data: await service.activateYear(actor(req), req.params.yearId) });
}));

router.post('/years/:yearId/close', wrap(async (req, res) => {
  res.json({ success: true, data: await service.closeYear(actor(req), req.params.yearId) });
}));

router.get('/periods', wrap(async (req, res) => {
  const yearId = String(req.query.yearId ?? '');
  if (!yearId) {
    res.status(400).json({ success: false, error: 'yearId query parameter is required.' });
    return;
  }
  res.json({ success: true, data: await repository.listPeriods(yearId) });
}));

router.post('/periods', wrap(async (req, res) => {
  const period = await service.createPeriod(actor(req), (req.body ?? {}) as Record<string, unknown>);
  res.status(201).json({ success: true, data: period });
}));

router.post('/periods/:periodId/weeks/generate', wrap(async (req, res) => {
  const weekStartDay = Number(req.body?.weekStartDay ?? 1);
  const weeks = await service.generateWeeks(actor(req), req.params.periodId, weekStartDay);
  res.status(201).json({ success: true, data: weeks });
}));

router.get('/periods/:periodId/weeks', wrap(async (req, res) => {
  res.json({ success: true, data: await repository.listWeeks(req.params.periodId) });
}));

router.get('/holidays', wrap(async (req, res) => {
  const yearId = String(req.query.yearId ?? '');
  if (!yearId) {
    res.status(400).json({ success: false, error: 'yearId query parameter is required.' });
    return;
  }
  res.json({ success: true, data: await repository.listHolidays(yearId) });
}));

router.post('/holidays', wrap(async (req, res) => {
  const holiday = await service.createHoliday(actor(req), (req.body ?? {}) as Record<string, unknown>);
  res.status(201).json({ success: true, data: holiday });
}));

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof AcademicCalendarNotFoundError) {
    return res.status(404).json({ success: false, error: error.message });
  }
  if (error instanceof AcademicCalendarConflictError) {
    return res.status(409).json({ success: false, error: error.message });
  }
  const message = error instanceof Error ? error.message : 'Academic calendar request failed.';
  const status = message.startsWith('Missing permission') ? 403 : 400;
  return res.status(status).json({ success: false, error: message });
});

export default router;
