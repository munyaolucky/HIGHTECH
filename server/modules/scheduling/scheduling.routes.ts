import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor } from '../../lib/moduleActor.ts';
import { detectSessionConflicts, type ScheduledSession } from './conflict.service.ts';
import { SCHEDULING_PERMISSIONS } from './scheduling.permissions.ts';

const router = Router();
router.use(requirePortalAuth);

function canValidate(req: Request): boolean {
  const actor = resolveModuleActor(req);
  return ['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'PRINCIPAL', 'ACADEMIC_DEAN', 'DEPUTY_PRINCIPAL', 'HOD']
    .includes(actor.role) || actor.permissions.includes('scheduling.validate');
}

router.get('/permissions', (_req: Request, res: Response) => {
  res.json({ success: true, data: { permissions: SCHEDULING_PERMISSIONS } });
});

/** Pure conflict detection over a proposed set of sessions (no persistence). */
router.post('/conflicts', (req: Request, res: Response) => {
  if (!canValidate(req)) {
    res.status(403).json({ success: false, error: 'You do not have permission to validate schedules.' });
    return;
  }
  const sessions = req.body?.sessions;
  if (!Array.isArray(sessions)) {
    res.status(400).json({ success: false, error: 'sessions array is required.' });
    return;
  }
  try {
    const conflicts = detectSessionConflicts(sessions as ScheduledSession[]);
    res.json({ success: true, data: { conflicts } });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Invalid sessions payload.' });
  }
});

export default router;
