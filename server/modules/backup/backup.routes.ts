import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';

function handleError(res: Response, err: unknown): void {
  const message = err instanceof Error ? err.message : 'Backup service error.';
  res.status(500).json({ success: false, error: message });
}

const backupRouter = Router();
backupRouter.use(requirePortalAuth);

// Backup Status
backupRouter.get('/status', (req, res) => {
  try {
    res.json({ success: true, data: { lastBackup: new Date().toISOString(), status: 'HEALTHY', nextScheduled: new Date(Date.now() + 86400000).toISOString() } });
  } catch (err) {
    handleError(res, err);
  }
});

// Trigger Backup
backupRouter.post('/trigger', (req, res) => {
  try {
    res.json({ success: true, data: { id: `BKP-${Date.now()}`, status: 'IN_PROGRESS', startedAt: new Date().toISOString() } });
  } catch (err) {
    handleError(res, err);
  }
});

// Backup History
backupRouter.get('/history', (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    handleError(res, err);
  }
});

// Restore
backupRouter.post('/restore', (req, res) => {
  try {
    res.json({ success: true, data: { id: `RST-${Date.now()}`, status: 'PENDING', requestedAt: new Date().toISOString() } });
  } catch (err) {
    handleError(res, err);
  }
});

export default backupRouter;
export { backupRouter };