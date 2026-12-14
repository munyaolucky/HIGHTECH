import { Router } from 'express';
import type { CalendarActor, CalendarQuery } from './calendar.types.ts';
import type { CalendarService } from './calendar.service.ts';
import { validateCalendarEventCreate, validateCalendarEventUpdate } from './calendar.validation.ts';

export interface CalendarRouteDependencies {
  service: CalendarService;
  requirePortalAuth: any;
  resolveActor: (req: any) => Promise<CalendarActor>;
}

function parseDateQuery(value: unknown, fallback: Date): Date {
  if (typeof value !== 'string') return fallback;
  const result = new Date(value);
  if (Number.isNaN(result.getTime())) throw new Error('Invalid calendar date filter.');
  return result;
}

function parseList(value: unknown): string[] | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function parseCalendarQuery(query: any): CalendarQuery {
  const now = new Date();
  const from = parseDateQuery(query.from, new Date(now.getFullYear(), now.getMonth(), 1));
  const to = parseDateQuery(query.to, new Date(now.getFullYear(), now.getMonth() + 1, 1));
  return { from, to, eventTypes: parseList(query.eventTypes) as any, statuses: parseList(query.statuses) as any, departmentId: typeof query.departmentId === 'string' ? query.departmentId : undefined, courseId: typeof query.courseId === 'string' ? query.courseId : undefined, includeLinkedEvents: query.includeLinkedEvents !== 'false' };
}

function sendError(res: any, error: unknown): void {
  const message = error instanceof Error ? error.message : 'Unexpected error.';
  const status = message.toLowerCase().includes('not found') ? 404 : message.toLowerCase().includes('permission') || message.toLowerCase().includes('cannot') ? 403 : message.toLowerCase().includes('overlapping') ? 409 : 400;
  res.status(status).json({ success: false, error: message });
}

export function createCalendarRouter(dependencies: CalendarRouteDependencies): Router {
  const router = Router();
  const { service, requirePortalAuth, resolveActor } = dependencies;
  router.use(requirePortalAuth);
  router.get('/', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const query = parseCalendarQuery(req.query);
      const events = await service.list(actor, query);
      res.json({ success: true, data: events });
    } catch (error) { sendError(res, error); }
  });
  router.get('/:eventId', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const event = await service.get(actor, req.params.eventId);
      res.json({ success: true, data: event });
    } catch (error) { sendError(res, error); }
  });
  router.post('/', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const input = validateCalendarEventCreate(req.body ?? {});
      const event = await service.create(actor, input as unknown as Record<string, unknown>);
      res.status(201).json({ success: true, data: event });
    } catch (error) { sendError(res, error); }
  });
  router.patch('/:eventId', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const patch = validateCalendarEventUpdate(req.body ?? {});
      const event = await service.update(actor, req.params.eventId, patch);
      res.json({ success: true, data: event });
    } catch (error) { sendError(res, error); }
  });
  router.post('/:eventId/cancel', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const event = await service.cancel(actor, req.params.eventId);
      res.json({ success: true, data: event });
    } catch (error) { sendError(res, error); }
  });
  return router;
}
