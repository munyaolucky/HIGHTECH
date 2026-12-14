import type { Request, Response, NextFunction } from 'express';
import { securityService } from './security.service.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { asyncRoute } from '../../lib/asyncRoute.ts';

export function registerSecurityRoutes(app: Express.Application): void {
  app.get('/api/security/dashboard', requireAuth, requirePermission('security.dashboard.read'), asyncRoute(async (req: Request, res: Response) => {
    const stats = await securityService.getDashboardStats();
    res.json({ success: true, data: stats });
  }));

  // Security Events
  app.get('/api/security/events', requireAuth, requirePermission('security.events.read'), asyncRoute(async (req: Request, res: Response) => {
    const filters = {
      eventType: req.query.eventType as string,
      severity: req.query.severity as string,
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

  app.get('/api/security/events/:id', requireAuth, requirePermission('security.events.read'), asyncRoute(async (req: Request, res: Response) => {
    const event = await securityService.getEventById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, error: 'Security event not found' });
    }
    res.json({ success: true, data: event });
  }));

  app.post('/api/security/events', requireAuth, requirePermission('security.events.read'), asyncRoute(async (req: Request, res: Response) => {
    const event = await securityService.recordEvent(req.body, req);
    res.status(201).json({ success: true, data: event });
  }));

  // Security Incidents
  app.get('/api/security/incidents', requireAuth, requirePermission('security.incidents.read'), asyncRoute(async (req: Request, res: Response) => {
    const filters = {
      status: req.query.status as string,
      severity: req.query.severity as string,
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

  app.get('/api/security/incidents/:id', requireAuth, requirePermission('security.incidents.read'), asyncRoute(async (req: Request, res: Response) => {
    const incident = await securityService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, error: 'Security incident not found' });
    }
    const timeline = await securityService.getIncidentTimeline(req.params.id);
    res.json({ success: true, data: { incident, timeline } });
  }));

  app.post('/api/security/incidents', requireAuth, requirePermission('security.incidents.create'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const incident = await securityService.createIncident({
      ...req.body,
      reportedById: user.id,
      reportedByName: user.fullName,
    });
    res.status(201).json({ success: true, data: incident });
  }));

  app.patch('/api/security/incidents/:id', requireAuth, requirePermission('security.incidents.manage'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const incident = await securityService.updateIncident(req.params.id, req.body, user.id, user.fullName);
    if (!incident) {
      return res.status(404).json({ success: false, error: 'Security incident not found' });
    }
    res.json({ success: true, data: incident });
  }));

  app.post('/api/security/incidents/:id/timeline', requireAuth, requirePermission('security.incidents.manage'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const entry = await securityService.addIncidentTimelineEntry({
      incidentId: req.params.id,
      actorId: user.id,
      actorName: user.fullName,
      ...req.body,
    });
    res.status(201).json({ success: true, data: entry });
  }));

  // Backup Records
  app.get('/api/security/backups', requireAuth, requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
    const filters = {
      backupType: req.query.backupType as string,
      status: req.query.status as string,
      startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
      endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : undefined,
    };
    const backups = await securityService.getBackupRecords(filters);
    res.json({ success: true, data: backups });
  }));

  app.get('/api/security/backups/:id', requireAuth, requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
    const backup = await securityService.getBackupRecordById(req.params.id);
    if (!backup) {
      return res.status(404).json({ success: false, error: 'Backup record not found' });
    }
    res.json({ success: true, data: backup });
  }));

  app.post('/api/security/backups', requireAuth, requirePermission('security.backups.create'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const backup = await securityService.createBackupRecord({
      ...req.body,
      initiatedById: user.id,
      initiatedByName: user.fullName,
    });
    res.status(201).json({ success: true, data: backup });
  }));

  app.patch('/api/security/backups/:id', requireAuth, requirePermission('security.backups.manage'), asyncRoute(async (req: Request, res: Response) => {
    const backup = await securityService.updateBackupRecord(req.params.id, req.body);
    if (!backup) {
      return res.status(404).json({ success: false, error: 'Backup record not found' });
    }
    res.json({ success: true, data: backup });
  }));

  // Backup Schedules
  app.get('/api/security/backup-schedules', requireAuth, requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
    const schedules = await securityService.getBackupSchedules();
    res.json({ success: true, data: schedules });
  }));

  app.post('/api/security/backup-schedules', requireAuth, requirePermission('security.backups.manage'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const schedule = await securityService.createBackupSchedule({
      ...req.body,
      createdById: user.id,
      createdByName: user.fullName,
    });
    res.status(201).json({ success: true, data: schedule });
  }));

  app.patch('/api/security/backup-schedules/:id', requireAuth, requirePermission('security.backups.manage'), asyncRoute(async (req: Request, res: Response) => {
    const schedule = await securityService.updateBackupSchedule(req.params.id, req.body);
    if (!schedule) {
      return res.status(404).json({ success: false, error: 'Backup schedule not found' });
    }
    res.json({ success: true, data: schedule });
  }));

  // Restore Records
  app.get('/api/security/restores', requireAuth, requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
    const backupRecordId = req.query.backupRecordId as string;
    const restores = await securityService.getRestoreRecords(backupRecordId);
    res.json({ success: true, data: restores });
  }));

  app.get('/api/security/restores/:id', requireAuth, requirePermission('security.backups.read'), asyncRoute(async (req: Request, res: Response) => {
    const restore = await securityService.getRestoreRecordById(req.params.id);
    if (!restore) {
      return res.status(404).json({ success: false, error: 'Restore record not found' });
    }
    res.json({ success: true, data: restore });
  }));

  app.post('/api/security/restores', requireAuth, requirePermission('security.backups.restore'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const restore = await securityService.createRestoreRecord({
      ...req.body,
      initiatedById: user.id,
      initiatedByName: user.fullName,
    });
    res.status(201).json({ success: true, data: restore });
  }));

  app.patch('/api/security/restores/:id', requireAuth, requirePermission('security.backups.restore'), asyncRoute(async (req: Request, res: Response) => {
    const restore = await securityService.updateRestoreRecord(req.params.id, req.body);
    if (!restore) {
      return res.status(404).json({ success: false, error: 'Restore record not found' });
    }
    res.json({ success: true, data: restore });
  }));

  // Disaster Recovery Plans
  app.get('/api/security/disaster-recovery', requireAuth, requirePermission('security.compliance.read'), asyncRoute(async (req: Request, res: Response) => {
    const plans = await securityService.getDisasterRecoveryPlans();
    res.json({ success: true, data: plans });
  }));

  app.post('/api/security/disaster-recovery', requireAuth, requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const plan = await securityService.createDisasterRecoveryPlan({
      ...req.body,
      createdById: user.id,
      createdByName: user.fullName,
    });
    res.status(201).json({ success: true, data: plan });
  }));

  app.patch('/api/security/disaster-recovery/:id', requireAuth, requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
    const plan = await securityService.updateDisasterRecoveryPlan(req.params.id, req.body);
    if (!plan) {
      return res.status(404).json({ success: false, error: 'Disaster recovery plan not found' });
    }
    res.json({ success: true, data: plan });
  }));

  // Compliance Policies
  app.get('/api/security/compliance/policies', requireAuth, requirePermission('security.compliance.read'), asyncRoute(async (req: Request, res: Response) => {
    const policies = await securityService.getCompliancePolicies();
    res.json({ success: true, data: policies });
  }));

  app.post('/api/security/compliance/policies', requireAuth, requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const policy = await securityService.createCompliancePolicy({
      ...req.body,
      createdById: user.id,
      createdByName: user.fullName,
    });
    res.status(201).json({ success: true, data: policy });
  }));

  app.patch('/api/security/compliance/policies/:id', requireAuth, requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
    const policy = await securityService.updateCompliancePolicy(req.params.id, req.body);
    if (!policy) {
      return res.status(404).json({ success: false, error: 'Compliance policy not found' });
    }
    res.json({ success: true, data: policy });
  }));

  // Compliance Assessments
  app.get('/api/security/compliance/assessments', requireAuth, requirePermission('security.compliance.read'), asyncRoute(async (req: Request, res: Response) => {
    const policyId = req.query.policyId as string;
    const assessments = await securityService.getComplianceAssessments(policyId);
    res.json({ success: true, data: assessments });
  }));

  app.post('/api/security/compliance/assessments', requireAuth, requirePermission('security.compliance.manage'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const assessment = await securityService.createComplianceAssessment({
      ...req.body,
      assessedById: user.id,
      assessedByName: user.fullName,
    });
    res.status(201).json({ success: true, data: assessment });
  }));

  // Security Configurations
  app.get('/api/security/config', requireAuth, requirePermission('security.policies.read'), asyncRoute(async (req: Request, res: Response) => {
    const category = req.query.category as string;
    const configs = await securityService.getSecurityConfigurations(category);
    res.json({ success: true, data: configs });
  }));

  app.get('/api/security/config/:key', requireAuth, requirePermission('security.policies.read'), asyncRoute(async (req: Request, res: Response) => {
    const config = await securityService.getSecurityConfiguration(req.params.key);
    if (!config) {
      return res.status(404).json({ success: false, error: 'Security configuration not found' });
    }
    res.json({ success: true, data: config });
  }));

  app.patch('/api/security/config/:key', requireAuth, requirePermission('security.policies.manage'), asyncRoute(async (req: Request, res: Response) => {
    const user = req.staffUser!;
    const config = await securityService.updateSecurityConfiguration(req.params.key, req.body.value, user.id, user.fullName);
    if (!config) {
      return res.status(404).json({ success: false, error: 'Security configuration not found' });
    }
    res.json({ success: true, data: config });
  }));

  // Seed default configurations (admin only)
  app.post('/api/security/config/seed-defaults', requireAuth, requirePermission('security.policies.manage'), asyncRoute(async (req: Request, res: Response) => {
    await securityService.seedDefaultConfigurations();
    res.json({ success: true, message: 'Default security configurations seeded' });
  }));
}