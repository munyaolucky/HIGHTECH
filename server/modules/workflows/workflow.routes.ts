import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../../middleware/auth.ts';
import { workflowService } from './workflow.service.ts';
import { getWorkflowSchedulerStatus, runWorkflowOverdueSweep } from './workflow.scheduler.ts';
import { WorkflowError, WORKFLOW_PERMISSIONS, type WorkflowActor } from './workflow.types.ts';

const router = Router();
router.use(requireAuth);

function actorFromRequest(req: Request): WorkflowActor {
  const user = req.staffUser;
  if (!user) throw new WorkflowError(401, 'Authentication required.');
  return { id: user.id, fullName: user.fullName, role: user.role, email: user.email, departmentId: user.departmentId, campusId: user.campusId, permissions: user.permissions };
}
function meta(req: Request) { return { ip: req.ip ?? '', userAgent: req.get('user-agent') ?? '' }; }
function wrap(handler: (req: Request, res: Response) => Promise<unknown>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try { const data = await handler(req, res); if (!res.headersSent) res.json({ success: true, data }); }
    catch (error) { next(error); }
  };
}

router.get('/permissions', wrap(async (req) => ({ permissions: Object.values(WORKFLOW_PERMISSIONS), granted: actorFromRequest(req).permissions.filter((p) => p.startsWith('workflow.')) })));
router.get('/definitions', wrap(async (req) => workflowService.listDefinitions(actorFromRequest(req))));
router.post('/templates/install', wrap(async (req) => workflowService.installBuiltInTemplates(actorFromRequest(req))));
router.post('/definitions', wrap(async (req) => workflowService.createDefinition(actorFromRequest(req), req.body)));
router.post('/definitions/:id/activate', wrap(async (req) => workflowService.activateDefinition(actorFromRequest(req), Number(req.params.id))));
router.get('/instances', wrap(async (req) => workflowService.listInstances(actorFromRequest(req), {
  status: typeof req.query.status === 'string' ? req.query.status as never : undefined,
  category: typeof req.query.category === 'string' ? req.query.category : undefined,
  assignedToMe: req.query.assignedToMe === 'true', initiatedByMe: req.query.initiatedByMe === 'true',
  overdueOnly: req.query.overdueOnly === 'true', campusId: typeof req.query.campusId === 'string' ? req.query.campusId : undefined,
  departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
  limit: Number(req.query.limit ?? 30), offset: Number(req.query.offset ?? 0),
})));
router.post('/instances', wrap(async (req) => workflowService.createInstance(actorFromRequest(req), req.body, meta(req))));
router.get('/instances/:publicId', wrap(async (req) => workflowService.getInstance(actorFromRequest(req), req.params.publicId)));
router.post('/instances/:publicId/cancel', wrap(async (req) => workflowService.cancel(actorFromRequest(req), req.params.publicId, String(req.body?.comment ?? 'Cancelled by initiator.'))));
router.post('/instances/:publicId/resubmit', wrap(async (req) => workflowService.resubmit(actorFromRequest(req), req.params.publicId, req.body?.data ?? {})));
router.get('/audit', wrap(async (req) => workflowService.getAuditLogs(actorFromRequest(req), typeof req.query.publicId === 'string' ? req.query.publicId : undefined)));
router.get('/tasks/mine', wrap(async (req) => workflowService.listMyTasks(actorFromRequest(req), typeof req.query.status === 'string' ? req.query.status : undefined)));
router.post('/tasks/:taskPublicId/actions', wrap(async (req) => workflowService.actOnTask(actorFromRequest(req), req.params.taskPublicId, req.body, meta(req))));
router.post('/delegations', wrap(async (req) => workflowService.createDelegation(actorFromRequest(req), req.body)));
router.delete('/delegations/:id', wrap(async (req) => workflowService.revokeDelegation(actorFromRequest(req), Number(req.params.id))));
router.get('/reports/summary', wrap(async (req) => workflowService.getReports(actorFromRequest(req), { from: typeof req.query.from === 'string' ? req.query.from : undefined, to: typeof req.query.to === 'string' ? req.query.to : undefined, category: typeof req.query.category === 'string' ? req.query.category : undefined })));

// Scheduler operations: authenticated, and limited to staff who may manage definitions AND escalate tasks.
function assertSchedulerOperator(actor: WorkflowActor) {
  for (const permission of [WORKFLOW_PERMISSIONS.DEFINITION_MANAGE, WORKFLOW_PERMISSIONS.TASK_ESCALATE]) {
    if (!actor.permissions.includes(permission)) throw new WorkflowError(403, `Missing permission: ${permission}`, 'FORBIDDEN');
  }
}
router.get('/scheduler/status', wrap(async (req) => { assertSchedulerOperator(actorFromRequest(req)); return getWorkflowSchedulerStatus(); }));
router.post('/scheduler/run', wrap(async (req) => { assertSchedulerOperator(actorFromRequest(req)); return runWorkflowOverdueSweep(); }));

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof WorkflowError) { res.status(error.statusCode).json({ success: false, code: error.code, error: error.message }); return; }
  console.error('Workflow API error:', error);
  res.status(500).json({ success: false, error: 'An unexpected workflow error occurred.' });
});
export default router;
