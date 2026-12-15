import { Router, type Request, type Response, type NextFunction } from 'express';
import { getDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor, type ModuleActor } from '../../lib/moduleActor.ts';
import { CareerService } from './career.service.ts';
import { StoreCareerRepository, ensureCareerState, createAlumniRecord } from './career.store.ts';

const repository = new StoreCareerRepository();
const service = new CareerService(repository);

const STAFF_MANAGE_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'REGISTRAR', 'STUDENT_AFFAIRS', 'CAREERS_OFFICER', 'EMPLOYER', 'HOD']);

function canManage(actor: ModuleActor): boolean {
  return STAFF_MANAGE_ROLES.has(actor.role) || actor.isStaff;
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

function deny(res: Response, message = 'You do not have permission to perform this action.') {
  return res.status(403).json({ success: false, error: message });
}

const router = Router();
router.use(requirePortalAuth);

router.get('/pathways', wrap(async (_req, res) => {
  res.json({ success: true, data: await service.listPathways() });
}));

router.post('/pathways', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!canManage(actor)) return deny(res);
  const created = await service.createPathway(req.body ?? {});
  const record = ensureCareerState().pathways.find((p) => p.id === created.id);
  return res.status(201).json({ success: true, data: record ?? created });
}));

router.get('/mentorships', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const all = await service.listMentorships();
  const visible = canManage(actor) ? all : all.filter((m) => m.menteeId === actor.id || m.mentorId === actor.id);
  return res.json({ success: true, data: visible });
}));

router.post('/mentorships', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const created = await service.requestMentorship({
    ...(req.body ?? {}),
    menteeId: actor.id,
  });
  return res.status(201).json({ success: true, data: created });
}));

router.post('/portfolios', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const created = await service.createPortfolio({ ...(req.body ?? {}), userId: actor.id });
  const record = await service.getPortfolio(actor.id);
  return res.status(201).json({ success: true, data: record ?? created });
}));

router.get('/portfolios/me', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const portfolio = await service.getPortfolio(actor.id);
  return res.json({ success: true, data: portfolio });
}));

router.get('/portfolios/:userId', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const portfolio = await service.getPortfolio(req.params.userId);
  if (!portfolio) return res.status(404).json({ success: false, error: 'Portfolio not found.' });
  if (!portfolio.isPublic && portfolio.userId !== actor.id && !canManage(actor)) {
    return res.status(404).json({ success: false, error: 'Portfolio not found.' });
  }
  return res.json({ success: true, data: portfolio });
}));

router.get('/jobs', wrap(async (_req, res) => {
  res.json({ success: true, data: await service.listJobs() });
}));

router.post('/jobs', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!canManage(actor)) return deny(res);
  const created = await service.postJob(req.body ?? {});
  const record = ensureCareerState().jobs.find((j) => j.id === created.id);
  return res.status(201).json({ success: true, data: record ?? created });
}));

router.post('/jobs/:jobId/apply', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const job = ensureCareerState().jobs.find((j) => j.id === req.params.jobId);
  if (!job) return res.status(404).json({ success: false, error: 'Job posting not found.' });
  if (job.status !== 'open') return res.status(409).json({ success: false, error: 'This job posting is no longer open.' });
  try {
    const created = await service.applyForJob({ jobId: req.params.jobId, applicantId: actor.id, notes: req.body?.notes });
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Application failed.';
    return res.status(message === 'DUPLICATE_APPLICATION' ? 409 : 400).json({ success: false, error: message });
  }
}));

router.get('/alumni', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!canManage(actor)) return deny(res);
  return res.json({ success: true, data: [...ensureCareerState().alumni] });
}));

router.post('/alumni', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!canManage(actor)) return deny(res);
  const record = createAlumniRecord((req.body ?? {}) as Record<string, unknown>);
  return res.status(201).json({ success: true, data: record });
}));

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'Career request failed.';
  return res.status(400).json({ success: false, error: message });
});

/** Public, unauthenticated careers feed for the marketing website. */
export const publicCareerRouter = Router();
publicCareerRouter.get('/', (_req: Request, res: Response) => {
  const state = ensureCareerState();
  const jobs = (state.jobs as Array<Record<string, unknown>>)
    .filter((j) => j.status === 'open')
    .map((j) => ({
      id: j.id,
      title: j.title,
      employer: j.employer,
      description: j.description,
      requirements: j.requirements,
      location: j.location,
      type: j.type,
      postedAt: j.postedAt,
      closesAt: j.closesAt,
    }));
  const pathways = (state.pathways as Array<Record<string, unknown>>)
    .filter((p) => p.status === 'active')
    .map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      targetRoles: p.targetRoles,
      requiredCompetencies: p.requiredCompetencies,
    }));
  const stakeholder = (getDb() as unknown as { stakeholderState?: { employerPlacements?: Array<Record<string, unknown>> } }).stakeholderState;
  const placements = (stakeholder?.employerPlacements ?? [])
    .filter((p) => p.status === 'ACTIVE')
    .map((p) => ({
      id: p.id,
      companyName: p.companyName,
      roleTitle: p.roleTitle,
      departmentScope: p.departmentScope,
      campusScope: p.campusScope,
      slotsOpen: p.slotsOpen,
      stipendMonthlyKes: p.stipendMonthlyKes,
      createdAt: p.createdAt,
    }));
  res.json({ success: true, data: { jobs, pathways, placements } });
});

export default router;
