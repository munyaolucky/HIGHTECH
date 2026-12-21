import { Router, type Response } from 'express';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { backupStatus, createBackup, listBackups, restoreBackup, verifyBackup } from './backup.service.ts';

function fail(res: Response, err: unknown, code = 500): void {
  res.status(code).json({ success: false, error: err instanceof Error ? err.message : 'Backup service error.' });
}

const backupRouter = Router();
backupRouter.use(requireAuth);
backupRouter.use(requirePermission(STAFF_PERMISSIONS.PLATFORM_BACKUP_MANAGE));

backupRouter.get('/status', (_req, res) => res.json({ success: true, data: backupStatus() }));
backupRouter.get('/history', (_req, res) => res.json({ success: true, data: listBackups() }));

backupRouter.post('/trigger', async (req, res) => {
  try {
    const data = await createBackup('MANUAL', req.staffUser?.id);
    res.status(data.status === 'FAILED' ? 500 : 201).json({ success: data.status !== 'FAILED', data });
  } catch (err) {
    fail(res, err, 409);
  }
});

backupRouter.post('/:id/verify', async (req, res) => {
  try {
    res.json({ success: true, data: await verifyBackup(String(req.params.id)) });
  } catch (err) {
    fail(res, err, 404);
  }
});

backupRouter.post('/restore', async (req, res) => {
  const id = String(req.body?.backupId ?? '');
  if (!id || req.body?.confirm !== `RESTORE ${id}`) {
    res.status(400).json({ success: false, error: `Type the confirmation phrase "RESTORE ${id || '<backup id>'}" to proceed.` });
    return;
  }
  try {
    const r = await restoreBackup(id);
    res.status(r.ok ? 200 : 400).json({ success: r.ok, data: r, error: r.ok ? undefined : r.message });
  } catch (err) {
    fail(res, err);
  }
});

export default backupRouter;
export { backupRouter };
