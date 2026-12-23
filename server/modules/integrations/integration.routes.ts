import { Router } from 'express';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { integrationService } from './integration.service.ts';
import type { AnyIntegrationProvider, IntegrationDomain } from './integration.types.ts';

const VALID_DOMAINS = new Set<IntegrationDomain>(['payments', 'email', 'sms', 'security']);

const integrationRoutes = Router();

integrationRoutes.use(requireAuth);
integrationRoutes.use(requirePermission(STAFF_PERMISSIONS.PLATFORM_INTEGRATIONS_MANAGE));

integrationRoutes.get('/status', (_req, res) => {
  res.json({
    success: true,
    data: integrationService.getStatusSnapshot(),
  });
});

integrationRoutes.patch('/config', (req, res) => {
  const actorName = req.staffUser?.fullName ?? req.staffUser?.email ?? 'Administrator';
  const body = (req.body ?? {}) as Record<string, unknown>;
  const data = integrationService.updateConfig(
    {
      payments: body.payments as never,
      email: body.email as never,
      sms: body.sms as never,
      security: body.security as never,
    },
    actorName
  );
  res.json({ success: true, data });
});

integrationRoutes.post('/test/:domain/:provider', async (req, res) => {
  const domain = String(req.params.domain ?? '').toLowerCase() as IntegrationDomain;
  const provider = String(req.params.provider ?? '').toUpperCase() as AnyIntegrationProvider;
  if (!VALID_DOMAINS.has(domain)) {
    res.status(400).json({ success: false, error: 'Invalid integration domain.' });
    return;
  }
  const actorName = req.staffUser?.fullName ?? req.staffUser?.email ?? 'Administrator';
  const result = await integrationService.testProvider(domain, provider, actorName);
  res.json({ success: true, data: result });
});

integrationRoutes.get('/logs', (req, res) => {
  const limit = Number(req.query.limit ?? 50);
  res.json({
    success: true,
    data: integrationService.listLogs(Number.isFinite(limit) ? limit : 50),
  });
});

export default integrationRoutes;
