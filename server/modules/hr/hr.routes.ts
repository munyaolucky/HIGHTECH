import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { hasAnyStaffPermission, resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { requireAuth } from '../../middleware/auth.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  createHrModuleSeed,
  getNairobiTodayDate,
  type HrModuleState,
} from '../operations/operationalDomains.state.ts';
import type {
  StaffAttendanceRecord,
  StaffContract,
  StaffLeaveRequest,
  StaffMember,
  StaffWorkload,
} from '../../../src/types/hr.ts';

const router = Router();
router.use(requireAuth);

function getHrState(): HrModuleState {
  const db = getDb();
  if (!db.hrState) {
    db.hrState = cleanOperationalSliceIfNoDemo('hrState', createHrModuleSeed());
    saveDb(db);
  }
  return db.hrState;
}

function canViewAllHr(req: Request): boolean {
  return (
    hasAnyStaffPermission(req.staffUser, [STAFF_PERMISSIONS.HR_VIEW, STAFF_PERMISSIONS.HR_MANAGE]) ||
    ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(req.staffUser?.role ?? '')
  );
}

function canManageHr(req: Request): boolean {
  return (
    hasAnyStaffPermission(req.staffUser, [STAFF_PERMISSIONS.HR_MANAGE]) ||
    ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(req.staffUser?.role ?? '')
  );
}

function resolveSelfStaffRecord(state: HrModuleState, req: Request): StaffMember | undefined {
  const user = req.staffUser;
  if (!user) return undefined;
  return state.staff.find(
    (s) =>
      s.userId === user.id ||
      s.email.toLowerCase() === user.email.toLowerCase() ||
      (user.employeeNumber && s.employeeNumber.toUpperCase() === user.employeeNumber.toUpperCase())
  );
}

router.get('/state', (req: Request, res: Response) => {
  const state = getHrState();
  if (canViewAllHr(req)) {
    res.json({ success: true, data: state });
    return;
  }

  const self = resolveSelfStaffRecord(state, req);
  if (!self) {
    res.json({
      success: true,
      data: {
        staff: [],
        contracts: [],
        leaveRequests: [],
        attendance: [],
        workloads: [],
        auditLog: [],
      },
    });
    return;
  }

  res.json({
    success: true,
    data: {
      staff: [self],
      contracts: state.contracts.filter((c) => c.staffId === self.id),
      leaveRequests: state.leaveRequests.filter((l) => l.staffId === self.id),
      attendance: state.attendance.filter((a) => a.staffId === self.id),
      workloads: state.workloads.filter((w) => w.staffId === self.id),
      auditLog: [],
    },
  });
});

router.post('/staff', (req: Request, res: Response) => {
  if (!canManageHr(req)) {
    res.status(403).json({ success: false, error: 'HR management permission required to create staff files.' });
    return;
  }
  const fullName = String(req.body?.fullName ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const department = String(req.body?.department ?? '').trim();
  const jobTitle = String(req.body?.jobTitle ?? '').trim();
  const branch = String(req.body?.branch ?? 'Nairobi Main Campus').trim();

  if (!fullName || !email || !department || !jobTitle) {
    res.status(400).json({ success: false, error: 'Full name, email, department, and job title are required.' });
    return;
  }

  const db = getDb();
  const state = getHrState();
  if (state.staff.some((s) => s.email.toLowerCase() === email)) {
    res.status(409).json({ success: false, error: `Staff profile for ${email} already exists.` });
    return;
  }

  const nextSeq = state.staff.length + 1;
  const member: StaffMember = {
    id: `stf-${crypto.randomUUID().slice(0, 6)}`,
    userId: String(req.body?.userId ?? `usr-${crypto.randomUUID().slice(0, 6)}`),
    employeeNumber: `HCA/STAFF/2026/${String(nextSeq).padStart(3, '0')}`,
    fullName,
    email,
    branch,
    department,
    jobTitle,
    employmentType: req.body?.employmentType ?? 'FULL_TIME',
    status: req.body?.status ?? 'ACTIVE',
    joiningDate: String(req.body?.joiningDate ?? getNairobiTodayDate()),
    probationEndDate: req.body?.probationEndDate ? String(req.body.probationEndDate) : undefined,
    workLocation: String(req.body?.workLocation ?? `${branch} Block A`),
    linkedDocumentRefs: Array.isArray(req.body?.linkedDocumentRefs)
      ? req.body.linkedDocumentRefs.map(String)
      : [],
  };

  state.staff.unshift(member);
  const actor = resolveActorIdentity(req)!;
  state.auditLog.unshift({
    id: `hraud-${Date.now()}`,
    actor: `${actor.name} (${actor.role})`,
    action: `Created staff file ${member.employeeNumber} for ${member.fullName}.`,
    timestamp: new Date().toISOString(),
  });
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'HR_STAFF_CREATED',
    description: `Created HR staff file ${member.employeeNumber} (${member.fullName}).`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: member });
});

router.patch('/staff/:id/status', (req: Request, res: Response) => {
  if (!canManageHr(req)) {
    res.status(403).json({ success: false, error: 'HR management permission required.' });
    return;
  }
  const db = getDb();
  const state = getHrState();
  const member = state.staff.find((s) => s.id === String(req.params.id));
  if (!member) {
    res.status(404).json({ success: false, error: 'Staff member not found.' });
    return;
  }

  const nextStatus = String(req.body?.status ?? '').toUpperCase() as StaffMember['status'];
  if (!['ACTIVE', 'PROBATION', 'ON_LEAVE', 'TERMINATED'].includes(nextStatus)) {
    res.status(400).json({ success: false, error: 'Invalid staff employment status.' });
    return;
  }

  member.status = nextStatus;
  if (nextStatus === 'TERMINATED') {
    for (const c of state.contracts) {
      if (c.staffId === member.id && ['DRAFT', 'SUBMITTED', 'APPROVED', 'ACTIVE'].includes(c.status)) {
        c.status = 'TERMINATED';
        c.reviewNote = `Auto-terminated on separation (${getNairobiTodayDate()}).`;
      }
    }
  }

  const actor = resolveActorIdentity(req)!;
  state.auditLog.unshift({
    id: `hraud-${Date.now()}`,
    actor: `${actor.name} (${actor.role})`,
    action: `Updated staff ${member.employeeNumber} status to ${nextStatus}.`,
    timestamp: new Date().toISOString(),
  });
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'HR_STAFF_STATUS_CHANGED',
    description: `Changed ${member.employeeNumber} employment status to ${nextStatus}.`,
  });
  saveDb(db);
  res.json({ success: true, data: member });
});

router.post('/contracts', (req: Request, res: Response) => {
  if (!canManageHr(req)) {
    res.status(403).json({ success: false, error: 'HR management permission required to draft contracts.' });
    return;
  }
  const db = getDb();
  const state = getHrState();
  const staff = state.staff.find((s) => s.id === String(req.body?.staffId ?? ''));
  if (!staff) {
    res.status(404).json({ success: false, error: 'Staff member not found for contract.' });
    return;
  }

  const startDate = String(req.body?.startDate ?? '');
  const endDate = String(req.body?.endDate ?? '');
  const salary = Number(req.body?.monthlySalaryKes ?? 0);
  if (!startDate || !endDate || startDate > endDate || salary <= 0) {
    res.status(400).json({ success: false, error: 'Valid contract dates and positive salary are required.' });
    return;
  }

  const actor = resolveActorIdentity(req)!;
  const contract: StaffContract = {
    id: `cnt-${crypto.randomUUID().slice(0, 6)}`,
    contractNumber: `CNT-2026-${String(state.contracts.length + 10).padStart(3, '0')}`,
    staffId: staff.id,
    staffName: staff.fullName,
    position: String(req.body?.position ?? staff.jobTitle),
    employmentType: req.body?.employmentType ?? staff.employmentType,
    startDate,
    endDate,
    monthlySalaryKes: Math.round(salary),
    status: req.body?.submitImmediately ? 'SUBMITTED' : 'DRAFT',
    createdByUserId: actor.id,
    createdByName: actor.name,
  };

  state.contracts.unshift(contract);
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'HR_CONTRACT_CREATED',
    description: `Created contract ${contract.contractNumber} (${contract.status}) for ${staff.fullName}.`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: contract });
});

router.post('/contracts/:id/submit', (req: Request, res: Response) => {
  if (!canManageHr(req)) {
    res.status(403).json({ success: false, error: 'HR management permission required.' });
    return;
  }
  const db = getDb();
  const state = getHrState();
  const contract = state.contracts.find((c) => c.id === String(req.params.id));
  if (!contract) {
    res.status(404).json({ success: false, error: 'Contract not found.' });
    return;
  }
  if (contract.status !== 'DRAFT') {
    res.status(409).json({ success: false, error: `Only DRAFT contracts can be submitted (currently ${contract.status}).` });
    return;
  }
  contract.status = 'SUBMITTED';
  saveDb(db);
  res.json({ success: true, data: contract });
});

router.post('/contracts/:id/review', (req: Request, res: Response) => {
  if (!canManageHr(req)) {
    res.status(403).json({ success: false, error: 'HR review authorization required.' });
    return;
  }
  const db = getDb();
  const state = getHrState();
  const contract = state.contracts.find((c) => c.id === String(req.params.id));
  if (!contract) {
    res.status(404).json({ success: false, error: 'Contract not found.' });
    return;
  }
  if (contract.status !== 'SUBMITTED') {
    res.status(409).json({ success: false, error: `Contract must be SUBMITTED before review (currently ${contract.status}).` });
    return;
  }

  const actor = resolveActorIdentity(req)!;
  const staff = state.staff.find((s) => s.id === contract.staffId);
  if (contract.createdByUserId === actor.id || staff?.userId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: contract creator or contract holder cannot review/approve the contract.',
    });
    return;
  }

  const decision = String(req.body?.decision ?? 'APPROVE').toUpperCase();
  const note = String(req.body?.note ?? '').trim();
  if (decision === 'REJECT' && !note) {
    res.status(400).json({ success: false, error: 'A review note is required when rejecting a contract.' });
    return;
  }

  contract.status = decision === 'REJECT' ? 'REJECTED' : 'APPROVED';
  contract.reviewedByUserId = actor.id;
  contract.reviewedByName = actor.name;
  contract.reviewNote = note || 'Approved after HR independent review.';

  state.auditLog.unshift({
    id: `hraud-${Date.now()}`,
    actor: `${actor.name} (${actor.role})`,
    action: `${contract.status} contract ${contract.contractNumber} for ${contract.staffName}.`,
    timestamp: new Date().toISOString(),
  });
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `HR_CONTRACT_${contract.status}`,
    description: `Contract ${contract.contractNumber} marked ${contract.status}.`,
  });
  saveDb(db);
  res.json({ success: true, data: contract });
});

router.post('/contracts/:id/activate', (req: Request, res: Response) => {
  if (!canManageHr(req)) {
    res.status(403).json({ success: false, error: 'HR management permission required.' });
    return;
  }
  const db = getDb();
  const state = getHrState();
  const contract = state.contracts.find((c) => c.id === String(req.params.id));
  if (!contract) {
    res.status(404).json({ success: false, error: 'Contract not found.' });
    return;
  }
  if (contract.status !== 'APPROVED') {
    res.status(409).json({ success: false, error: 'Only APPROVED contracts can be activated.' });
    return;
  }
  contract.status = 'ACTIVE';
  const actor = resolveActorIdentity(req)!;
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'HR_CONTRACT_ACTIVATED',
    description: `Activated contract ${contract.contractNumber}.`,
  });
  saveDb(db);
  res.json({ success: true, data: contract });
});

router.post('/leave', (req: Request, res: Response) => {
  const db = getDb();
  const state = getHrState();
  const actor = resolveActorIdentity(req)!;

  let targetStaff: StaffMember | undefined;
  if (req.body?.staffId && canManageHr(req)) {
    targetStaff = state.staff.find((s) => s.id === String(req.body.staffId));
  } else {
    targetStaff = resolveSelfStaffRecord(state, req);
  }
  if (!targetStaff) {
    res.status(404).json({ success: false, error: 'Target staff profile not found.' });
    return;
  }

  const startDate = String(req.body?.startDate ?? '');
  const endDate = String(req.body?.endDate ?? '');
  const requestedDays = Number(req.body?.requestedDays ?? 0);
  const reason = String(req.body?.reason ?? '').trim();

  if (!startDate || !endDate || startDate > endDate || !reason) {
    res.status(400).json({ success: false, error: 'Valid leave startDate, endDate, and reason are required.' });
    return;
  }
  if (!Number.isFinite(requestedDays) || requestedDays <= 0 || Math.round(requestedDays * 2) !== requestedDays * 2) {
    res.status(400).json({ success: false, error: 'Leave duration must be positive in 0.5-day increments.' });
    return;
  }

  const overlapping = state.leaveRequests.find(
    (l) =>
      l.staffId === targetStaff.id &&
      ['SUBMITTED', 'APPROVED'].includes(l.status) &&
      startDate <= l.endDate &&
      endDate >= l.startDate
  );
  if (overlapping) {
    res.status(409).json({
      success: false,
      error: `Overlapping leave request already exists (${overlapping.reference}: ${overlapping.startDate} to ${overlapping.endDate}).`,
    });
    return;
  }

  const leave: StaffLeaveRequest = {
    id: `lv-${crypto.randomUUID().slice(0, 6)}`,
    reference: `LVE-2026-${String(state.leaveRequests.length + 20).padStart(3, '0')}`,
    staffId: targetStaff.id,
    staffName: targetStaff.fullName,
    leaveType: req.body?.leaveType ?? 'ANNUAL',
    startDate,
    endDate,
    requestedDays,
    reason,
    status: 'SUBMITTED',
    createdAt: new Date().toISOString(),
  };

  state.leaveRequests.unshift(leave);
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'HR_LEAVE_SUBMITTED',
    description: `Submitted ${leave.leaveType} leave ${leave.reference} (${requestedDays} days).`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: leave });
});

router.post('/leave/:id/review', (req: Request, res: Response) => {
  if (!canManageHr(req)) {
    res.status(403).json({ success: false, error: 'HR management authorization required to review leave.' });
    return;
  }
  const db = getDb();
  const state = getHrState();
  const leave = state.leaveRequests.find((l) => l.id === String(req.params.id));
  if (!leave) {
    res.status(404).json({ success: false, error: 'Leave request not found.' });
    return;
  }
  if (leave.status !== 'SUBMITTED') {
    res.status(409).json({ success: false, error: `Leave request is already ${leave.status}.` });
    return;
  }

  const actor = resolveActorIdentity(req)!;
  const staff = state.staff.find((s) => s.id === leave.staffId);
  if (staff?.userId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Self-approval blocked: staff cannot approve or reject their own leave request.',
    });
    return;
  }

  const decision = String(req.body?.decision ?? 'APPROVE').toUpperCase();
  const reviewNote = String(req.body?.note ?? '').trim();
  if (decision === 'REJECT' && !reviewNote) {
    res.status(400).json({ success: false, error: 'A review note is required when rejecting leave.' });
    return;
  }

  leave.status = decision === 'REJECT' ? 'REJECTED' : 'APPROVED';
  leave.reviewedByName = actor.name;
  leave.reviewNote = reviewNote || 'Approved.';

  state.auditLog.unshift({
    id: `hraud-${Date.now()}`,
    actor: `${actor.name} (${actor.role})`,
    action: `${leave.status} leave request ${leave.reference} for ${leave.staffName}.`,
    timestamp: new Date().toISOString(),
  });
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `HR_LEAVE_${leave.status}`,
    description: `Leave request ${leave.reference} marked ${leave.status}.`,
  });
  saveDb(db);
  res.json({ success: true, data: leave });
});

router.post('/leave/:id/cancel', (req: Request, res: Response) => {
  const db = getDb();
  const state = getHrState();
  const leave = state.leaveRequests.find((l) => l.id === String(req.params.id));
  if (!leave) {
    res.status(404).json({ success: false, error: 'Leave request not found.' });
    return;
  }
  const self = resolveSelfStaffRecord(state, req);
  if (!canManageHr(req) && self?.id !== leave.staffId) {
    res.status(403).json({ success: false, error: 'Not authorized to cancel this leave request.' });
    return;
  }
  if (leave.status !== 'SUBMITTED') {
    res.status(409).json({ success: false, error: 'Only SUBMITTED leave requests can be cancelled.' });
    return;
  }
  leave.status = 'CANCELLED';
  saveDb(db);
  res.json({ success: true, data: leave });
});

router.post('/attendance', (req: Request, res: Response) => {
  const db = getDb();
  const state = getHrState();
  const self = resolveSelfStaffRecord(state, req);
  const staff =
    req.body?.staffId && canManageHr(req)
      ? state.staff.find((s) => s.id === String(req.body.staffId))
      : self;

  if (!staff) {
    res.status(404).json({ success: false, error: 'Staff profile not found for attendance.' });
    return;
  }

  const record: StaffAttendanceRecord = {
    id: `att-${crypto.randomUUID().slice(0, 6)}`,
    staffId: staff.id,
    staffName: staff.fullName,
    date: String(req.body?.date ?? getNairobiTodayDate()),
    status: req.body?.status ?? 'PRESENT',
    checkIn: req.body?.checkIn ? String(req.body.checkIn) : '08:00',
    checkOut: req.body?.checkOut ? String(req.body.checkOut) : undefined,
    note: req.body?.note ? String(req.body.note) : undefined,
  };
  state.attendance.unshift(record);
  saveDb(db);
  res.status(201).json({ success: true, data: record });
});

router.post('/workloads', (req: Request, res: Response) => {
  const role = req.staffUser?.role ?? '';
  if (!canManageHr(req) && !['HOD', 'ACADEMIC_DEAN', 'REGISTRAR'].includes(role)) {
    res.status(403).json({ success: false, error: 'HR or Academic leadership permission required to assign workloads.' });
    return;
  }
  const db = getDb();
  const state = getHrState();
  const staff = state.staff.find((s) => s.id === String(req.body?.staffId ?? ''));
  if (!staff) {
    res.status(404).json({ success: false, error: 'Staff member not found.' });
    return;
  }
  const title = String(req.body?.title ?? '').trim();
  const weeklyHours = Number(req.body?.weeklyHours ?? 0);
  if (!title || weeklyHours <= 0 || weeklyHours > 60) {
    res.status(400).json({ success: false, error: 'Valid workload title and weeklyHours (1-60) are required.' });
    return;
  }

  const workload: StaffWorkload = {
    id: `wkl-${crypto.randomUUID().slice(0, 6)}`,
    staffId: staff.id,
    staffName: staff.fullName,
    workloadType: req.body?.workloadType ?? 'TEACHING',
    courseOfferingCode: req.body?.courseOfferingCode ? String(req.body.courseOfferingCode) : undefined,
    title,
    weeklyHours,
    startDate: String(req.body?.startDate ?? getNairobiTodayDate()),
    endDate: String(req.body?.endDate ?? '2026-12-31'),
    status: 'ACTIVE',
  };
  state.workloads.unshift(workload);
  saveDb(db);
  res.status(201).json({ success: true, data: workload });
});

export default router;
