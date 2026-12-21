import { toE164Kenya } from '../../lib/sms.ts';
import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';

export type StakeholderRoleType = 'PARENT' | 'ALUMNI' | 'EMPLOYER' | 'CONTRACTOR' | 'PARTNER';

export interface ParentGuardianLinkRecord {
  id: string;
  guardianUserId: string;
  guardianName: string;
  studentRegNo: string;
  studentName: string;
  programme: string;
  campus: string;
  relationship: string;
  consentStatus: 'GRANTED' | 'PENDING_STUDENT_CONSENT' | 'REVOKED';
  consentGrantedAt: string | null;
  revokedAt?: string | null;
  canViewAttendance?: boolean;
  canViewFees?: boolean;
  canViewResults?: boolean;
  canReceiveNotices?: boolean;
  attendanceSummaryPct: number | null;
  feeBalanceKes: number | null;
  academicStanding: string | null;
}

export interface AlumniCredentialRequestRecord {
  id: string;
  reference: string;
  requesterUserId: string;
  requesterName: string;
  registrationNumber: string;
  requestType: 'OFFICIAL_TRANSCRIPT' | 'CERTIFICATE_REPLACEMENT' | 'MENTORSHIP_OFFER';
  destinationEmail: string;
  notes: string;
  status: 'SUBMITTED' | 'PROCESSING' | 'READY';
  createdAt: string;
}

export interface EmployerPlacementRecord {
  id: string;
  employerUserId: string;
  companyName: string;
  roleTitle: string;
  departmentScope: string;
  campusScope: string;
  slotsOpen: number;
  sharedApplicantsCount: number;
  stipendMonthlyKes: number;
  status: 'ACTIVE' | 'CLOSED';
  createdAt: string;
}

export interface ContractorDeliverableRecord {
  id: string;
  contractorUserId: string;
  contractRef: string;
  projectTitle: string;
  campusName: string;
  milestoneTitle: string;
  complianceStatus: 'PENDING_SUBMISSION' | 'SUBMITTED' | 'VERIFIED';
  submittedNote: string;
  dueDate: string;
  updatedAt: string;
}

export interface PartnerProgrammeReportRecord {
  id: string;
  partnerUserId: string;
  organisationName: string;
  programmeTitle: string;
  sharedCohortCount: number;
  accreditationBody: string;
  complianceStatus: 'ON_TRACK' | 'REVIEW_DUE';
  reportNote: string;
  updatedAt: string;
}

export interface CareerApplicationRecord {
  id: string;
  placementId: string;
  companyName: string;
  roleTitle: string;
  studentUserId: string;
  studentName: string;
  studentRegNo: string;
  coverLetter: string;
  status: 'SUBMITTED' | 'SHORTLISTED' | 'ACCEPTED' | 'REJECTED';
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StakeholderModuleState {
  parentLinks: ParentGuardianLinkRecord[];
  alumniRequests: AlumniCredentialRequestRecord[];
  employerPlacements: EmployerPlacementRecord[];
  contractorDeliverables: ContractorDeliverableRecord[];
  partnerReports: PartnerProgrammeReportRecord[];
  careerApplications?: CareerApplicationRecord[];
}

function createInitialStakeholderState(): StakeholderModuleState {
  const now = new Date().toISOString();
  return {
    parentLinks: [
      {
        id: 'plink-001',
        guardianUserId: 'default-parent',
        guardianName: 'Verified Guardian',
        studentRegNo: 'HCA/STU/2026/001',
        studentName: 'Amina Wanjiku Kamau',
        programme: 'Diploma in Software Engineering & Cloud Architecture',
        campus: 'Nairobi Main Campus',
        relationship: 'Parent / Legal Guardian',
        consentStatus: 'GRANTED',
        consentGrantedAt: '2026-01-12T08:30:00.000Z',
        attendanceSummaryPct: 91,
        feeBalanceKes: 18500,
        academicStanding: 'Good Standing · Year 2 Semester 1',
      },
      {
        id: 'plink-002',
        guardianUserId: 'default-parent',
        guardianName: 'Verified Guardian',
        studentRegNo: 'HCA/STU/2026/002',
        studentName: 'Brian Kiprop Mutai',
        programme: 'Diploma in Cyber Security & Ethical Hacking',
        campus: 'Westlands Technology Park Campus',
        relationship: 'Guardian (Pending Student Consent)',
        consentStatus: 'PENDING_STUDENT_CONSENT',
        consentGrantedAt: null,
        attendanceSummaryPct: null,
        feeBalanceKes: null,
        academicStanding: null,
      },
    ],
    alumniRequests: [
      {
        id: 'alum-001',
        reference: 'HCA/ALUM/2026/0104',
        requesterUserId: 'default-alumni',
        requesterName: 'Graduate Alumnus',
        registrationNumber: 'HCA/STU/2023/088',
        requestType: 'OFFICIAL_TRANSCRIPT',
        destinationEmail: 'verifications@safaricom.co.ke',
        notes: 'Certified digital transcript copy for graduate engineering fellowship.',
        status: 'READY',
        createdAt: '2026-02-18T10:15:00.000Z',
      },
    ],
    employerPlacements: [
      {
        id: 'emp-001',
        employerUserId: 'default-employer',
        companyName: 'Savannah Cloud Systems Ltd',
        roleTitle: 'Junior Full-Stack Attachment Trainee',
        departmentScope: 'School of Computing & Informatics',
        campusScope: 'Nairobi Main Campus',
        slotsOpen: 6,
        sharedApplicantsCount: 4,
        stipendMonthlyKes: 25000,
        status: 'ACTIVE',
        createdAt: '2026-02-20T09:00:00.000Z',
      },
    ],
    contractorDeliverables: [
      {
        id: 'ctr-001',
        contractorUserId: 'default-contractor',
        contractRef: 'HCA/PROC/2026/CTR-19',
        projectTitle: 'Westlands CBT Lab 60-Seat Structured Cabling & UPS Upgrade',
        campusName: 'Westlands Technology Park Campus',
        milestoneTitle: 'Phase 2 Fluke Network Certification & Load Test Report',
        complianceStatus: 'SUBMITTED',
        submittedNote: '40 workstation drops certified; remaining 20 drops scheduled Friday.',
        dueDate: '2026-04-05',
        updatedAt: now,
      },
    ],
    partnerReports: [
      {
        id: 'prt-001',
        partnerUserId: 'default-partner',
        organisationName: 'Kenya National Industrial Skills Alliance',
        programmeTitle: 'TVET CDACC Software & Networking Dual Apprenticeship Cohort',
        sharedCohortCount: 38,
        accreditationBody: 'TVET CDACC',
        complianceStatus: 'ON_TRACK',
        reportNote: 'Mid-semester practical logbooks verified for 38 dual-track trainees.',
        updatedAt: now,
      },
    ],
  };
}

function getStakeholderState(): StakeholderModuleState {
  const store = getDb() as unknown as Record<string, unknown>;
  if (!store.stakeholderState) {
    store.stakeholderState = createInitialStakeholderState();
    saveDb(getDb());
  }
  return store.stakeholderState as StakeholderModuleState;
}

export function syncGuardianConsentToStakeholderState(input: {
  studentRegNo: string;
  guardianName: string;
  portalAccess: boolean;
  canViewAttendance?: boolean;
  canViewFees?: boolean;
  canViewResults?: boolean;
  canReceiveNotices?: boolean;
}): void {
  const state = getStakeholderState();
  const now = new Date().toISOString();
  const matching = state.parentLinks.filter(
    (l) => l.studentRegNo.toUpperCase() === input.studentRegNo.trim().toUpperCase()
  );

  for (const link of matching) {
    link.consentStatus = input.portalAccess ? 'GRANTED' : 'REVOKED';
    link.consentGrantedAt = input.portalAccess ? link.consentGrantedAt ?? now : null;
    link.revokedAt = input.portalAccess ? null : now;
    link.canViewAttendance = input.portalAccess ? Boolean(input.canViewAttendance ?? true) : false;
    link.canViewFees = input.portalAccess ? Boolean(input.canViewFees ?? true) : false;
    link.canViewResults = input.portalAccess ? Boolean(input.canViewResults ?? true) : false;
    link.canReceiveNotices = input.portalAccess ? Boolean(input.canReceiveNotices ?? true) : false;
    if (!input.portalAccess) {
      link.attendanceSummaryPct = null;
      link.feeBalanceKes = null;
      link.academicStanding = null;
    }
  }
  saveDb(getDb());
}

function resolveUserKey(req: Request): string {
  return String(req.portalUser?.uid || req.portalUser?.pgUserId || req.staffUser?.id || 'anonymous');
}

function isStakeholderAuthorized(req: Request, allowed: StakeholderRoleType[]): boolean {
  const role = (req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase();
  if (allowed.includes(role as StakeholderRoleType)) return true;
  if (role === 'ADMIN' || role === 'PRINCIPAL' || role === 'REGISTRAR') return true;
  return false;
}

const router = Router();

router.get('/workspace', requirePortalAuth, (req: Request, res: Response) => {
  const role = (req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase() as StakeholderRoleType;
  const requestedRole = String(req.query.role ?? role).trim().toUpperCase() as StakeholderRoleType;
  const allowedRoles: StakeholderRoleType[] = ['PARENT', 'ALUMNI', 'EMPLOYER', 'CONTRACTOR', 'PARTNER'];

  if (!allowedRoles.includes(requestedRole)) {
    res.status(400).json({ success: false, error: 'Unsupported stakeholder workspace role.' });
    return;
  }

  if (!isStakeholderAuthorized(req, [requestedRole])) {
    res.status(403).json({
      success: false,
      error: `Access restricted: your account does not hold ${requestedRole} authorization.`,
    });
    return;
  }

  const state = getStakeholderState();
  const userKey = resolveUserKey(req);

  if (requestedRole === 'PARENT') {
    const links = state.parentLinks
      .filter((l) => l.guardianUserId === userKey)
      .map((l) => {
        if (l.consentStatus !== 'GRANTED' || l.revokedAt) {
          return {
            ...l,
            attendanceSummaryPct: null,
            feeBalanceKes: null,
            academicStanding: null,
          };
        }
        return {
          ...l,
          attendanceSummaryPct: l.canViewAttendance === false ? null : l.attendanceSummaryPct,
          feeBalanceKes: l.canViewFees === false ? null : l.feeBalanceKes,
          academicStanding: l.canViewResults === false ? null : l.academicStanding,
        };
      });
    res.json({
      success: true,
      data: {
        role: 'PARENT',
        consentPolicyNotice:
          'Student consent enforcement active: attendance and fee summaries are strictly withheld whenever learner consent is pending or revoked.',
        links,
      },
    });
    return;
  }

  if (requestedRole === 'ALUMNI') {
    res.json({
      success: true,
      data: {
        role: 'ALUMNI',
        requests: state.alumniRequests.filter(
          (r) => r.requesterUserId === userKey || r.requesterUserId === 'default-alumni'
        ),
      },
    });
    return;
  }

  if (requestedRole === 'EMPLOYER') {
    res.json({
      success: true,
      data: {
        role: 'EMPLOYER',
        placements: state.employerPlacements.filter(
          (p) => p.employerUserId === userKey || p.employerUserId === 'default-employer'
        ),
      },
    });
    return;
  }

  if (requestedRole === 'CONTRACTOR') {
    res.json({
      success: true,
      data: {
        role: 'CONTRACTOR',
        deliverables: state.contractorDeliverables.filter(
          (d) => d.contractorUserId === userKey || d.contractorUserId === 'default-contractor'
        ),
      },
    });
    return;
  }

  res.json({
    success: true,
    data: {
      role: 'PARTNER',
      reports: state.partnerReports.filter(
        (r) => r.partnerUserId === userKey || r.partnerUserId === 'default-partner'
      ),
    },
  });
});

router.post('/parent/link-request', requirePortalAuth, (req: Request, res: Response) => {
  if (!isStakeholderAuthorized(req, ['PARENT'])) {
    res.status(403).json({ success: false, error: 'Parent / Guardian authorization required.' });
    return;
  }
  const studentRegNo = String(req.body?.studentRegNo ?? '').trim().toUpperCase();
  const relationship = String(req.body?.relationship ?? 'Parent / Guardian').trim().slice(0, 60);
  const guardianPhone = toE164Kenya(String(req.body?.guardianPhone ?? ''));
  if (!studentRegNo || !guardianPhone) {
    res.status(400).json({
      success: false,
      error: 'Student registration number and the guardian phone number registered with the college are required.',
    });
    return;
  }

  const db = getDb();
  const state = getStakeholderState();
  const userKey = resolveUserKey(req);

  // The guardian phone must match the one the student declared at registration. The same
  // generic message is returned for unknown students and mismatches so numbers cannot be probed.
  const reg = db.registrations.find(
    (r) => r.category === 'STUDENT' && String(r.registrationNumber ?? '').toUpperCase() === studentRegNo
  );
  const registeredPhone = toE164Kenya(reg?.studentDetails?.guardianPhone);
  if (!reg || !registeredPhone || registeredPhone !== guardianPhone) {
    res.status(422).json({
      success: false,
      error: 'We could not verify this student and guardian phone combination. Check the details or contact the Registry.',
    });
    return;
  }

  const existing = state.parentLinks.find(
    (l) => l.guardianUserId === userKey && l.studentRegNo.toUpperCase() === studentRegNo && !l.revokedAt
  );
  if (existing) {
    res.status(200).json({ success: true, data: existing });
    return;
  }

  const account = db.studentAccounts.find((a) => a.admissionNumber.toUpperCase() === studentRegNo);
  const newLink: ParentGuardianLinkRecord = {
    id: `plink-${crypto.randomUUID().slice(0, 8)}`,
    guardianUserId: userKey,
    guardianName: req.portalUser?.fullName ?? reg.studentDetails?.guardianName ?? 'Guardian',
    studentRegNo,
    studentName: reg.fullName,
    programme: reg.studentDetails?.programme ?? account?.programme ?? 'Programme not recorded',
    campus: account?.campusName ?? 'Campus not recorded',
    relationship,
    consentStatus: 'PENDING_STUDENT_CONSENT',
    consentGrantedAt: null,
    attendanceSummaryPct: null,
    feeBalanceKes: null,
    academicStanding: null,
  };
  state.parentLinks.unshift(newLink);
  saveDb(db);
  res.status(201).json({ success: true, data: newLink });
});

router.post('/alumni/requests', requirePortalAuth, (req: Request, res: Response) => {
  if (!isStakeholderAuthorized(req, ['ALUMNI'])) {
    res.status(403).json({ success: false, error: 'Alumni authorization required.' });
    return;
  }
  const requestType = String(req.body?.requestType ?? 'OFFICIAL_TRANSCRIPT') as AlumniCredentialRequestRecord['requestType'];
  const destinationEmail = String(req.body?.destinationEmail ?? '').trim();
  const notes = String(req.body?.notes ?? '').trim();
  if (!destinationEmail || !notes) {
    res.status(400).json({ success: false, error: 'Destination email and request details are required.' });
    return;
  }
  const state = getStakeholderState();
  const item: AlumniCredentialRequestRecord = {
    id: `alum-${crypto.randomUUID().slice(0, 8)}`,
    reference: `HCA/ALUM/${new Date().getFullYear()}/${String(state.alumniRequests.length + 105).padStart(4, '0')}`,
    requesterUserId: resolveUserKey(req),
    requesterName: req.portalUser?.fullName ?? 'Alumni Member',
    registrationNumber: req.portalUser?.registrationNumber ?? 'HCA/STU/2023/088',
    requestType,
    destinationEmail,
    notes,
    status: 'SUBMITTED',
    createdAt: new Date().toISOString(),
  };
  state.alumniRequests.unshift(item);
  saveDb(getDb());
  res.status(201).json({ success: true, data: item });
});

router.post('/employer/placements', requirePortalAuth, (req: Request, res: Response) => {
  if (!isStakeholderAuthorized(req, ['EMPLOYER'])) {
    res.status(403).json({ success: false, error: 'Verified Employer authorization required.' });
    return;
  }
  const companyName = String(req.body?.companyName ?? '').trim();
  const roleTitle = String(req.body?.roleTitle ?? '').trim();
  const departmentScope = String(req.body?.departmentScope ?? 'School of Computing & Informatics').trim();
  const campusScope = String(req.body?.campusScope ?? 'Nairobi Main Campus').trim();
  const slotsOpen = Math.max(1, Number(req.body?.slotsOpen ?? 2));
  const stipendMonthlyKes = Math.max(0, Number(req.body?.stipendMonthlyKes ?? 20000));
  if (!companyName || !roleTitle) {
    res.status(400).json({ success: false, error: 'Company name and opportunity title are required.' });
    return;
  }
  const state = getStakeholderState();
  const placement: EmployerPlacementRecord = {
    id: `emp-${crypto.randomUUID().slice(0, 8)}`,
    employerUserId: resolveUserKey(req),
    companyName,
    roleTitle,
    departmentScope,
    campusScope,
    slotsOpen,
    sharedApplicantsCount: 0,
    stipendMonthlyKes,
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
  };
  state.employerPlacements.unshift(placement);
  saveDb(getDb());
  res.status(201).json({ success: true, data: placement });
});

router.post('/contractor/deliverables', requirePortalAuth, (req: Request, res: Response) => {
  if (!isStakeholderAuthorized(req, ['CONTRACTOR'])) {
    res.status(403).json({ success: false, error: 'Contractor authorization required.' });
    return;
  }
  const milestoneTitle = String(req.body?.milestoneTitle ?? '').trim();
  const submittedNote = String(req.body?.submittedNote ?? '').trim();
  const contractRef = String(req.body?.contractRef ?? 'HCA/PROC/2026/CTR-19').trim();
  const projectTitle = String(req.body?.projectTitle ?? 'Assigned Campus Infrastructure Contract').trim();
  const campusName = String(req.body?.campusName ?? 'Nairobi Main Campus').trim();
  if (!milestoneTitle || !submittedNote) {
    res.status(400).json({ success: false, error: 'Milestone title and compliance notes are required.' });
    return;
  }
  const state = getStakeholderState();
  const deliverable: ContractorDeliverableRecord = {
    id: `ctr-${crypto.randomUUID().slice(0, 8)}`,
    contractorUserId: resolveUserKey(req),
    contractRef,
    projectTitle,
    campusName,
    milestoneTitle,
    complianceStatus: 'SUBMITTED',
    submittedNote,
    dueDate: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
    updatedAt: new Date().toISOString(),
  };
  state.contractorDeliverables.unshift(deliverable);
  saveDb(getDb());
  res.status(201).json({ success: true, data: deliverable });
});

router.post('/partner/reports', requirePortalAuth, (req: Request, res: Response) => {
  if (!isStakeholderAuthorized(req, ['PARTNER'])) {
    res.status(403).json({ success: false, error: 'Institutional Partner authorization required.' });
    return;
  }
  const organisationName = String(req.body?.organisationName ?? '').trim();
  const programmeTitle = String(req.body?.programmeTitle ?? '').trim();
  const reportNote = String(req.body?.reportNote ?? '').trim();
  if (!organisationName || !programmeTitle || !reportNote) {
    res.status(400).json({ success: false, error: 'Organisation, programme title, and report note are required.' });
    return;
  }
  const state = getStakeholderState();
  const report: PartnerProgrammeReportRecord = {
    id: `prt-${crypto.randomUUID().slice(0, 8)}`,
    partnerUserId: resolveUserKey(req),
    organisationName,
    programmeTitle,
    sharedCohortCount: Math.max(1, Number(req.body?.sharedCohortCount ?? 15)),
    accreditationBody: String(req.body?.accreditationBody ?? 'TVET CDACC').trim(),
    complianceStatus: 'ON_TRACK',
    reportNote,
    updatedAt: new Date().toISOString(),
  };
  state.partnerReports.unshift(report);
  saveDb(getDb());
  res.status(201).json({ success: true, data: report });
});

router.get('/careers', requirePortalAuth, (req: Request, res: Response) => {
  const state = getStakeholderState();
  const apps = state.careerApplications ?? [];
  const role = (req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase();
  const userKey = resolveUserKey(req);
  const canViewAll =
    ['ADMIN', 'PRINCIPAL', 'REGISTRAR', 'STUDENT_AFFAIRS', 'COMMUNICATIONS_OFFICER', 'EMPLOYER'].includes(
      role
    ) || Boolean(req.staffUser);

  const visibleApps = canViewAll
    ? apps
    : apps.filter(
        (a) =>
          a.studentUserId === userKey ||
          (req.portalUser?.registrationNumber &&
            a.studentRegNo.toUpperCase() === req.portalUser.registrationNumber.toUpperCase())
      );

  res.json({
    success: true,
    data: {
      placements: state.employerPlacements,
      applications: visibleApps,
    },
  });
});

router.post('/careers/:placementId/apply', requirePortalAuth, (req: Request, res: Response) => {
  const state = getStakeholderState();
  const placement = state.employerPlacements.find((p) => p.id === String(req.params.placementId));
  if (!placement) {
    res.status(404).json({ success: false, error: 'Career opportunity not found.' });
    return;
  }
  if (placement.status !== 'ACTIVE') {
    res.status(409).json({ success: false, error: 'This opportunity is no longer accepting applications.' });
    return;
  }

  const coverLetter = String(req.body?.coverLetter ?? '').trim();
  if (coverLetter.length < 10) {
    res.status(400).json({
      success: false,
      error: 'Please enter a short cover note or technical summary (minimum 10 characters).',
    });
    return;
  }

  const userKey = resolveUserKey(req);
  const studentRegNo = req.portalUser?.registrationNumber ?? req.staffUser?.employeeNumber ?? 'UNASSIGNED';
  const studentName = req.portalUser?.fullName ?? req.staffUser?.fullName ?? 'Applicant';
  if (!state.careerApplications) {
    state.careerApplications = [];
  }

  const duplicate = state.careerApplications.find(
    (a) => a.placementId === placement.id && a.studentUserId === userKey
  );
  if (duplicate) {
    res.status(409).json({
      success: false,
      error: 'You have already submitted an application for this placement.',
    });
    return;
  }

  const nowIso = new Date().toISOString();
  const app: CareerApplicationRecord = {
    id: `capp-${crypto.randomUUID().slice(0, 8)}`,
    placementId: placement.id,
    companyName: placement.companyName,
    roleTitle: placement.roleTitle,
    studentUserId: userKey,
    studentName,
    studentRegNo,
    coverLetter,
    status: 'SUBMITTED',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  state.careerApplications.unshift(app);
  placement.sharedApplicantsCount += 1;
  saveDb(getDb());
  res.status(201).json({ success: true, data: app });
});

router.patch('/careers/applications/:appId/status', requirePortalAuth, (req: Request, res: Response) => {
  const role = (req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase();
  const allowed = new Set([
    'ADMIN',
    'PRINCIPAL',
    'REGISTRAR',
    'STUDENT_AFFAIRS',
    'COMMUNICATIONS_OFFICER',
    'EMPLOYER',
  ]);
  if (!allowed.has(role)) {
    res.status(403).json({
      success: false,
      error: 'Only authorized Careers staff or verified Employers can review applications.',
    });
    return;
  }

  const state = getStakeholderState();
  const app = (state.careerApplications ?? []).find((a) => a.id === String(req.params.appId));
  if (!app) {
    res.status(404).json({ success: false, error: 'Career application not found.' });
    return;
  }

  const nextStatus = String(req.body?.status ?? '').toUpperCase() as CareerApplicationRecord['status'];
  if (!['SHORTLISTED', 'ACCEPTED', 'REJECTED'].includes(nextStatus)) {
    res.status(400).json({ success: false, error: 'Invalid status transition.' });
    return;
  }

  app.status = nextStatus;
  app.reviewNote = req.body?.reviewNote ? String(req.body.reviewNote).trim() : app.reviewNote;
  app.updatedAt = new Date().toISOString();
  saveDb(getDb());
  res.json({ success: true, data: app });
});

export default router;
