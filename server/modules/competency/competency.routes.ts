import { Router, type Request, type Response, type NextFunction } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor, type ModuleActor } from '../../lib/moduleActor.ts';
import { FrameworkService } from './frameworks/framework.service.ts';
import { AssessmentService } from './assessments/assessment.service.ts';
import { EvidenceService } from './evidence/evidence.service.ts';
import { LogbookService } from './logbooks/logbook.service.ts';
import { PlacementService } from './placements/placement.service.ts';
import { evaluateCompetency, type CriterionResult } from './competency.types.ts';
import {
  frameworkRepository, competencyAssessmentRepository, evidenceRepository,
  logbookRepository, placementRepository, ensureCompetencyState,
} from './competency.store.ts';

const frameworks = new FrameworkService(frameworkRepository);
const assessments = new AssessmentService(competencyAssessmentRepository);
const evidence = new EvidenceService(evidenceRepository);
const logbooks = new LogbookService(logbookRepository);
const placements = new PlacementService(placementRepository);

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER', 'INDUSTRIAL_LIAISON']);

function isStaff(actor: ModuleActor): boolean {
  return actor.isStaff || STAFF_ROLES.has(actor.role);
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

router.get('/frameworks', wrap(async (_req, res) => {
  res.json({ success: true, data: await frameworks.listFrameworks() });
}));

router.post('/frameworks', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only staff can create competency frameworks.' });
  const created = await frameworks.createFramework(req.body ?? {});
  return res.status(201).json({ success: true, data: await frameworkRepository.findById(created.id) });
}));

router.post('/assessments', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only staff can create competency assessments.' });
  const created = await assessments.createAssessment({ ...(req.body ?? {}), assessorId: actor.id });
  return res.status(201).json({ success: true, data: await competencyAssessmentRepository.findById(created.id) });
}));

router.get('/assessments', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const rows = ensureCompetencyState().assessments;
  const visible = isStaff(actor) ? rows : rows.filter((a) => a.studentId === actor.id || a.studentRegNo === actor.regNo);
  return res.json({ success: true, data: visible });
}));

router.post('/assessments/:assessmentId/submit', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const assessment = await competencyAssessmentRepository.findById(req.params.assessmentId);
  if (!assessment) return res.status(404).json({ success: false, error: 'Assessment not found' });
  if (!isStaff(actor) && assessment.studentId !== actor.id) {
    return res.status(403).json({ success: false, error: 'You cannot submit another student\'s assessment.' });
  }
  await assessments.submitAssessment(req.params.assessmentId);
  return res.json({ success: true, data: await competencyAssessmentRepository.findById(req.params.assessmentId) });
}));

/** Pure competency outcome evaluation (CBET criterion rules). */
router.post('/evaluate', (req: Request, res: Response) => {
  const results = req.body?.results;
  if (!Array.isArray(results)) {
    res.status(400).json({ success: false, error: 'results array is required.' });
    return;
  }
  const outcome = evaluateCompetency(results as CriterionResult[]);
  res.json({ success: true, data: { outcome } });
}));

router.post('/evidence', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const created = await evidence.submitEvidence({ ...(req.body ?? {}), studentId: actor.id });
  const record = ensureCompetencyState().evidence.find((e) => e.id === created.id);
  return res.status(201).json({ success: true, data: record ?? created });
}));

router.get('/evidence', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const rows = ensureCompetencyState().evidence;
  const visible = isStaff(actor) ? rows : rows.filter((e) => e.studentId === actor.id);
  return res.json({ success: true, data: visible });
}));

router.post('/logbook-entries', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const created = await logbooks.submitEntry({ ...(req.body ?? {}), studentId: actor.id });
  const record = ensureCompetencyState().logbooks.find((l) => l.id === created.id);
  return res.status(201).json({ success: true, data: record ?? created });
}));

router.get('/logbook-entries', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const rows = ensureCompetencyState().logbooks;
  const visible = isStaff(actor) ? rows : rows.filter((l) => l.studentId === actor.id);
  return res.json({ success: true, data: visible });
}));

router.post('/placements', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const created = await placements.applyPlacement({ ...(req.body ?? {}), studentId: actor.id });
  const record = await placementRepository.findById(created.id);
  return res.status(201).json({ success: true, data: record ?? created });
}));

router.get('/placements', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const rows = ensureCompetencyState().placements;
  const visible = isStaff(actor) ? rows : rows.filter((p) => p.studentId === actor.id);
  return res.json({ success: true, data: visible });
}));

router.post('/placements/:placementId/approve', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only staff can approve placements.' });
  await placements.approvePlacement(req.params.placementId);
  return res.json({ success: true, data: await placementRepository.findById(req.params.placementId) });
}));

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'Competency request failed.';
  return res.status(400).json({ success: false, error: message });
});

export default router;
