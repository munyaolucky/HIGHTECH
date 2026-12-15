import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor } from '../../lib/moduleActor.ts';
import { createAcademicCatalogueRouter, type AcademicCatalogueController } from './academic-catalogue.routes.ts';
import { AdmissionService, AdmissionDecisionService, type AdmissionRepository, type AdmissionDecisionRepository, type StudentEnrolmentService } from './admission.service.ts';
import type { Programme } from './academic-catalogue.types.ts';

interface ApplicationRecord {
  id: string;
  applicationNumber: string;
  applicantId: string;
  applicantName: string;
  applicantEmail: string | null;
  programmeId: string;
  intakeId: string;
  status: string;
  submittedAt: string;
  decisionAt?: string;
  enrolledStudentId?: string;
  registrationNumber?: string;
}

function state() {
  const db = getDb();
  db.academicCatalogueState ??= { faculties: [], applications: [], decisions: [], seededFromStore: true };
  return db.academicCatalogueState;
}

function persist(): void {
  saveDb(getDb());
}

function durationForLevel(level: string): { durationValue: number; durationUnit: Programme['durationUnit'] } {
  const l = level.toUpperCase();
  if (l.includes('CERTIFICATE')) return { durationValue: 1, durationUnit: 'YEARS' };
  if (l.includes('DIPLOMA')) return { durationValue: 2, durationUnit: 'YEARS' };
  if (l.includes('BACHELOR') || l.includes('DEGREE')) return { durationValue: 4, durationUnit: 'YEARS' };
  return { durationValue: 3, durationUnit: 'YEARS' };
}

const STAFF_REVIEW_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'ADMISSIONS_OFFICER', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']);

const admissionRepository: AdmissionRepository & AdmissionDecisionRepository = {
  async getOpenProgrammeIntake(programmeId: string, intakeId: string) {
    const db = getDb();
    const programme = db.programmes.find((p) => p.id === programmeId || p.code === programmeId);
    const intake = db.intakes.find((i) => i.id === intakeId || i.code === intakeId);
    if (!programme || !intake) return null;
    const taken = (state().applications as unknown as ApplicationRecord[])
      .filter((a) => a.programmeId === programme.id && a.intakeId === intake.id && a.status !== 'REJECTED' && a.status !== 'WITHDRAWN').length;
    const capacity = 60;
    return {
      programmeId: programme.id,
      intakeId: intake.id,
      programmeApproved: programme.active,
      applicationOpen: intake.active,
      availablePlaces: Math.max(0, capacity - taken),
      applicationDeadline: new Date(`${intake.startDate}T23:59:59`),
    };
  },
  async findDuplicateApplication(input) {
    return (state().applications as unknown as ApplicationRecord[])
      .some((a) => a.applicantId === input.applicantId && a.programmeId === input.programmeId && a.intakeId === input.intakeId && a.status !== 'REJECTED' && a.status !== 'WITHDRAWN');
  },
  async createApplication(input) {
    const record: ApplicationRecord = {
      id: `catapp-${randomUUID()}`,
      applicationNumber: input.applicationNumber,
      applicantId: input.applicantId,
      applicantName: '',
      applicantEmail: null,
      programmeId: input.programmeId,
      intakeId: input.intakeId,
      status: input.status,
      submittedAt: input.submittedAt.toISOString(),
    };
    (state().applications as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id, applicationNumber: record.applicationNumber };
  },
  async getApplication(id: string) {
    const app = (state().applications as unknown as ApplicationRecord[]).find((a) => a.id === id);
    return app ? { id: app.id, status: app.status, applicantId: app.applicantId, programmeId: app.programmeId, intakeId: app.intakeId } : null;
  },
  async saveDecision(input) {
    (state().decisions as Array<Record<string, unknown>>).unshift({
      id: `dec-${randomUUID()}`,
      applicationId: input.applicationId,
      decision: input.decision,
      reason: input.reason,
      decidedBy: input.decidedBy,
      decidedAt: new Date().toISOString(),
    });
    persist();
  },
  async updateApplicationStatus(applicationId: string, status: string): Promise<void> {
    const app = (state().applications as unknown as ApplicationRecord[]).find((a) => a.id === applicationId);
    if (!app) throw new Error('APPLICATION_NOT_FOUND');
    app.status = status;
    app.decisionAt = new Date().toISOString();
    persist();
  },
};

const enrolmentService: StudentEnrolmentService = {
  async enrolFromAcceptedOffer(input) {
    const db = getDb();
    const st = state();
    const application = (st.applications as unknown as ApplicationRecord[]).find((a) => a.id === input.applicationId);
    if (!application) throw new Error('APPLICATION_NOT_FOUND');
    if (application.enrolledStudentId) {
      return { studentId: application.enrolledStudentId, registrationNumber: application.registrationNumber ?? '' };
    }
    const programme = db.programmes.find((p) => p.id === input.programmeId);
    if (!programme) throw new Error('PROGRAMME_NOT_FOUND');
    const department = db.departments.find((d) => d.id === programme.departmentId);
    const campus = department ? db.campuses.find((c) => c.id === department.campusId) : db.campuses[0];
    const year = new Date().getFullYear();
    db.sequences.studentSeq += 1;
    const registrationNumber = `HCA/STU/${year}/${String(db.sequences.studentSeq).padStart(4, '0')}`;
    const student = {
      id: `stu-${randomUUID()}`,
      admissionNumber: registrationNumber,
      fullName: application.applicantName || 'Accepted Applicant',
      email: application.applicantEmail || `${registrationNumber.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@students.hitech.ac.ke`,
      programme: programme.name,
      campusId: campus?.id ?? 'main-campus',
      campusName: campus?.name ?? 'Main Campus',
      status: 'PROVISIONAL' as const,
      createdAt: new Date().toISOString(),
      createdById: input.acceptedBy,
    };
    db.studentAccounts.unshift(student);
    application.enrolledStudentId = student.id;
    application.registrationNumber = registrationNumber;
    persist();
    return { studentId: student.id, registrationNumber };
  },
};

function jsonError(res: Response, status: number, message: string) {
  return res.status(status).json({ success: false, error: message });
}

function mapError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Request failed.';
  const map: Record<string, number> = {
    PROGRAMME_NOT_AVAILABLE: 404,
    APPLICATION_NOT_FOUND: 404,
    DUPLICATE_APPLICATION: 409,
    INTAKE_CAPACITY_REACHED: 409,
    APPLICATIONS_CLOSED: 409,
    APPLICATION_DEADLINE_PASSED: 409,
    APPLICATION_NOT_REVIEWABLE: 409,
    ACCEPTED_APPLICATION_REQUIRED: 409,
    DECISION_REASON_REQUIRED: 400,
  };
  return jsonError(res, map[message] ?? 400, message);
}

const controller: AcademicCatalogueController = {
  listFaculties: (req: Request, res: Response) => {
    const db = getDb();
    const faculties = db.campuses.map((c) => ({ id: c.id, code: c.code, name: c.name, status: c.active ? 'ACTIVE' : 'INACTIVE' }));
    res.json({ success: true, data: faculties });
  },
  listDepartments: (req: Request, res: Response) => {
    const db = getDb();
    const departments = db.departments.map((d) => ({
      id: d.id, facultyId: d.campusId, code: d.code, name: d.name, status: d.active ? 'ACTIVE' : 'INACTIVE',
    }));
    res.json({ success: true, data: departments });
  },
  listProgrammes: (req: Request, res: Response) => {
    const db = getDb();
    const programmes: Programme[] = db.programmes.map((p) => ({
      id: p.id,
      departmentId: p.departmentId,
      code: p.code,
      title: p.name,
      qualificationLevel: p.level,
      ...durationForLevel(p.level),
      approvalStatus: p.active ? 'APPROVED' : 'DRAFT',
    }));
    res.json({ success: true, data: programmes });
  },
  getProgramme: (req: Request, res: Response) => {
    const db = getDb();
    const p = db.programmes.find((x) => x.id === req.params.programmeId || x.code === req.params.programmeId);
    if (!p) return jsonError(res, 404, 'PROGRAMME_NOT_FOUND');
    const programme: Programme = {
      id: p.id, departmentId: p.departmentId, code: p.code, title: p.name,
      qualificationLevel: p.level, ...durationForLevel(p.level),
      approvalStatus: p.active ? 'APPROVED' : 'DRAFT',
    };
    return res.json({ success: true, data: programme });
  },
  listIntakes: (req: Request, res: Response) => {
    const db = getDb();
    const intakes = db.intakes.map((i) => ({
      id: i.id, code: i.code, name: i.name,
      startDate: new Date(`${i.startDate}T00:00:00`).toISOString(),
      applicationDeadline: new Date(`${i.startDate}T23:59:59`).toISOString(),
      status: i.active ? 'OPEN' : 'CLOSED',
    }));
    res.json({ success: true, data: intakes });
  },
  submitApplication: async (req: Request, res: Response) => {
    try {
      const actor = resolveModuleActor(req);
      const programmeId = String(req.body?.programmeId ?? '');
      const intakeId = String(req.body?.intakeId ?? '');
      if (!programmeId || !intakeId) return jsonError(res, 400, 'programmeId and intakeId are required.');
      const service = new AdmissionService(admissionRepository);
      const created = await service.submit({ applicantId: actor.id, programmeId, intakeId });
      const app = (state().applications as unknown as ApplicationRecord[]).find((a) => a.id === created.id);
      if (app) {
        app.applicantName = String(req.body?.applicantName ?? actor.name);
        app.applicantEmail = String(req.body?.email ?? actor.email ?? '') || null;
        persist();
      }
      return res.status(201).json({ success: true, data: app ?? created });
    } catch (err) {
      return mapError(res, err);
    }
  },
  getMyApplications: (req: Request, res: Response) => {
    const actor = resolveModuleActor(req);
    const mine = (state().applications as unknown as ApplicationRecord[]).filter((a) => a.applicantId === actor.id);
    res.json({ success: true, data: mine });
  },
  getApplication: (req: Request, res: Response) => {
    const actor = resolveModuleActor(req);
    const app = (state().applications as unknown as ApplicationRecord[]).find((a) => a.id === req.params.applicationId);
    if (!app) return jsonError(res, 404, 'APPLICATION_NOT_FOUND');
    if (!STAFF_REVIEW_ROLES.has(actor.role) && app.applicantId !== actor.id) {
      return jsonError(res, 403, 'You do not have access to this application.');
    }
    return res.json({ success: true, data: app });
  },
  reviewApplication: async (req: Request, res: Response) => {
    try {
      const app = (state().applications as unknown as ApplicationRecord[]).find((a) => a.id === req.params.applicationId);
      if (!app) return jsonError(res, 404, 'APPLICATION_NOT_FOUND');
      if (app.status !== 'SUBMITTED') return jsonError(res, 409, 'Only submitted applications can be moved under review.');
      app.status = 'UNDER_REVIEW';
      persist();
      return res.json({ success: true, data: app });
    } catch (err) {
      return mapError(res, err);
    }
  },
  recordDecision: async (req: Request, res: Response) => {
    try {
      const actor = resolveModuleActor(req);
      const service = new AdmissionDecisionService(admissionRepository, enrolmentService);
      const result = await service.decide({
        applicationId: req.params.applicationId,
        decision: String(req.body?.decision ?? '') as 'ACCEPT' | 'CONDITIONAL_ACCEPT' | 'REJECT' | 'REQUEST_INFORMATION',
        reason: String(req.body?.reason ?? ''),
        decidedBy: actor.id,
      });
      const app = (state().applications as unknown as ApplicationRecord[]).find((a) => a.id === result.applicationId);
      return res.json({ success: true, data: { ...result, application: app ?? null } });
    } catch (err) {
      return mapError(res, err);
    }
  },
  enrolAcceptedApplicant: async (req: Request, res: Response) => {
    try {
      const actor = resolveModuleActor(req);
      const service = new AdmissionDecisionService(admissionRepository, enrolmentService);
      const result = await service.enrolAcceptedApplicant({ applicationId: req.params.applicationId, acceptedBy: actor.id });
      return res.status(201).json({ success: true, data: result });
    } catch (err) {
      return mapError(res, err);
    }
  },
};

function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const actor = resolveModuleActor(req);
    const staffOnly = new Set(['admissions.application.read', 'admissions.application.review', 'admissions.application.decide', 'admissions.application.enrol']);
    if (staffOnly.has(permission) && !STAFF_REVIEW_ROLES.has(actor.role)) {
      res.status(403).json({ success: false, error: `Missing permission: ${permission}` });
      return;
    }
    next();
  };
}

export function createConfiguredAcademicCatalogueRouter() {
  return createAcademicCatalogueRouter(controller, requirePortalAuth, requirePermission);
}
