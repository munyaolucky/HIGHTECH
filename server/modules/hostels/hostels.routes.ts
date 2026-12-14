import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { hasAnyStaffPermission, resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  createHostelsModuleSeed,
  type HostelsModuleState,
} from '../operations/operationalDomains.state.ts';
import type {
  Hostel,
  HostelAllocation,
  HostelAnnouncement,
  HostelApplication,
  HostelBed,
  HostelCharge,
  HostelMaintenanceRequest,
  HostelRoom,
  HostelVisitor,
  StudentServiceRequest,
} from '../../../src/types/hostels.ts';

const router = Router();
router.use(requirePortalAuth);

function getHostelsState(): HostelsModuleState {
  const db = getDb();
  if (!db.hostelsState) {
    db.hostelsState = cleanOperationalSliceIfNoDemo('hostelsState', createHostelsModuleSeed());
    saveDb(db);
  }
  return db.hostelsState;
}

function isHostelOfficer(req: Request): boolean {
  return ['HOSTEL_OFFICER', 'STUDENT_AFFAIRS', 'ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(
    req.staffUser?.role ?? ''
  );
}

function isWelfareOfficer(req: Request): boolean {
  return ['STUDENT_AFFAIRS', 'ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(
    req.staffUser?.role ?? ''
  );
}

function isFinanceOfficer(req: Request): boolean {
  return Boolean(
    req.staffUser &&
      hasAnyStaffPermission(req.staffUser, [
        STAFF_PERMISSIONS.FINANCE_MANAGE,
        STAFF_PERMISSIONS.FINANCE_VIEW,
      ])
  );
}

router.get('/state', (req: Request, res: Response) => {
  const state = getHostelsState();
  const actor = resolveActorIdentity(req)!;
  const regNo = (actor.regNo ?? '').toUpperCase();
  const staffPrivileged = Boolean(req.staffUser);
  const hostelPriv = isHostelOfficer(req);
  const welfarePriv = isWelfareOfficer(req);
  const financePriv = isFinanceOfficer(req);

  const hostels = staffPrivileged
    ? state.hostels
    : state.hostels.filter((h) => h.occupancyPolicy !== 'STAFF_ONLY');
  const visibleHostelIds = new Set(hostels.map((h) => h.id));

  const rooms = state.rooms.filter((r) => visibleHostelIds.has(r.hostelId));
  const beds = state.beds.filter((b) => visibleHostelIds.has(b.hostelId));

  const applications = hostelPriv
    ? state.applications
    : state.applications.filter((a) => regNo && a.studentRegNo.toUpperCase() === regNo);
  const allocations = hostelPriv
    ? state.allocations
    : state.allocations.filter((a) => regNo && a.studentRegNo.toUpperCase() === regNo);
  const visitors = hostelPriv
    ? state.visitors
    : state.visitors.filter((v) => regNo && v.residentRegNo.toUpperCase() === regNo);
  const charges =
    hostelPriv || financePriv
      ? state.charges
      : state.charges.filter((c) => regNo && c.studentRegNo.toUpperCase() === regNo);

  const supportRequests = state.supportRequests.map((s) => {
    const isRequester = regNo && s.studentRegNo.toUpperCase() === regNo;
    const isAssigned = s.assignedToActorId && s.assignedToActorId === actor.id;
    if (s.restricted && !welfarePriv && !isRequester && !isAssigned) {
      return {
        ...s,
        subject: '[Restricted Welfare Case]',
        description: 'Confidential case restricted to Student Affairs / Counsellor and requester.',
        updates: [],
      };
    }
    return s;
  });

  const visibleSupport =
    welfarePriv || hostelPriv
      ? supportRequests
      : supportRequests.filter((s) => regNo && s.studentRegNo.toUpperCase() === regNo);

  const announcements = staffPrivileged
    ? state.announcements
    : state.announcements.filter((a) => a.audience !== 'STAFF_ONLY');

  res.json({
    success: true,
    data: {
      hostels,
      rooms,
      beds,
      applications,
      allocations,
      maintenance: state.maintenance,
      visitors,
      charges,
      supportRequests: visibleSupport,
      announcements,
      auditLog: hostelPriv ? state.auditLog : [],
    },
  });
});

router.post('/hostels', (req: Request, res: Response) => {
  if (!isHostelOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel Officer permission required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const code = String(req.body?.code ?? '').trim().toUpperCase();
  const name = String(req.body?.name ?? '').trim();
  if (!code || !name) {
    res.status(400).json({ success: false, error: 'Hostel code and name are required.' });
    return;
  }
  const hostel: Hostel = {
    id: `hst-${crypto.randomUUID().slice(0, 6)}`,
    code,
    name,
    branch: String(req.body?.branch ?? 'Nairobi Main Campus'),
    occupancyPolicy: req.body?.occupancyPolicy ?? 'MIXED',
    shortDescription: String(req.body?.shortDescription ?? 'Student accommodation block.'),
    wardenName: String(req.body?.wardenName ?? 'Assigned Hostel Warden'),
    active: true,
  };
  state.hostels.unshift(hostel);
  saveDb(db);
  res.status(201).json({ success: true, data: hostel });
});

router.post('/rooms-beds', (req: Request, res: Response) => {
  if (!isHostelOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel Officer permission required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const hostelId = String(req.body?.hostelId ?? '');
  const roomCode = String(req.body?.roomCode ?? '').trim().toUpperCase();
  const capacity = Math.max(1, Math.min(8, Number(req.body?.capacity ?? 2)));
  if (!hostelId || !roomCode) {
    res.status(400).json({ success: false, error: 'hostelId and roomCode are required.' });
    return;
  }

  const room: HostelRoom = {
    id: `rm-${crypto.randomUUID().slice(0, 6)}`,
    hostelId,
    roomCode,
    floor: String(req.body?.floor ?? '1st Floor'),
    capacity,
  };
  state.rooms.push(room);

  const newBeds: HostelBed[] = Array.from({ length: capacity }, (_, i) => ({
    id: `bed-${crypto.randomUUID().slice(0, 6)}`,
    hostelId,
    roomId: room.id,
    bedCode: `${roomCode}-B${i + 1}`,
    status: 'AVAILABLE',
  }));
  state.beds.push(...newBeds);
  saveDb(db);
  res.status(201).json({ success: true, data: { room, beds: newBeds } });
});

router.patch('/beds/:id/status', (req: Request, res: Response) => {
  if (!isHostelOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel Officer permission required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const bed = state.beds.find((b) => b.id === String(req.params.id));
  if (!bed) {
    res.status(404).json({ success: false, error: 'Bed not found.' });
    return;
  }
  bed.status = req.body?.status ?? bed.status;
  saveDb(db);
  res.json({ success: true, data: bed });
});

router.post('/applications', (req: Request, res: Response) => {
  const db = getDb();
  const state = getHostelsState();
  const actor = resolveActorIdentity(req)!;
  const hostelId = String(req.body?.hostelId ?? '');
  const hostel = state.hostels.find((h) => h.id === hostelId);
  if (!hostel) {
    res.status(404).json({ success: false, error: 'Selected hostel does not exist.' });
    return;
  }
  if (hostel.occupancyPolicy === 'STAFF_ONLY' && !req.staffUser) {
    res.status(403).json({
      success: false,
      error: 'STAFF_ONLY residences cannot be requested by students.',
    });
    return;
  }

  const studentRegNo = (
    req.body?.studentRegNo && isHostelOfficer(req)
      ? String(req.body.studentRegNo)
      : actor.regNo ?? 'UNKNOWN'
  ).toUpperCase();

  const application: HostelApplication = {
    id: `happ-${crypto.randomUUID().slice(0, 6)}`,
    reference: `HST-2026-${String(state.applications.length + 10).padStart(3, '0')}`,
    studentRegNo,
    studentName: String(req.body?.studentName ?? actor.name),
    branch: String(req.body?.branch ?? hostel.branch),
    hostelId: hostel.id,
    startDate: String(req.body?.startDate ?? '2026-09-01'),
    endDate: String(req.body?.endDate ?? '2026-12-15'),
    reason: String(req.body?.reason ?? '').trim(),
    status: 'SUBMITTED',
    createdAt: new Date().toISOString(),
  };
  state.applications.unshift(application);
  saveDb(db);
  res.status(201).json({ success: true, data: application });
});

router.post('/applications/:id/review', (req: Request, res: Response) => {
  if (!isHostelOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel Officer permission required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const app = state.applications.find((a) => a.id === String(req.params.id));
  if (!app) {
    res.status(404).json({ success: false, error: 'Hostel application not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  const status = String(req.body?.status ?? 'APPROVED').toUpperCase() as HostelApplication['status'];
  app.status = ['APPROVED', 'WAITLISTED', 'REJECTED', 'ALLOCATED'].includes(status)
    ? status
    : 'APPROVED';
  app.reviewedBy = actor.name;
  app.reviewNote = req.body?.note ? String(req.body.note) : undefined;
  saveDb(db);
  res.json({ success: true, data: app });
});

router.post('/allocations', (req: Request, res: Response) => {
  if (!isHostelOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel Officer permission required to allocate beds.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const applicationId = String(req.body?.applicationId ?? '');
  const bedId = String(req.body?.bedId ?? '');
  const app = state.applications.find((a) => a.id === applicationId);
  const bed = state.beds.find((b) => b.id === bedId);

  if (!app || !bed) {
    res.status(404).json({ success: false, error: 'Application or bed not found.' });
    return;
  }
  const startDate = String(req.body?.startDate ?? app.startDate);
  const endDate = String(req.body?.endDate ?? app.endDate);

  const bedConflict = state.allocations.find(
    (al) =>
      al.bedId === bed.id &&
      ['RESERVED', 'CHECKED_IN'].includes(al.status) &&
      startDate <= al.endDate &&
      endDate >= al.startDate
  );
  if (bedConflict || bed.status === 'OCCUPIED' || bed.status === 'OUT_OF_SERVICE') {
    res.status(409).json({
      success: false,
      error: `Bed ${bed.bedCode} is already allocated or unavailable for ${startDate} to ${endDate}.`,
    });
    return;
  }

  const studentConflict = state.allocations.find(
    (al) =>
      al.studentRegNo.toUpperCase() === app.studentRegNo.toUpperCase() &&
      ['RESERVED', 'CHECKED_IN'].includes(al.status) &&
      startDate <= al.endDate &&
      endDate >= al.startDate
  );
  if (studentConflict) {
    res.status(409).json({
      success: false,
      error: `Student ${app.studentRegNo} already holds an active bed allocation during this period.`,
    });
    return;
  }

  const allocation: HostelAllocation = {
    id: `alloc-${crypto.randomUUID().slice(0, 6)}`,
    applicationId: app.id,
    studentRegNo: app.studentRegNo,
    studentName: app.studentName,
    hostelId: bed.hostelId,
    roomId: bed.roomId,
    bedId: bed.id,
    startDate,
    endDate,
    status: 'RESERVED',
  };
  bed.status = 'RESERVED';
  app.status = 'ALLOCATED';
  state.allocations.unshift(allocation);

  const actor = resolveActorIdentity(req)!;
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'HOSTEL_BED_ALLOCATED',
    description: `Allocated bed ${bed.bedCode} to ${app.studentRegNo}.`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: allocation });
});

router.post('/allocations/:id/check-in', (req: Request, res: Response) => {
  if (!isHostelOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel Officer permission required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const alloc = state.allocations.find((a) => a.id === String(req.params.id));
  if (!alloc) {
    res.status(404).json({ success: false, error: 'Allocation not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  alloc.status = 'CHECKED_IN';
  alloc.checkedInBy = actor.name;
  alloc.checkedInAt = new Date().toISOString();
  const bed = state.beds.find((b) => b.id === alloc.bedId);
  if (bed) bed.status = 'OCCUPIED';
  saveDb(db);
  res.json({ success: true, data: alloc });
});

router.post('/allocations/:id/check-out', (req: Request, res: Response) => {
  if (!isHostelOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel Officer permission required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const alloc = state.allocations.find((a) => a.id === String(req.params.id));
  if (!alloc) {
    res.status(404).json({ success: false, error: 'Allocation not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  alloc.status = 'CHECKED_OUT';
  alloc.checkedOutBy = actor.name;
  alloc.checkedOutAt = new Date().toISOString();
  const bed = state.beds.find((b) => b.id === alloc.bedId);
  if (bed) bed.status = 'AVAILABLE';
  saveDb(db);
  res.json({ success: true, data: alloc });
});

router.post('/maintenance', (req: Request, res: Response) => {
  const db = getDb();
  const state = getHostelsState();
  const actor = resolveActorIdentity(req)!;
  const item: HostelMaintenanceRequest = {
    id: `mnt-${crypto.randomUUID().slice(0, 6)}`,
    reference: `MNT-2026-${String(state.maintenance.length + 10).padStart(3, '0')}`,
    hostelId: String(req.body?.hostelId ?? state.hostels[0]?.id ?? 'hst-1'),
    roomId: String(req.body?.roomId ?? ''),
    bedId: req.body?.bedId ? String(req.body.bedId) : undefined,
    reportedByRegNo: actor.regNo ?? actor.id,
    reportedByName: actor.name,
    issueTitle: String(req.body?.issueTitle ?? '').trim(),
    priority: req.body?.priority ?? 'MEDIUM',
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  };
  if (!item.issueTitle) {
    res.status(400).json({ success: false, error: 'Maintenance issueTitle is required.' });
    return;
  }
  state.maintenance.unshift(item);
  saveDb(db);
  res.status(201).json({ success: true, data: item });
});

router.post('/visitors', (req: Request, res: Response) => {
  const db = getDb();
  const state = getHostelsState();
  const actor = resolveActorIdentity(req)!;
  const visitor: HostelVisitor = {
    id: `vis-${crypto.randomUUID().slice(0, 6)}`,
    hostelId: String(req.body?.hostelId ?? state.hostels[0]?.id ?? 'hst-1'),
    allocationId: String(req.body?.allocationId ?? ''),
    residentRegNo: (req.body?.residentRegNo && isHostelOfficer(req)
      ? String(req.body.residentRegNo)
      : actor.regNo ?? 'UNKNOWN'
    ).toUpperCase(),
    residentName: String(req.body?.residentName ?? actor.name),
    visitorName: String(req.body?.visitorName ?? '').trim(),
    visitorIdNo: String(req.body?.visitorIdNo ?? '').trim(),
    expectedDate: String(req.body?.expectedDate ?? new Date().toISOString().slice(0, 10)),
    purpose: String(req.body?.purpose ?? '').trim(),
    status: 'EXPECTED',
  };
  if (!visitor.visitorName || !visitor.visitorIdNo) {
    res.status(400).json({ success: false, error: 'Visitor name and ID number are required.' });
    return;
  }
  state.visitors.unshift(visitor);
  saveDb(db);
  res.status(201).json({ success: true, data: visitor });
});

router.post('/visitors/:id/transition', (req: Request, res: Response) => {
  if (!isHostelOfficer(req) && req.staffUser?.role !== 'SECURITY_OFFICER' && req.staffUser?.role !== 'RECEPTIONIST') {
    res.status(403).json({ success: false, error: 'Security, Reception, or Hostel Officer role required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const visitor = state.visitors.find((v) => v.id === String(req.params.id));
  if (!visitor) {
    res.status(404).json({ success: false, error: 'Visitor record not found.' });
    return;
  }
  const nextStatus = String(req.body?.status ?? 'CHECKED_IN').toUpperCase() as HostelVisitor['status'];
  visitor.status = nextStatus;
  if (nextStatus === 'CHECKED_IN') visitor.checkedInAt = new Date().toISOString();
  if (nextStatus === 'CHECKED_OUT') visitor.checkedOutAt = new Date().toISOString();
  saveDb(db);
  res.json({ success: true, data: visitor });
});

router.post('/charges', (req: Request, res: Response) => {
  if (!isHostelOfficer(req) && !isFinanceOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel Officer or Finance permission required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const actor = resolveActorIdentity(req)!;
  const amount = Math.round(Number(req.body?.amount ?? 0));
  const studentRegNo = String(req.body?.studentRegNo ?? '').trim().toUpperCase();
  const description = String(req.body?.description ?? '').trim();
  if (!studentRegNo || !description || amount <= 0) {
    res.status(400).json({ success: false, error: 'studentRegNo, description, and positive amount are required.' });
    return;
  }

  const charge: HostelCharge = {
    id: `chg-${crypto.randomUUID().slice(0, 6)}`,
    chargeRef: `HCHG-2026-${String(state.charges.length + 10).padStart(3, '0')}`,
    allocationId: String(req.body?.allocationId ?? ''),
    studentRegNo,
    studentName: String(req.body?.studentName ?? 'Hostel Resident'),
    description,
    amount,
    currency: 'KES',
    status: 'DRAFT',
    createdByActorId: actor.id,
    createdByName: actor.name,
    createdAt: new Date().toISOString(),
  };
  state.charges.unshift(charge);
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'HOSTEL_CHARGE_DRAFTED',
    description: `Drafted hostel charge ${charge.chargeRef} (KES ${amount}) for ${studentRegNo}.`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: charge });
});

router.post('/charges/:id/approve', (req: Request, res: Response) => {
  if (req.staffUser?.role === 'HOSTEL_OFFICER') {
    res.status(403).json({
      success: false,
      error: 'Role separation: Hostel Officer cannot approve hostel fee charges or invoices.',
    });
    return;
  }
  if (!isFinanceOfficer(req)) {
    res.status(403).json({ success: false, error: 'Finance approval permission required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const charge = state.charges.find((c) => c.id === String(req.params.id));
  if (!charge) {
    res.status(404).json({ success: false, error: 'Hostel charge not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (charge.createdByActorId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: creator cannot approve their own hostel charge.',
    });
    return;
  }
  const decision = String(req.body?.decision ?? 'APPROVE').toUpperCase();
  charge.status = decision === 'REJECT' ? 'REJECTED' : 'APPROVED';
  charge.approvedByActorId = actor.id;
  charge.approvedByName = actor.name;
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `HOSTEL_CHARGE_${charge.status}`,
    description: `Hostel charge ${charge.chargeRef} marked ${charge.status}.`,
  });
  saveDb(db);
  res.json({ success: true, data: charge });
});

router.post('/charges/:id/invoice', (req: Request, res: Response) => {
  if (req.staffUser?.role === 'HOSTEL_OFFICER' || !isFinanceOfficer(req)) {
    res.status(403).json({ success: false, error: 'Finance authorization required to post hostel invoices.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const charge = state.charges.find((c) => c.id === String(req.params.id));
  if (!charge) {
    res.status(404).json({ success: false, error: 'Hostel charge not found.' });
    return;
  }
  if (charge.status !== 'APPROVED') {
    res.status(409).json({ success: false, error: 'Charge must be APPROVED before invoicing.' });
    return;
  }
  charge.status = 'INVOICED';
  charge.draftInvoiceRef = charge.draftInvoiceRef ?? `INV-HST-${Date.now().toString().slice(-5)}`;
  saveDb(db);
  res.json({ success: true, data: charge });
});

router.post('/support-cases', (req: Request, res: Response) => {
  const db = getDb();
  const state = getHostelsState();
  const actor = resolveActorIdentity(req)!;
  const category = req.body?.category ?? 'GENERAL_SUPPORT';
  const subject = String(req.body?.subject ?? '').trim();
  const description = String(req.body?.description ?? '').trim();
  if (!subject || !description) {
    res.status(400).json({ success: false, error: 'Case subject and description are required.' });
    return;
  }

  const restricted =
    Boolean(req.body?.restricted) ||
    ['COUNSELLING', 'HEALTH_REFERRAL', 'FINANCIAL_AID'].includes(category);

  const supportCase: StudentServiceRequest = {
    id: `sup-${crypto.randomUUID().slice(0, 6)}`,
    caseRef: `WEL-2026-${String(state.supportRequests.length + 10).padStart(3, '0')}`,
    studentRegNo: (req.body?.studentRegNo && isWelfareOfficer(req)
      ? String(req.body.studentRegNo)
      : actor.regNo ?? actor.id
    ).toUpperCase(),
    studentName: String(req.body?.studentName ?? actor.name),
    branch: String(req.body?.branch ?? actor.campus ?? 'Nairobi Main Campus'),
    category,
    restricted,
    subject,
    description,
    status: 'OPEN',
    updates: [],
    createdAt: new Date().toISOString(),
  };
  state.supportRequests.unshift(supportCase);
  saveDb(db);
  res.status(201).json({ success: true, data: supportCase });
});

router.post('/support-cases/:id/assign', (req: Request, res: Response) => {
  if (!isWelfareOfficer(req)) {
    res.status(403).json({ success: false, error: 'Student Affairs or Principal role required to assign welfare cases.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const item = state.supportRequests.find((s) => s.id === String(req.params.id));
  if (!item) {
    res.status(404).json({ success: false, error: 'Welfare case not found.' });
    return;
  }
  item.assignedToActorId = String(req.body?.assignedToActorId ?? resolveActorIdentity(req)!.id);
  item.assignedToName = String(req.body?.assignedToName ?? resolveActorIdentity(req)!.name);
  item.status = 'ASSIGNED';
  saveDb(db);
  res.json({ success: true, data: item });
});

router.post('/support-cases/:id/updates', (req: Request, res: Response) => {
  const db = getDb();
  const state = getHostelsState();
  const actor = resolveActorIdentity(req)!;
  const item = state.supportRequests.find((s) => s.id === String(req.params.id));
  if (!item) {
    res.status(404).json({ success: false, error: 'Welfare case not found.' });
    return;
  }
  const isRequester = actor.regNo && item.studentRegNo.toUpperCase() === actor.regNo.toUpperCase();
  const isAssigned = item.assignedToActorId === actor.id;
  if (item.restricted && !isWelfareOfficer(req) && !isRequester && !isAssigned) {
    res.status(403).json({ success: false, error: 'Restricted welfare case access denied.' });
    return;
  }
  const note = String(req.body?.note ?? '').trim();
  if (!note) {
    res.status(400).json({ success: false, error: 'Update note is required.' });
    return;
  }
  item.updates.push({
    id: `upd-${crypto.randomUUID().slice(0, 6)}`,
    author: actor.name,
    note,
    createdAt: new Date().toISOString(),
  });
  if (req.body?.status && isWelfareOfficer(req)) {
    item.status = req.body.status;
  }
  saveDb(db);
  res.json({ success: true, data: item });
});

router.post('/announcements', (req: Request, res: Response) => {
  if (!isHostelOfficer(req) && !isWelfareOfficer(req)) {
    res.status(403).json({ success: false, error: 'Hostel or Student Affairs role required.' });
    return;
  }
  const db = getDb();
  const state = getHostelsState();
  const actor = resolveActorIdentity(req)!;
  const title = String(req.body?.title ?? '').trim();
  const body = String(req.body?.body ?? '').trim();
  if (!title || !body) {
    res.status(400).json({ success: false, error: 'Title and body are required.' });
    return;
  }
  const announcement: HostelAnnouncement = {
    id: `ann-${crypto.randomUUID().slice(0, 6)}`,
    title,
    body,
    branch: String(req.body?.branch ?? 'All Campuses'),
    hostelId: req.body?.hostelId ? String(req.body.hostelId) : undefined,
    audience: req.body?.audience ?? 'ALL_STUDENTS',
    active: true,
    publishedBy: actor.name,
    publishedAt: new Date().toISOString(),
  };
  state.announcements.unshift(announcement);
  saveDb(db);
  res.status(201).json({ success: true, data: announcement });
});

export default router;
