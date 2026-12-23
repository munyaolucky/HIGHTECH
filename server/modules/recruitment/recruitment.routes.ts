import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  addLeadInteraction,
  assignLeadOfficer,
  completeFollowUp,
  createCampaign,
  createFollowUp,
  createPublicLead,
  exportLeadsCsv,
  getDashboardStats,
  getLeadDetails,
  listCampaigns,
  listFollowUps,
  listLeads,
  updateCampaignStatus,
  updateLeadStatus,
} from './recruitment.service.ts';
import {
  isValidCampaignStatus,
  isValidLeadSource,
  isValidLeadStatus,
  validateCampaignInput,
  validateFollowUpInput,
  validateInteractionInput,
  validatePublicLeadInput,
} from './recruitment.validation.ts';
import type { FollowUpStatus } from './recruitment.types.ts';

const router = Router();
const publicEnquiryBuckets = new Map<string, number[]>();

function publicEnquiryRateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `enq:${req.ip ?? 'unknown'}`;
    const list = (publicEnquiryBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxRequests) {
      res.status(429).json({ success: false, error: 'Too many enquiry submissions. Please wait a minute and try again.' });
      return;
    }
    list.push(now);
    publicEnquiryBuckets.set(key, list);
    if (publicEnquiryBuckets.size > 5000) {
      for (const [k, vals] of publicEnquiryBuckets.entries()) {
        const active = vals.filter((ts) => now - ts < windowMs);
        if (active.length === 0) publicEnquiryBuckets.delete(k);
        else publicEnquiryBuckets.set(k, active);
      }
    }
    next();
  };
}

function getActorInfo(req: Request) {
  const actorId = req.portalUser?.uid || req.staffUser?.id || 'system';
  const role = (req.staffUser?.role || req.portalUser?.primaryRole || '').toUpperCase();
  const isAdmin =
    role === 'SUPER_ADMIN' ||
    role === 'ADMIN' ||
    role === 'PRINCIPAL' ||
    role === 'REGISTRAR' ||
    role === 'ADMISSIONS_HEAD' ||
    role === 'ADMISSIONS_OFFICER' ||
    Boolean(req.staffUser?.permissions?.includes(STAFF_PERMISSIONS.ADMISSIONS_MANAGE));
  return { actorId, isAdmin };
}

router.post('/public/leads', publicEnquiryRateLimit(15, 60_000), async (req, res) => {
  const parsed = validatePublicLeadInput(req.body);
  if (!parsed.ok) {
    res.status(parsed.error.statusCode).json({ success: false, error: parsed.error.message });
    return;
  }
  try {
    const result = await createPublicLead(parsed.data);
    res.status(201).json({ success: true, data: { leadNumber: result.leadNumber } });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to submit your enquiry right now. Please try again shortly.' });
  }
});

router.use(requireAuth, requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE));

router.get('/dashboard', async (req, res) => {
  try {
    const { actorId, isAdmin } = getActorInfo(req);
    res.json({ success: true, data: await getDashboardStats(actorId, isAdmin) });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to load recruitment dashboard.' });
  }
});

router.get('/leads', async (req, res) => {
  try {
    const status = typeof req.query.status === 'string' && isValidLeadStatus(req.query.status.toUpperCase()) ? (req.query.status.toUpperCase() as never) : undefined;
    const source = typeof req.query.source === 'string' && isValidLeadSource(req.query.source.toUpperCase()) ? (req.query.source.toUpperCase() as never) : undefined;
    const data = await listLeads({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      status,
      source,
      assignedTo: typeof req.query.assignedTo === 'string' && req.query.assignedTo ? req.query.assignedTo : undefined,
      campaignId: typeof req.query.campaignId === 'string' && req.query.campaignId ? req.query.campaignId : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 25,
    });
    res.json({ success: true, data });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to load prospective students.' });
  }
});

router.get('/leads/export.csv', async (req, res) => {
  try {
    const status = typeof req.query.status === 'string' && isValidLeadStatus(req.query.status.toUpperCase()) ? (req.query.status.toUpperCase() as never) : undefined;
    const source = typeof req.query.source === 'string' && isValidLeadSource(req.query.source.toUpperCase()) ? (req.query.source.toUpperCase() as never) : undefined;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="hitech-recruitment-leads.csv"');
    res.send(await exportLeadsCsv({ status, source }));
  } catch {
    res.status(500).json({ success: false, error: 'Unable to export recruitment leads.' });
  }
});

router.get('/leads/:id', async (req, res) => {
  try {
    const data = await getLeadDetails(req.params.id);
    if (!data) {
      res.status(404).json({ success: false, error: 'Prospective student lead not found.' });
      return;
    }
    res.json({ success: true, data });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to load lead details.' });
  }
});

router.patch('/leads/:id/status', async (req, res) => {
  const status = typeof req.body?.status === 'string' ? req.body.status.trim().toUpperCase() : '';
  if (!isValidLeadStatus(status)) {
    res.status(400).json({ success: false, error: 'Invalid lead status.' });
    return;
  }
  try {
    const { actorId } = getActorInfo(req);
    const updated = await updateLeadStatus(req.params.id, status, actorId, typeof req.body?.note === 'string' ? req.body.note.slice(0, 500) : null);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Lead not found.' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to update lead status.' });
  }
});

router.patch('/leads/:id/assign', async (req, res) => {
  const assignedTo = typeof req.body?.assignedTo === 'string' && req.body.assignedTo.trim() ? req.body.assignedTo.trim() : null;
  try {
    const { actorId } = getActorInfo(req);
    const result = await assignLeadOfficer(req.params.id, assignedTo, actorId);
    if (!result.ok) {
      res.status(result.statusCode).json({ success: false, error: result.error });
      return;
    }
    res.json({ success: true, data: result.lead });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to assign officer.' });
  }
});

router.post('/leads/:id/interactions', async (req, res) => {
  const parsed = validateInteractionInput(req.body);
  if (!parsed.ok) {
    res.status(parsed.error.statusCode).json({ success: false, error: parsed.error.message });
    return;
  }
  try {
    const { actorId } = getActorInfo(req);
    const created = await addLeadInteraction(req.params.id, parsed.data, actorId);
    if (!created) {
      res.status(404).json({ success: false, error: 'Lead not found.' });
      return;
    }
    res.status(201).json({ success: true, data: created });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to record interaction.' });
  }
});

router.get('/followups', async (req, res) => {
  try {
    const { actorId, isAdmin } = getActorInfo(req);
    const rawStatus = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : '';
    const status = rawStatus === 'PENDING' || rawStatus === 'COMPLETED' || rawStatus === 'CANCELLED' ? (rawStatus as FollowUpStatus) : undefined;
    res.json({ success: true, data: await listFollowUps({ actorId, isAdmin, status }) });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to load follow-ups.' });
  }
});

router.post('/followups', async (req, res) => {
  const parsed = validateFollowUpInput(req.body);
  if (!parsed.ok) {
    res.status(parsed.error.statusCode).json({ success: false, error: parsed.error.message });
    return;
  }
  try {
    const { actorId } = getActorInfo(req);
    const result = await createFollowUp(parsed.data, actorId);
    if (!result.ok) {
      res.status(result.statusCode).json({ success: false, error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.followUp });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to schedule follow-up.' });
  }
});

router.patch('/followups/:id/complete', async (req, res) => {
  try {
    const { actorId, isAdmin } = getActorInfo(req);
    const result = await completeFollowUp(req.params.id, actorId, isAdmin);
    if (!result.ok) {
      res.status(result.statusCode).json({ success: false, error: result.error });
      return;
    }
    res.json({ success: true, data: result.followUp });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to complete follow-up.' });
  }
});

router.get('/campaigns', async (_req, res) => {
  try {
    res.json({ success: true, data: await listCampaigns() });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to load recruitment campaigns.' });
  }
});

router.post('/campaigns', async (req, res) => {
  const parsed = validateCampaignInput(req.body);
  if (!parsed.ok) {
    res.status(parsed.error.statusCode).json({ success: false, error: parsed.error.message });
    return;
  }
  try {
    const { actorId } = getActorInfo(req);
    const result = await createCampaign(parsed.data, actorId);
    if (!result.ok) {
      res.status(result.statusCode).json({ success: false, error: result.error });
      return;
    }
    res.status(201).json({ success: true, data: result.campaign });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to create campaign.' });
  }
});

router.patch('/campaigns/:id/status', async (req, res) => {
  const status = typeof req.body?.status === 'string' ? req.body.status.trim().toUpperCase() : '';
  if (!isValidCampaignStatus(status)) {
    res.status(400).json({ success: false, error: 'Invalid campaign status.' });
    return;
  }
  try {
    const { actorId } = getActorInfo(req);
    const updated = await updateCampaignStatus(req.params.id, status, actorId);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Campaign not found.' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to update campaign status.' });
  }
});

export default router;
