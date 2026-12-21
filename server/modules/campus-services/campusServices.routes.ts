import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import {
  createCampusServicesModuleSeed,
  generateChecksummedCredentialCode,
  getNairobiTodayDate,
  type CampusServicesModuleState,
} from '../operations/operationalDomains.state.ts';
import type {
  AdmissionsEnquiry,
  CampusAppointment,
  DigitalCredential,
} from '../../../src/types/campusServices.ts';

const router = Router();

function getCampusServicesState(): CampusServicesModuleState {
  const db = getDb();
  if (!db.campusServicesState) {
    db.campusServicesState = cleanOperationalSliceIfNoDemo('campusServicesState', createCampusServicesModuleSeed());
    saveDb(db);
  }
  return db.campusServicesState;
}

// ============================================================================
// PUBLIC UNAUTHENTICATED VERIFICATION & ENQUIRY ENDPOINTS
// ============================================================================

router.get('/public/verify/:code', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCampusServicesState();
  const code = String(req.params.code ?? '').trim().toUpperCase();
  const cred = state.credentials.find(
    (c) => c.verificationCode.toUpperCase() === code
  );
  if (!cred) {
    res.status(404).json({
      success: true,
      data: { found: false },
    });
    return;
  }

  cred.verificationCount += 1;
  cred.lastVerifiedAt = new Date().toISOString();
  saveDb(db);

  res.json({
    success: true,
    data: {
      found: true,
      maskedHolderName: `${cred.firstName} ${cred.lastName.charAt(0).toUpperCase()}.`,
      programme: cred.programme,
      awardType: cred.awardType,
      issueDate: cred.issueDate,
      completionDate: cred.completionDate,
      status: cred.status,
      verificationCode: cred.verificationCode,
      verificationCount: cred.verificationCount,
    },
  });
});

router.post('/public/enquiries', (req: Request, res: Response) => {
  if (req.body?.website || req.body?.honeypot) {
    res.status(400).json({ success: false, error: 'Automated enquiry submission rejected.' });
    return;
  }
  if (req.body?.consentGiven !== true) {
    res.status(400).json({
      success: false,
      error: 'Data privacy consent (ODPC Kenya) must be explicitly accepted before submitting.',
    });
    return;
  }

  const fullName = String(req.body?.fullName ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const phone = String(req.body?.phone ?? '').trim();
  const programmeInterest = String(req.body?.programmeInterest ?? '').trim();
  const preferredCampus = String(req.body?.preferredCampus ?? 'Nairobi Main Campus').trim();
  const message = String(req.body?.message ?? '').trim();

  if (!fullName || !email || !phone || !programmeInterest) {
    res.status(400).json({
      success: false,
      error: 'Full name, email, phone, and programme interest are required.',
    });
    return;
  }

  const db = getDb();
  const state = getCampusServicesState();
  const dup = state.enquiries.find(
    (e) => e.email.toLowerCase() === email || e.phone.trim() === phone
  );

  const enquiry: AdmissionsEnquiry = {
    id: `enq-${crypto.randomUUID().slice(0, 6)}`,
    reference: `ENQ-${new Date().getFullYear()}-${String(state.enquiries.length + 101).padStart(4, '0')}`,
    fullName,
    email,
    phone,
    programmeInterest,
    preferredCampus,
    intake: String(req.body?.intake ?? 'September 2026'),
    message: message || 'Prospectus and fee inquiry.',
    consentGiven: true,
    stage: 'NEW',
    duplicateWarning: dup
      ? `Matches existing enquiry ${dup.reference} (${dup.email}).`
      : undefined,
    contactLogs: [
      {
        id: `clog-${Date.now()}`,
        actor: 'Public Admissions Form',
        note: 'Submitted public enquiry with explicit consent.',
        createdAt: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
  };

  state.enquiries.unshift(enquiry);
  state.lastPublicEnquiryMs = Date.now();
  saveDb(db);
  // Public response is limited to the reference: never echo duplicate-match details (they contain other people's data).
  res.status(201).json({ success: true, data: { reference: enquiry.reference } });
});

// ============================================================================
// AUTHENTICATED CAMPUS SERVICES ROUTES
// ============================================================================
router.use(requirePortalAuth);

const CRED_REQUEST_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'REGISTRAR',
  'EXAMINATIONS_OFFICER',
  'ADMISSIONS_OFFICER',
]);
const CRED_APPROVE_ROLES = new Set(['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR']);

router.get('/state', (req: Request, res: Response) => {
  const state = getCampusServicesState();
  const actor = resolveActorIdentity(req)!;
  const isStaff = Boolean(req.staffUser);
  const regNo = (actor.regNo ?? '').toUpperCase();

  res.json({
    success: true,
    data: {
      credentials: isStaff
        ? state.credentials
        : state.credentials.filter((c) => regNo && c.studentRegNo.toUpperCase() === regNo),
      enquiries: isStaff ? state.enquiries : [],
      services: state.services,
      appointments: isStaff
        ? state.appointments
        : state.appointments.filter((a) => regNo && a.studentRegNo.toUpperCase() === regNo),
      policies: isStaff
        ? state.policies
        : state.policies.filter((p) => p.status === 'APPROVED'),
      obligations: isStaff ? state.obligations : [],
      dataQualityFindings: isStaff ? state.dataQualityFindings : [],
    },
  });
});

router.post('/credentials', (req: Request, res: Response) => {
  if (!req.staffUser || !CRED_REQUEST_ROLES.has(req.staffUser.role)) {
    res.status(403).json({ success: false, error: 'Registry or Examinations permission required.' });
    return;
  }
  const db = getDb();
  const state = getCampusServicesState();
  const studentRegNo = String(req.body?.studentRegNo ?? '').trim().toUpperCase();
  const firstName = String(req.body?.firstName ?? '').trim();
  const lastName = String(req.body?.lastName ?? '').trim();
  const programme = String(req.body?.programme ?? '').trim();

  if (!studentRegNo || !firstName || !lastName || !programme) {
    res.status(400).json({ success: false, error: 'studentRegNo, firstName, lastName, and programme are required.' });
    return;
  }

  const actor = resolveActorIdentity(req)!;
  const cred: DigitalCredential = {
    id: `cred-${crypto.randomUUID().slice(0, 6)}`,
    verificationCode: generateChecksummedCredentialCode(2026, state.credentials.length + 100),
    studentRegNo,
    firstName,
    lastName,
    programme,
    awardType: req.body?.awardType ?? 'DIPLOMA_CERTIFICATE',
    issueDate: getNairobiTodayDate(),
    completionDate: String(req.body?.completionDate ?? getNairobiTodayDate()),
    status: 'REQUESTED',
    requestedByUserId: actor.id,
    requestedByName: actor.name,
    verificationCount: 0,
  };
  state.credentials.unshift(cred);
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREDENTIAL_REQUESTED',
    description: `Requested digital credential ${cred.verificationCode} for ${studentRegNo}.`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: cred });
});

router.post('/credentials/:id/approve', (req: Request, res: Response) => {
  if (!req.staffUser || !CRED_APPROVE_ROLES.has(req.staffUser.role)) {
    res.status(403).json({ success: false, error: 'Registrar or Principal approval required.' });
    return;
  }
  const db = getDb();
  const state = getCampusServicesState();
  const cred = state.credentials.find((c) => c.id === String(req.params.id));
  if (!cred) {
    res.status(404).json({ success: false, error: 'Digital credential not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (cred.requestedByUserId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: credential requestor cannot approve/issue the credential.',
    });
    return;
  }
  cred.status = req.body?.issueNow === false ? 'APPROVED' : 'ISSUED';
  cred.approvedByUserId = actor.id;
  cred.approvedByName = actor.name;
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `CREDENTIAL_${cred.status}`,
    description: `Credential ${cred.verificationCode} marked ${cred.status}.`,
  });
  saveDb(db);
  res.json({ success: true, data: cred });
});

router.post('/credentials/:id/revoke-replace', (req: Request, res: Response) => {
  if (!req.staffUser || !CRED_APPROVE_ROLES.has(req.staffUser.role)) {
    res.status(403).json({ success: false, error: 'Registrar or Principal permission required.' });
    return;
  }
  const reason = String(req.body?.reason ?? '').trim();
  if (!reason) {
    res.status(400).json({ success: false, error: 'Revocation reason is required.' });
    return;
  }
  const db = getDb();
  const state = getCampusServicesState();
  const cred = state.credentials.find((c) => c.id === String(req.params.id));
  if (!cred) {
    res.status(404).json({ success: false, error: 'Digital credential not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  const issueReplacement = Boolean(req.body?.issueReplacement);
  cred.revokedReason = reason;

  let replacement: DigitalCredential | undefined;
  if (issueReplacement) {
    const newCode = generateChecksummedCredentialCode(2026, state.credentials.length + 200);
    cred.status = 'REPLACED';
    cred.replacedByCode = newCode;
    replacement = {
      ...cred,
      id: `cred-${crypto.randomUUID().slice(0, 6)}`,
      verificationCode: newCode,
      status: 'ISSUED',
      revokedReason: undefined,
      replacedByCode: undefined,
      verificationCount: 0,
      lastVerifiedAt: undefined,
      issueDate: getNairobiTodayDate(),
    };
    state.credentials.unshift(replacement);
  } else {
    cred.status = 'REVOKED';
  }

  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `CREDENTIAL_${cred.status}`,
    description: `Credential ${cred.verificationCode} ${cred.status.toLowerCase()}: ${reason}`,
  });
  saveDb(db);
  res.json({ success: true, data: { credential: cred, replacement } });
});

router.patch('/enquiries/:id/stage', (req: Request, res: Response) => {
  if (!req.staffUser) {
    res.status(403).json({ success: false, error: 'Staff authorization required to update CRM enquiry.' });
    return;
  }
  const db = getDb();
  const state = getCampusServicesState();
  const enquiry = state.enquiries.find((e) => e.id === String(req.params.id));
  if (!enquiry) {
    res.status(404).json({ success: false, error: 'Enquiry not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  enquiry.stage = req.body?.stage ?? enquiry.stage;
  if (req.body?.followUpDate) enquiry.followUpDate = String(req.body.followUpDate);
  if (req.body?.note) {
    enquiry.contactLogs.unshift({
      id: `clog-${Date.now()}`,
      actor: actor.name,
      note: String(req.body.note),
      createdAt: new Date().toISOString(),
    });
  }
  saveDb(db);
  res.json({ success: true, data: enquiry });
});

router.post('/appointments', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCampusServicesState();
  const actor = resolveActorIdentity(req)!;
  const serviceId = String(req.body?.serviceId ?? '');
  const date = String(req.body?.date ?? getNairobiTodayDate());
  const timeSlot = String(req.body?.timeSlot ?? '').trim();

  const service = state.services.find((s) => s.id === serviceId);
  if (!service) {
    res.status(404).json({ success: false, error: 'Campus service not found.' });
    return;
  }
  if (!timeSlot) {
    res.status(400).json({ success: false, error: 'Appointment timeSlot is required.' });
    return;
  }

  const studentRegNo = (
    req.body?.studentRegNo && req.staffUser ? String(req.body.studentRegNo) : actor.regNo ?? actor.id
  ).toUpperCase();

  const dailyCount = state.appointments.filter(
    (a) =>
      a.studentRegNo.toUpperCase() === studentRegNo &&
      a.date === date &&
      a.status !== 'CANCELLED'
  ).length;
  if (dailyCount >= service.dailyLimitPerStudent) {
    res.status(409).json({
      success: false,
      error: `Daily appointment limit (${service.dailyLimitPerStudent}) reached for ${date}.`,
    });
    return;
  }

  const slotTaken = state.appointments.some(
    (a) =>
      a.serviceId === service.id &&
      a.date === date &&
      a.timeSlot === timeSlot &&
      ['BOOKED', 'CHECKED_IN'].includes(a.status)
  );
  if (slotTaken) {
    res.status(409).json({
      success: false,
      error: `Time slot ${timeSlot} on ${date} is already booked.`,
    });
    return;
  }

  const appt: CampusAppointment = {
    id: `apt-${crypto.randomUUID().slice(0, 6)}`,
    bookingRef: `APT-2026-${String(state.appointments.length + 100)}`,
    serviceId: service.id,
    serviceName: service.name,
    studentRegNo,
    studentName: String(req.body?.studentName ?? actor.name),
    date,
    timeSlot,
    status: 'BOOKED',
  };
  state.appointments.unshift(appt);
  saveDb(db);
  res.status(201).json({ success: true, data: appt });
});

router.patch('/appointments/:id', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCampusServicesState();
  const appt = state.appointments.find((a) => a.id === String(req.params.id));
  if (!appt) {
    res.status(404).json({ success: false, error: 'Appointment not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (!req.staffUser && actor.regNo?.toUpperCase() !== appt.studentRegNo.toUpperCase()) {
    res.status(403).json({ success: false, error: 'Not authorized to update this appointment.' });
    return;
  }
  appt.status = req.body?.status ?? appt.status;
  if (req.body?.outcomeNote) appt.outcomeNote = String(req.body.outcomeNote);
  saveDb(db);
  res.json({ success: true, data: appt });
});

router.post('/policies/:id/approve', (req: Request, res: Response) => {
  if (!req.staffUser || !CRED_APPROVE_ROLES.has(req.staffUser.role)) {
    res.status(403).json({ success: false, error: 'Principal or Registrar authorization required to approve policies.' });
    return;
  }
  const db = getDb();
  const state = getCampusServicesState();
  const policy = state.policies.find((p) => p.id === String(req.params.id));
  if (!policy) {
    res.status(404).json({ success: false, error: 'Policy not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (policy.creatorUserId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: policy creator cannot approve their own policy.',
    });
    return;
  }
  policy.status = 'APPROVED';
  policy.approvedByName = actor.name;
  saveDb(db);
  res.json({ success: true, data: policy });
});

router.post('/policies/:id/acknowledge', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCampusServicesState();
  const policy = state.policies.find((p) => p.id === String(req.params.id));
  if (!policy) {
    res.status(404).json({ success: false, error: 'Policy not found.' });
    return;
  }
  if (policy.status !== 'APPROVED') {
    res.status(409).json({ success: false, error: 'Only APPROVED policies can be acknowledged.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (!policy.acknowledgements.some((a) => a.userId === actor.id)) {
    policy.acknowledgements.push({
      userId: actor.id,
      userName: actor.name,
      acknowledgedAt: new Date().toISOString(),
    });
    saveDb(db);
  }
  res.json({ success: true, data: policy });
});

export default router;
