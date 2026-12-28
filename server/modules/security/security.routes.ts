import { Router, type Request, type Response, type NextFunction } from 'express';
import { securityService } from './security.service.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { asyncRoute } from '../../lib/asyncRoute.ts';

export const securityRoutes = Router();

securityRoutes.use(requireAuth);

// Security Dashboard
securityRoutes.get('/dashboard', requirePermission('security.dashboard.read'), asyncRoute(async (req: Request, res: Response) => {
  const stats = await securityService.getDashboardStats();
  res.json({ success: true, data: stats });
}));

// Security Events
securityRoutes.get('/events', requirePermission('security.events.read'), asyncRoute(async (req: Request, res: Response) => {
  const filters = {
    eventType: req.query.eventType as any,
    severity: req.query.severity as any,
    actorUserId: req.query.actorUserId ? parseInt(req.query.actorUserId as string, 10) : undefined,
    targetUserId: req.query.targetUserId ? parseInt(req.query.targetUserId as string, 10) : undefined,
    resourceType: req.query.resourceType as string,
    startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
    endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };
  const events = await securityService.getEvents(filters);
  res.json({ success: true, data: events });
}));

securityRoutes.get('/events/:id', requirePermission('security.events.read'), asyncRoute(async (req: Request, res: Response) => {
  const event = await securityService.getEventById(req.params.id);
  if (!event) {
    res.status(404).json({ success: false, error: 'Security event not found' });
    return;
  }
  res.json({ success: true, data: event });
}));

securityRoutes.post('/events', requirePermission('security.events.read'), asyncRoute(async (req: Request, res: Response) => {
  const event = await securityService.recordEvent(req.body, req);
  res.status(201).json({ success: true, data: event });
}));

// Security Incidents
securityRoutes.get('/incidents', requirePermission('security.incidents.read'), asyncRoute(async (req: Request, res: Response) => {
  const filters = {
    status: req.query.status as any,
    severity: req.query.severity as any,
    assignedToId: req.query.assignedToId ? parseInt(req.query.assignedToId as string, 10) : undefined,
    reportedById: req.query.reportedById ? parseInt(req.query.reportedById as string, 10) : undefined,
    startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
    endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };
  const incidents = await securityService.getIncidents(filters);
  res.json({ success: true, data: incidents });
}));

securityRoutes.get('/incidents/:id', requirePermission('security.incidents.read'), asyncRoute(async (req: Request, res: Response) => {
  const incident = await securityService.getIncidentById(req.params.id);
  if (!incident) {
    res.status(404).json({ success: false, error: 'Security incident not found' });
    return;
  }
  const timeline = await securityService.getIncidentTimeline(req.params.id);
  res.json({ success: true, data: { incident, timeline } });
}));

securityRoutes.post('/incidents', requirePermission('security.incidents.create'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const incident = await securityService.createIncident({ ...req.body, reportedById: user.id, reportedByName: user.fullName });
  res.status(201).json({ success: true, data: incident });
}));

securityRoutes.patch('/incidents/:id', requirePermission('security.incidents.manage'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const incident = await securityService.updateIncident(req.params.id, req.body, user.id, user.fullName);
  if (!incident) {
    res.status(404).json({ success: false, error: 'Security incident not found' });
    return;
  }
  res.json({ success: true, data: incident });
}));

securityRoutes.post('/incidents/:id/timeline', requirePermission('security.incidents.manage'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const entry = await securityService.addIncidentTimelineEntry({ incidentId: req.params.id, actorId: user.id, actorName: user.fullName, ...req.body });
  res.status(201).json({ success: true, data: entry });
}));

// Backup Records
securityRoutes.get('/backups', requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
  const filters = {
    backupType: req.query.backupType as any,
    status: req.query.status as any,
    startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
    endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
    offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
  };
  const backups = await securityService.getBackupRecords(filters);
  res.json({ success: true, data: backups });
}));

securityRoutes.get('/backups/:id', requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
  const backup = await securityService.getBackupRecordById(req.params.id);
  if (!backup) {
    res.status(404).json({ success: false, error: 'Backup record not found' });
    return;
  }
  res.json({ success: true, data: backup });
}));

securityRoutes.post('/backups', requirePermission('security.backups.create'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const backup = await securityService.createBackupRecord({ ...req.body, initiatedById: user.id, initiatedByName: user.fullName });
  res.status(201).json({ success: true, data: backup });
}));

securityRoutes.patch('/backups/:id', requirePermission('security.backups.manage'), asyncRoute(async (req: Request, res: Response) => {
  const backup = await securityService.updateBackupRecord(req.params.id, req.body);
  if (!backup) {
    res.status(404).json({ success: false, error: 'Backup record not found' });
    return;
  }
  res.json({ success: true, data: backup });
}));

// Backup Schedules
securityRoutes.get('/backup-schedules', requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
  const schedules = await securityService.getBackupSchedules();
  res.json({ success: true, data: schedules });
}));

securityRoutes.post('/backup-schedules', requirePermission('security.backups.manage'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const schedule = await securityService.createBackupSchedule({ ...req.body, createdById: user.id, createdByName: user.fullName });
  res.status(201).json({ success: true, data: schedule });
}));

securityRoutes.patch('/backup-schedules/:id', requirePermission('security.backups.manage'), asyncRoute(async (req: Request, res: Response) => {
  const schedule = await securityService.updateBackupSchedule(req.params.id, req.body);
  if (!schedule) {
    res.status(404).json({ success: false, error: 'Backup schedule not found' });
    return;
  }
  res.json({ success: true, data: schedule });
}));

// Restore Records
securityRoutes.get('/restores', requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
  const backupRecordId = req.query.backupRecordId as string;
  const restores = await securityService.getRestoreRecords(backupRecordId);
  res.json({ success: true, data: restores });
}));

securityRoutes.get('/restores/:id', requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
  const restore = await securityService.getRestoreRecordById(req.params.id);
  if (!restore) {
    res.status(404).json({ success: false, error: 'Restore record not found' });
    return;
  }
  res.json({ success: true, data: restore });
}));

securityRoutes.post('/restores', requirePermission('security.backups.restore'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const restore = await securityService.createRestoreRecord({ ...req.body, initiatedById: user.id, initiatedByName: user.fullName });
  res.status(201).json({ success: true, data: restore });
}));

securityRoutes.patch('/restores/:id', requirePermission('security.backups.restore'), asyncRoute(async (req: Request, res: Response) => {
  const restore = await securityService.updateRestoreRecord(req.params.id, req.body);
  if (!restore) {
    res.status(404).json({ success: false, error: 'Restore record not found' });
    return;
  }
  res.json({ success: true, data: restore });
}));

// Disaster Recovery Plans
securityRoutes.get('/disaster-recovery', requirePermission('security.compliance.read'), asyncRoute(async (req: Request, res: Response) => {
  const plans = await securityService.getDisasterRecoveryPlans();
  res.json({ success: true, data: plans });
}));

securityRoutes.post('/disaster-recovery', requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const plan = await securityService.createDisasterRecoveryPlan({ ...req.body, createdById: user.id, createdByName: user.fullName });
  res.status(201).json({ success: true, data: plan });
}));

securityRoutes.patch('/disaster-recovery/:id', requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
  const plan = await securityService.updateDisasterRecoveryPlan(req.params.id, req.body);
  if (!plan) {
    res.status(404).json({ success: false, error: 'Disaster recovery plan not found' });
    return;
  }
  res.json({ success: true, data: plan });
}));

// Compliance Policies
securityRoutes.get('/compliance/policies', requirePermission('security.compliance.read'), asyncRoute(async (req: Request, res: Response) => {
  const policies = await securityService.getCompliancePolicies();
  res.json({ success: true, data: policies });
}));

securityRoutes.post('/compliance/policies', requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const policy = await securityService.createCompliancePolicy({ ...req.body, createdById: user.id, createdByName: user.fullName });
  res.status(201).json({ success: true, data: policy });
}));

securityRoutes.patch('/compliance/policies/:id', requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
  const policy = await securityService.updateCompliancePolicy(req.params.id, req.body);
  if (!policy) {
    res.status(404).json({ success: false, error: 'Compliance policy not found' });
    return;
  }
  res.json({ success: true, data: policy });
}));

// Compliance Assessments
securityRoutes.get('/compliance/assessments', requirePermission('security.compliance.read'), asyncRoute(async (req: Request, res: Response) => {
  const policyId = req.query.policyId as string;
  const assessments = await securityService.getComplianceAssessments(policyId);
  res.json({ success: true, data: assessments });
}));

securityRoutes.post('/compliance/assessments', requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const assessment = await securityService.createComplianceAssessment({ ...req.body, assessedById: user.id, assessedByName: user.fullName });
  res.status(201).json({ success: true, data: assessment });
}));

// Security Configurations
securityRoutes.get('/config', requirePermission('security.policies.read'), asyncRoute(async (req: Request, res: Response) => {
  const category = req.query.category as string;
  const configs = await securityService.getSecurityConfigurations(category as any);
  res.json({ success: true, data: configs });
}));

securityRoutes.get('/config/:key', requirePermission('security.policies.read'), asyncRoute(async (req: Request, res: Response) => {
  const config = await securityService.getSecurityConfiguration(req.params.key);
  if (!config) {
    res.status(404).json({ success: false, error: 'Security configuration not found' });
    return;
  }
  res.json({ success: true, data: config });
}));

securityRoutes.patch('/config/:key', requirePermission('security.policies.manage'), asyncRoute(async (req: Request, res: Response) => {
  const user = req.staffUser! as any;
  const config = await securityService.updateSecurityConfiguration(req.params.key, req.body.value, user.id, user.fullName);
  if (!config) {
    res.status(404).json({ success: false, error: 'Security configuration not found' });
    return;
  }
  res.json({ success: true, data: config });
}));

securityRoutes.post('/config/seed-defaults', requirePermission('security.policies.manage'), asyncRoute(async (req: Request, res: Response) => {
  await securityService.seedDefaultConfigurations();
  res.json({ success: true, message: 'Default security configurations seeded' });
}));