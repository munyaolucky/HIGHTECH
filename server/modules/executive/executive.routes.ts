import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.ts';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { module: 'executive', status: 'ready' } });
});

router.get('/overview', requireAuth, (_req, res) => {
  res.json({ success: true, data: { generatedAt: new Date().toISOString(), kpis: [], departments: [], pendingDecisions: 0, activeTasks: 0, overdueTasks: 0, activeDelegations: 0, criticalAlerts: 0 } });
});

export default router;