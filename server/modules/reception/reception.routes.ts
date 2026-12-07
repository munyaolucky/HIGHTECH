import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { buildCsvDocument } from '../../lib/csv.ts';
import { requireAuth } from '../../middleware/auth.ts';
import { createDefaultReceptionState } from './reception.state.ts';
import type {
  ReceptionAppointmentRecord,
  ReceptionAppointmentStatus,
  ReceptionBlacklistRecord,
  ReceptionBlacklistSeverity,
  ReceptionDepartment,
  ReceptionEnquirerType,
  ReceptionEnquiryCategory,
  ReceptionEnquiryChannel,
  ReceptionEnquiryRecord,
  ReceptionEnquiryStatus,
  ReceptionOfficeState,
  ReceptionVisitorRecord,
} from './reception.types.ts';

const router = Router();
router.use(requireAuth);

const RECEPTION_ACCESS_ROLES = new Set([
  'RECEPTIONIST',
  'SECURITY_OFFICER',
  'ADMISSIONS_OFFICER',
  'REGISTRAR',
  'FINANCE_OFFICER',
  'HR',
  'STUDENT_AFFAIRS',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ADMIN',
]);

const RECEPTION_DESK_WRITE_ROLES = new Set([
  'RECEPTIONIST',
  'SECURITY_OFFICER',
  'ADMISSIONS_OFFICER',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ADMIN',
]);

const RECEPTION_BLACKLIST_MANAGE_ROLES = new Set([
  'SECURITY_OFFICER',
  'RECEPTIONIST',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ADMIN',
]);

const VALID_DEPARTMENTS = new Set<ReceptionDepartment>([
  'ADMISSIONS',
  'REGISTRAR',
  'FINANCE',
  'HR',
  'STUDENT_AFFAIRS',
  'PRINCIPALS_OFFICE',
  'GENERAL',
]);

const VALID_ENQUIRER_TYPES = new Set<ReceptionEnquirerType>([
  'PROSPECTIVE_STUDENT',
  'CURRENT_STUDENT',
  'PARENT',
  'ALUMNI',
  'STAFF',
  'SUPPLIER',
  'GOVERNMENT',
  'GENERAL_PUBLIC',
]);

const VALID_CHANNELS = new Set<ReceptionEnquiryChannel>(['WALK_IN', 'PHONE', 'EMAIL', 'WEBSITE']);

const VALID_CATEGORIES = new Set<ReceptionEnquiryCategory>([
  'ADMISSIONS',
  'COURSES',
  'FEES_FINANCE',
  'EXAMS',
  'REGISTRAR',
  'HR',
  'HOSTELS',
  'GENERAL',
]);

const VALID_ENQUIRY_STATUSES = new Set<ReceptionEnquiryStatus>([
  'PENDING',
  'IN_PROGRESS',
  'FORWARDED',
  'RESOLVED',
]);

function getReceptionState(): ReceptionOfficeState {
  const db = getDb();
  if (!db.receptionState) {
    db.receptionState = createDefaultReceptionState();
    saveDb(db);
  }
  return db.receptionState;
}

function appendReceptionAudit(
  state: ReceptionOfficeState,
  actor: { name: string; role: string },
  action: string,
  detail: string
): void {
  state.auditLogs.unshift({
    id: `rec-aud-${crypto.randomUUID().slice(0, 8)}`,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (state.auditLogs.length > 200) {
    state.auditLogs = state.auditLogs.slice(0, 200);
  }
}

function normalizePhoneTail(phone?: string): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  return digits.length >= 7 ? digits.slice(-9) : '';
}

function findActiveBlacklistMatch(
  state: ReceptionOfficeState,
  input: { fullName?: string; phone?: string; idNumber?: string }
): ReceptionBlacklistRecord | undefined {
  const normalizedName = String(input.fullName ?? '').trim().toLowerCase();
  const normalizedId = String(input.idNumber ?? '').trim().toLowerCase();
  const phoneTail = normalizePhoneTail(input.phone);

  return state.blacklist.find((entry) => {
    if (!entry.active) return false;
    const entryId = String(entry.idNumber ?? '').trim().toLowerCase();
    const entryName = entry.fullName.trim().toLowerCase();
    const entryPhoneTail = normalizePhoneTail(entry.phone);

    if (normalizedId.length >= 4 && entryId && entryId === normalizedId) return true;
    if (phoneTail && entryPhoneTail && entryPhoneTail === phoneTail) return true;
    if (normalizedName && entryName === normalizedName) return true;
    return false;
  });
}

function isSameUtcDate(iso: string, dateKey: string): boolean {
  return String(iso ?? '').slice(0, 10) === dateKey;
}

function computeOverview(state: ReceptionOfficeState) {
  const todayKey = new Date().toISOString().slice(0, 10);
  const todaysVisitorsCount = state.visitors.filter((v) => isSameUtcDate(v.checkedInAt, todayKey)).length;
  const currentlyInBuildingCount = state.visitors.filter((v) => v.status === 'CHECKED_IN').length;
  const expectedAppointmentsCount = state.appointments.filter((a) => a.status === 'EXPECTED').length;
  const pendingEnquiriesCount = state.enquiries.filter(
    (e) => e.status === 'PENDING' || e.status === 'IN_PROGRESS' || e.status === 'FORWARDED'
  ).length;
  const urgentEnquiriesCount = state.enquiries.filter(
    (e) => e.priority === 'URGENT' && e.status !== 'RESOLVED'
  ).length;
  const activeBlacklist = state.blacklist.filter((b) => b.active);

  return {
    kpis: {
      todaysVisitorsCount,
      currentlyInBuildingCount,
      expectedAppointmentsCount,
      pendingAppointmentsCount: expectedAppointmentsCount,
      pendingEnquiriesCount,
      urgentEnquiriesCount,
      activeBlacklistCount: activeBlacklist.length,
    },
    visitors: [...state.visitors].sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt)),
    enquiries: [...state.enquiries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    appointments: [...state.appointments].sort((a, b) =>
      a.scheduledForIso.localeCompare(b.scheduledForIso)
    ),
    blacklist: activeBlacklist,
    auditLogs: state.auditLogs.slice(0, 50),
  };
}

function requireReceptionAccess(req: Request, res: Response): boolean {
  const role = req.staffUser?.role ?? '';
  if (!RECEPTION_ACCESS_ROLES.has(role)) {
    res.status(403).json({
      success: false,
      error: `Role ${role || 'UNKNOWN'} is not authorized to access Front Office Reception records.`,
    });
    return false;
  }
  return true;
}

function requireDeskWriteAccess(req: Request, res: Response): boolean {
  const role = req.staffUser?.role ?? '';
  if (!RECEPTION_DESK_WRITE_ROLES.has(role)) {
    res.status(403).json({
      success: false,
      error: `Role ${role || 'UNKNOWN'} is not authorized to perform Reception check-in or appointment mutations.`,
    });
    return false;
  }
  return true;
}

function requireBlacklistAccess(req: Request, res: Response): boolean {
  const role = req.staffUser?.role ?? '';
  if (!RECEPTION_BLACKLIST_MANAGE_ROLES.has(role)) {
    res.status(403).json({
      success: false,
      error: `Role ${role || 'UNKNOWN'} is not authorized to manage campus restricted visitor alerts.`,
    });
    return false;
  }
  return true;
}

function createVisitorBadgeRecord(params: {
  state: ReceptionOfficeState;
  visitorName: string;
  phone: string;
  idNumber: string;
  organization: string;
  purpose: string;
  hostName: string;
  hostDepartment: ReceptionDepartment;
  campus: string;
  appointmentId?: string;
  blacklistAlertTriggered?: boolean;
  overrideReason?: string;
  registeredByName: string;
}): ReceptionVisitorRecord {
  const seq = 101 + params.state.visitors.length;
  const year = new Date().getFullYear();
  const badgeNumber = `HCA-VIS-${year}-${String(seq).padStart(4, '0')}`;
  const qrToken = `REC-QR-${crypto.randomUUID().slice(0, 10).toUpperCase()}`;
  const nowIso = new Date().toISOString();

  const record: ReceptionVisitorRecord = {
    id: `rec-vis-${crypto.randomUUID().slice(0, 8)}`,
    badgeNumber,
    qrToken,
    visitorName: params.visitorName,
    phone: params.phone,
    idNumber: params.idNumber,
    organization: params.organization,
    purpose: params.purpose,
    hostName: params.hostName,
    hostDepartment: params.hostDepartment,
    appointmentId: params.appointmentId,
    campus: params.campus,
    status: 'CHECKED_IN',
    checkedInAt: nowIso,
    hostNotifiedAt: nowIso,
    blacklistAlertTriggered: params.blacklistAlertTriggered,
    overrideReason: params.overrideReason,
    registeredByName: params.registeredByName,
  };

  params.state.visitors.unshift(record);
  return record;
}

router.get('/overview', (req: Request, res: Response) => {
  if (!requireReceptionAccess(req, res)) return;
  const state = getReceptionState();
  res.json({ success: true, data: computeOverview(state) });
});

router.post('/visitors', (req: Request, res: Response) => {
  if (!requireDeskWriteAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();

  const visitorName = String(req.body?.visitorName ?? '').trim();
  const phone = String(req.body?.phone ?? '').trim();
  const idNumber = String(req.body?.idNumber ?? '').trim();
  const organization = String(req.body?.organization ?? 'Individual Visitor').trim() || 'Individual Visitor';
  const purpose = String(req.body?.purpose ?? '').trim();
  const hostName = String(req.body?.hostName ?? '').trim();
  const rawDept = String(req.body?.hostDepartment ?? 'GENERAL').trim().toUpperCase() as ReceptionDepartment;
  const hostDepartment: ReceptionDepartment = VALID_DEPARTMENTS.has(rawDept) ? rawDept : 'GENERAL';
  const campus = String(req.body?.campus ?? actor.campus ?? 'Nairobi Main Campus').trim();
  const overrideConfirmed = req.body?.overrideConfirmed === true;
  const overrideReason = String(req.body?.overrideReason ?? '').trim();

  if (!visitorName || !phone || !purpose || !hostName) {
    res.status(400).json({
      success: false,
      error: 'Visitor name, phone number, purpose of visit, and host person are required.',
    });
    return;
  }

  const blacklistMatch = findActiveBlacklistMatch(state, { fullName: visitorName, phone, idNumber });
  if (blacklistMatch && !overrideConfirmed) {
    appendReceptionAudit(
      state,
      actor,
      'BLACKLIST_CHECK_BLOCKED',
      `Blocked automatic check-in for ${visitorName} (matched ${blacklistMatch.severity} alert: ${blacklistMatch.fullName}).`
    );
    saveDb(db);
    res.status(409).json({
      success: false,
      code: 'BLACKLIST_ALERT',
      error: `Security alert: ${blacklistMatch.fullName} is flagged as ${blacklistMatch.severity}. Confirm security override with reason to proceed.`,
      blacklistMatch,
    });
    return;
  }

  if (blacklistMatch && overrideConfirmed && !overrideReason) {
    res.status(400).json({
      success: false,
      error: 'An explicit security override reason is required to check in a flagged visitor.',
    });
    return;
  }

  const visitor = createVisitorBadgeRecord({
    state,
    visitorName,
    phone,
    idNumber: idNumber || 'NOT PROVIDED',
    organization,
    purpose,
    hostName,
    hostDepartment,
    campus,
    blacklistAlertTriggered: Boolean(blacklistMatch),
    overrideReason: blacklistMatch ? overrideReason : undefined,
    registeredByName: actor.name,
  });

  appendReceptionAudit(
    state,
    actor,
    blacklistMatch ? 'VISITOR_CHECKED_IN_WITH_OVERRIDE' : 'VISITOR_CHECKED_IN',
    `Checked in ${visitor.visitorName} (${visitor.badgeNumber}) to visit ${visitor.hostName} (${visitor.hostDepartment})${
      blacklistMatch ? ` [Override: ${overrideReason}]` : ''
    }.`
  );
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: blacklistMatch ? 'RECEPTION_BLACKLIST_OVERRIDE' : 'RECEPTION_VISITOR_CHECKIN',
    description: `Registered visitor ${visitor.visitorName} (${visitor.badgeNumber}) for ${visitor.hostDepartment}.`,
  });
  saveDb(db);

  res.status(201).json({ success: true, data: visitor });
});

router.patch('/visitors/:id/checkout', (req: Request, res: Response) => {
  if (!requireDeskWriteAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();
  const visitor = state.visitors.find((v) => v.id === String(req.params.id));

  if (!visitor) {
    res.status(404).json({ success: false, error: 'Visitor record not found.' });
    return;
  }
  if (visitor.status === 'CHECKED_OUT') {
    res.json({ success: true, data: visitor });
    return;
  }

  visitor.status = 'CHECKED_OUT';
  visitor.checkedOutAt = new Date().toISOString();

  appendReceptionAudit(
    state,
    actor,
    'VISITOR_CHECKED_OUT',
    `Checked out ${visitor.visitorName} (${visitor.badgeNumber}).`
  );
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'RECEPTION_VISITOR_CHECKOUT',
    description: `Checked out visitor ${visitor.visitorName} (${visitor.badgeNumber}).`,
  });
  saveDb(db);

  res.json({ success: true, data: visitor });
});

router.post('/visitors/:id/notify-host', (req: Request, res: Response) => {
  if (!requireDeskWriteAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();
  const visitor = state.visitors.find((v) => v.id === String(req.params.id));

  if (!visitor) {
    res.status(404).json({ success: false, error: 'Visitor record not found.' });
    return;
  }

  visitor.hostNotifiedAt = new Date().toISOString();
  appendReceptionAudit(
    state,
    actor,
    'HOST_NOTIFIED',
    `Dispatched arrival notification to ${visitor.hostName} (${visitor.hostDepartment}) for ${visitor.visitorName}.`
  );
  saveDb(db);

  res.json({ success: true, data: visitor });
});

router.post('/enquiries', (req: Request, res: Response) => {
  if (!requireReceptionAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();

  const enquirerName = String(req.body?.enquirerName ?? '').trim();
  const phone = String(req.body?.phone ?? '').trim();
  const email = String(req.body?.email ?? '').trim() || undefined;
  const subject = String(req.body?.subject ?? '').trim();
  const details = String(req.body?.details ?? '').trim();

  const rawType = String(req.body?.enquirerType ?? 'GENERAL_PUBLIC').trim().toUpperCase() as ReceptionEnquirerType;
  const enquirerType: ReceptionEnquirerType = VALID_ENQUIRER_TYPES.has(rawType) ? rawType : 'GENERAL_PUBLIC';

  const rawChannel = String(req.body?.channel ?? 'WALK_IN').trim().toUpperCase() as ReceptionEnquiryChannel;
  const channel: ReceptionEnquiryChannel = VALID_CHANNELS.has(rawChannel) ? rawChannel : 'WALK_IN';

  const rawCategory = String(req.body?.category ?? 'GENERAL').trim().toUpperCase() as ReceptionEnquiryCategory;
  const category: ReceptionEnquiryCategory = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'GENERAL';

  const rawDept = String(req.body?.routedDepartment ?? 'GENERAL').trim().toUpperCase() as ReceptionDepartment;
  const routedDepartment: ReceptionDepartment = VALID_DEPARTMENTS.has(rawDept) ? rawDept : 'GENERAL';

  const priority = String(req.body?.priority ?? 'NORMAL').trim().toUpperCase() === 'URGENT' ? 'URGENT' : 'NORMAL';
  const forwardNow = req.body?.forwardNow === true;

  if (!enquirerName || !phone || !subject || !details) {
    res.status(400).json({
      success: false,
      error: 'Enquirer name, phone number, subject, and enquiry details are required.',
    });
    return;
  }

  const nowIso = new Date().toISOString();
  const seq = 201 + state.enquiries.length;
  const reference = `HCA-ENQ-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
  const status: ReceptionEnquiryStatus =
    forwardNow && routedDepartment !== 'GENERAL' ? 'FORWARDED' : 'PENDING';

  const enquiry: ReceptionEnquiryRecord = {
    id: `rec-enq-${crypto.randomUUID().slice(0, 8)}`,
    reference,
    enquirerName,
    enquirerType,
    phone,
    email,
    channel,
    category,
    routedDepartment,
    subject,
    details,
    priority,
    status,
    handledByName: actor.name,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state.enquiries.unshift(enquiry);
  appendReceptionAudit(
    state,
    actor,
    status === 'FORWARDED' ? 'ENQUIRY_FORWARDED' : 'ENQUIRY_LOGGED',
    `Logged enquiry ${enquiry.reference} from ${enquiry.enquirerName} (${enquiry.category} -> ${enquiry.routedDepartment}).`
  );
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'RECEPTION_ENQUIRY_LOGGED',
    description: `Recorded Front Office enquiry ${enquiry.reference} routed to ${enquiry.routedDepartment}.`,
  });
  saveDb(db);

  res.status(201).json({ success: true, data: enquiry });
});

router.patch('/enquiries/:id', (req: Request, res: Response) => {
  if (!requireReceptionAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();
  const enquiry = state.enquiries.find((e) => e.id === String(req.params.id));

  if (!enquiry) {
    res.status(404).json({ success: false, error: 'Enquiry record not found.' });
    return;
  }

  if (req.body?.status !== undefined) {
    const nextStatus = String(req.body.status).trim().toUpperCase() as ReceptionEnquiryStatus;
    if (!VALID_ENQUIRY_STATUSES.has(nextStatus)) {
      res.status(400).json({ success: false, error: 'Unsupported enquiry status.' });
      return;
    }
    enquiry.status = nextStatus;
  }

  if (req.body?.routedDepartment !== undefined) {
    const nextDept = String(req.body.routedDepartment).trim().toUpperCase() as ReceptionDepartment;
    if (!VALID_DEPARTMENTS.has(nextDept)) {
      res.status(400).json({ success: false, error: 'Unsupported target department.' });
      return;
    }
    enquiry.routedDepartment = nextDept;
    if (req.body?.status === undefined && nextDept !== 'GENERAL') {
      enquiry.status = 'FORWARDED';
    }
  }

  if (req.body?.priority !== undefined) {
    enquiry.priority =
      String(req.body.priority).trim().toUpperCase() === 'URGENT' ? 'URGENT' : 'NORMAL';
  }

  if (req.body?.resolutionNote !== undefined) {
    enquiry.resolutionNote = String(req.body.resolutionNote).trim() || undefined;
  }

  enquiry.handledByName = actor.name;
  enquiry.updatedAt = new Date().toISOString();

  appendReceptionAudit(
    state,
    actor,
    'ENQUIRY_UPDATED',
    `Updated ${enquiry.reference} (${enquiry.status}, routed to ${enquiry.routedDepartment}).`
  );
  saveDb(db);

  res.json({ success: true, data: enquiry });
});

router.post('/appointments', (req: Request, res: Response) => {
  if (!requireDeskWriteAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();

  const visitorName = String(req.body?.visitorName ?? '').trim();
  const phone = String(req.body?.phone ?? '').trim();
  const organization = String(req.body?.organization ?? '').trim() || undefined;
  const purpose = String(req.body?.purpose ?? '').trim();
  const hostName = String(req.body?.hostName ?? '').trim();
  const rawDept = String(req.body?.hostDepartment ?? 'GENERAL').trim().toUpperCase() as ReceptionDepartment;
  const hostDepartment: ReceptionDepartment = VALID_DEPARTMENTS.has(rawDept) ? rawDept : 'GENERAL';
  const scheduledForIso = String(req.body?.scheduledForIso ?? '').trim() || new Date().toISOString();

  if (!visitorName || !phone || !purpose || !hostName) {
    res.status(400).json({
      success: false,
      error: 'Visitor name, phone, purpose, and host person are required to book an appointment.',
    });
    return;
  }

  const seq = 301 + state.appointments.length;
  const reference = `HCA-APT-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
  const verificationCode = `APT-${String(1000 + crypto.randomInt(0, 9000))}`;

  const appointment: ReceptionAppointmentRecord = {
    id: `rec-apt-${crypto.randomUUID().slice(0, 8)}`,
    reference,
    visitorName,
    phone,
    organization,
    purpose,
    hostName,
    hostDepartment,
    scheduledForIso,
    status: 'EXPECTED',
    verificationCode,
    createdAt: new Date().toISOString(),
  };

  state.appointments.unshift(appointment);
  appendReceptionAudit(
    state,
    actor,
    'APPOINTMENT_SCHEDULED',
    `Scheduled expected visitor ${appointment.visitorName} (${appointment.reference}, code ${appointment.verificationCode}) with ${appointment.hostName}.`
  );
  saveDb(db);

  res.status(201).json({ success: true, data: appointment });
});

router.post('/appointments/:id/check-in', (req: Request, res: Response) => {
  if (!requireDeskWriteAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();
  const appointment = state.appointments.find((a) => a.id === String(req.params.id));

  if (!appointment) {
    res.status(404).json({ success: false, error: 'Appointment not found.' });
    return;
  }
  if (appointment.status !== 'EXPECTED') {
    res.status(400).json({
      success: false,
      error: `Appointment ${appointment.reference} is already ${appointment.status}.`,
    });
    return;
  }

  const idNumber = String(req.body?.idNumber ?? '').trim();
  const campus = String(req.body?.campus ?? actor.campus ?? 'Nairobi Main Campus').trim();
  const overrideConfirmed = req.body?.overrideConfirmed === true;
  const overrideReason = String(req.body?.overrideReason ?? '').trim();

  const blacklistMatch = findActiveBlacklistMatch(state, {
    fullName: appointment.visitorName,
    phone: appointment.phone,
    idNumber,
  });

  if (blacklistMatch && !overrideConfirmed) {
    appendReceptionAudit(
      state,
      actor,
      'APPOINTMENT_CHECKIN_BLOCKED',
      `Blocked check-in of appointment ${appointment.reference} (${appointment.visitorName}) due to ${blacklistMatch.severity} alert.`
    );
    saveDb(db);
    res.status(409).json({
      success: false,
      code: 'BLACKLIST_ALERT',
      error: `Security alert: ${blacklistMatch.fullName} is flagged as ${blacklistMatch.severity}. Confirm override reason to proceed.`,
      blacklistMatch,
    });
    return;
  }

  if (blacklistMatch && overrideConfirmed && !overrideReason) {
    res.status(400).json({
      success: false,
      error: 'An explicit security override reason is required to check in a flagged appointment.',
    });
    return;
  }

  const visitor = createVisitorBadgeRecord({
    state,
    visitorName: appointment.visitorName,
    phone: appointment.phone,
    idNumber: idNumber || 'VERIFIED-AT-DESK',
    organization: appointment.organization || 'Scheduled Appointment',
    purpose: appointment.purpose,
    hostName: appointment.hostName,
    hostDepartment: appointment.hostDepartment,
    campus,
    appointmentId: appointment.id,
    blacklistAlertTriggered: Boolean(blacklistMatch),
    overrideReason: blacklistMatch ? overrideReason : undefined,
    registeredByName: actor.name,
  });

  appointment.status = 'CHECKED_IN';
  appointment.visitorRecordId = visitor.id;

  appendReceptionAudit(
    state,
    actor,
    'APPOINTMENT_CHECKED_IN',
    `Verified appointment ${appointment.reference} (${appointment.verificationCode}) and issued badge ${visitor.badgeNumber}.`
  );
  saveDb(db);

  res.status(201).json({ success: true, data: { appointment, visitor } });
});

router.patch('/appointments/:id/status', (req: Request, res: Response) => {
  if (!requireDeskWriteAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();
  const appointment = state.appointments.find((a) => a.id === String(req.params.id));

  if (!appointment) {
    res.status(404).json({ success: false, error: 'Appointment not found.' });
    return;
  }

  const nextStatus = String(req.body?.status ?? '').trim().toUpperCase() as ReceptionAppointmentStatus;
  if (nextStatus !== 'CANCELLED' && nextStatus !== 'NO_SHOW' && nextStatus !== 'EXPECTED') {
    res.status(400).json({ success: false, error: 'Unsupported appointment status transition.' });
    return;
  }

  appointment.status = nextStatus;
  appendReceptionAudit(
    state,
    actor,
    'APPOINTMENT_STATUS_UPDATED',
    `Updated appointment ${appointment.reference} to ${nextStatus}.`
  );
  saveDb(db);

  res.json({ success: true, data: appointment });
});

router.post('/blacklist', (req: Request, res: Response) => {
  if (!requireBlacklistAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();

  const fullName = String(req.body?.fullName ?? '').trim();
  const phone = String(req.body?.phone ?? '').trim() || undefined;
  const idNumber = String(req.body?.idNumber ?? '').trim() || undefined;
  const reason = String(req.body?.reason ?? '').trim();
  const severity: ReceptionBlacklistSeverity =
    String(req.body?.severity ?? 'RESTRICTED').trim().toUpperCase() === 'BLACKLISTED'
      ? 'BLACKLISTED'
      : 'RESTRICTED';

  if (!fullName || !reason) {
    res.status(400).json({
      success: false,
      error: 'Full name and security restriction reason are required.',
    });
    return;
  }

  const record: ReceptionBlacklistRecord = {
    id: `rec-blk-${crypto.randomUUID().slice(0, 8)}`,
    fullName,
    phone,
    idNumber,
    reason,
    severity,
    addedByName: actor.name,
    createdAt: new Date().toISOString(),
    active: true,
  };

  state.blacklist.unshift(record);
  appendReceptionAudit(
    state,
    actor,
    'BLACKLIST_ADDED',
    `Added ${record.fullName} to ${record.severity} visitor watchlist (${record.reason}).`
  );
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'RECEPTION_BLACKLIST_ADDED',
    description: `Flagged ${record.fullName} as ${record.severity} on campus reception watchlist.`,
  });
  saveDb(db);

  res.status(201).json({ success: true, data: record });
});

router.delete('/blacklist/:id', (req: Request, res: Response) => {
  if (!requireBlacklistAccess(req, res)) return;
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const state = getReceptionState();
  const entry = state.blacklist.find((b) => b.id === String(req.params.id) && b.active);

  if (!entry) {
    res.status(404).json({ success: false, error: 'Active watchlist entry not found.' });
    return;
  }

  entry.active = false;
  appendReceptionAudit(
    state,
    actor,
    'BLACKLIST_REMOVED',
    `Deactivated ${entry.severity} watchlist alert for ${entry.fullName}.`
  );
  saveDb(db);

  res.json({ success: true, data: entry });
});

router.get('/reports/daily.csv', (req: Request, res: Response) => {
  if (!requireReceptionAccess(req, res)) return;
  const state = getReceptionState();
  const dateFilter = String(req.query.date ?? '').trim();

  const rowsSource = dateFilter
    ? state.visitors.filter((v) => isSameUtcDate(v.checkedInAt, dateFilter))
    : state.visitors;

  const csv = buildCsvDocument(
    [
      'Badge Number',
      'Visitor Name',
      'Phone',
      'ID / Passport',
      'Organization',
      'Purpose',
      'Host Name',
      'Host Department',
      'Campus',
      'Status',
      'Checked In At',
      'Checked Out At',
      'Security Alert',
      'Registered By',
    ],
    rowsSource.map((v) => [
      v.badgeNumber,
      v.visitorName,
      v.phone,
      v.idNumber,
      v.organization,
      v.purpose,
      v.hostName,
      v.hostDepartment,
      v.campus,
      v.status,
      v.checkedInAt,
      v.checkedOutAt ?? '',
      v.blacklistAlertTriggered ? `OVERRIDE: ${v.overrideReason ?? 'Confirmed'}` : 'CLEAR',
      v.registeredByName,
    ])
  );

  const filename = dateFilter
    ? `hitech-reception-visitors-${dateFilter.replace(/[^0-9-]/g, '')}.csv`
    : 'hitech-reception-visitors-report.csv';

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

export default router;
