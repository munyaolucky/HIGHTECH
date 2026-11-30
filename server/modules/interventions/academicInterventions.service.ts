import { getDb, saveDb, type PortalDatabase } from '../../data/store.ts';
import type {
  AcademicReferralRecord,
  AcademicReferralStatus,
  AcademicWarningAlertRecord,
  InterventionActivityRecord,
  InterventionPlanRecord,
  InterventionReviewRecord,
  WarningRuleCode,
} from '../certification/certification.types.ts';
import { taskNotificationService } from '../tasks/taskNotification.service.ts';

export class InterventionError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface InterventionActor {
  id: string;
  fullName: string;
  role: string;
  departmentId?: string | null;
  campusId?: string | null;
  email?: string;
  registrationNumber?: string;
  permissions?: string[];
  guardianStudentRegNos?: string[];
  guardianConsentVerified?: boolean;
}

const REFERRAL_TRANSITIONS: Record<
  AcademicReferralStatus,
  AcademicReferralStatus[]
> = {
  SUBMITTED: ['UNDER_HOD_REVIEW', 'ASSIGNED', 'REJECTED'],
  UNDER_HOD_REVIEW: ['ACCEPTED', 'ASSIGNED', 'REJECTED'],
  ACCEPTED: ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'],
  ASSIGNED: ['IN_PROGRESS', 'ESCALATED'],
  IN_PROGRESS: ['AWAITING_STUDENT', 'COMPLETED', 'ESCALATED'],
  AWAITING_STUDENT: ['IN_PROGRESS', 'ESCALATED'],
  ESCALATED: ['IN_PROGRESS', 'COMPLETED'],
  COMPLETED: ['CLOSED'],
  CLOSED: [],
  REJECTED: [],
};

export function isReferralTransitionAllowed(
  current: AcademicReferralStatus,
  next: AcademicReferralStatus,
): boolean {
  return (REFERRAL_TRANSITIONS[current] || []).includes(next);
}

function assertReferralTransition(
  current: AcademicReferralStatus,
  next: AcademicReferralStatus,
) {
  if (!isReferralTransitionAllowed(current, next)) {
    throw new InterventionError(
      409,
      `Referral cannot move from ${current} to ${next}.`,
    );
  }
}

const COMPUTING_DEPT_ALIASES = new Set(['dept-computing', 'cdept-ict']);
function sameDepartmentScope(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return COMPUTING_DEPT_ALIASES.has(a) && COMPUTING_DEPT_ALIASES.has(b);
}

function enrichStaffActorScope(
  db: PortalDatabase,
  actor: InterventionActor,
): InterventionActor {
  if (
    actor.departmentId !== undefined &&
    actor.campusId !== undefined &&
    actor.permissions !== undefined
  ) {
    return actor;
  }
  const staff = db.staffAccounts.find((s) => s.id === actor.id);
  if (!staff) return actor;
  return {
    ...actor,
    departmentId:
      actor.departmentId !== undefined ? actor.departmentId : staff.departmentId,
    campusId: actor.campusId !== undefined ? actor.campusId : staff.campusId,
    permissions:
      actor.permissions !== undefined ? actor.permissions : [...staff.permissions],
  };
}

const SEED_ALERTS: AcademicWarningAlertRecord[] = [
  {
    id: 'awal-seed-001',
    studentRegNo: 'HCA/STU/2026/025',
    studentName: 'Brian Kipchoge',
    departmentId: 'cdept-ict',
    ruleCode: 'LOW_ATTENDANCE',
    periodKey: '2026-T1',
    severity: 'WARNING',
    metricSummary: 'Attendance at 68% across ICDL-M03 sessions (threshold 75%).',
    status: 'REFERRED',
    referralId: 'aref-seed-001',
    createdAt: '2026-03-01T08:00:00.000Z',
    updatedAt: '2026-03-02T09:00:00.000Z',
  },
];

const SEED_REFERRALS: AcademicReferralRecord[] = [
  {
    id: 'aref-seed-001',
    referralRef: 'REF-2026-0001',
    studentRegNo: 'HCA/STU/2026/025',
    studentName: 'Brian Kipchoge',
    departmentId: 'cdept-ict',
    unitCode: 'ICDL-M03',
    reasonCategory: 'ATTENDANCE',
    summary: 'Missed 3 consecutive practical spreadsheet lab workshops and needs structured catch-up exercises.',
    referredById: 'usr-lecturer-kamau',
    referredByName: 'Eng. Peter Kamau Njoroge',
    assignedHodId: 'usr-hod-001',
    assignedAdvisorId: 'usr-lecturer-kamau',
    assignedAdvisorName: 'Eng. Peter Kamau Njoroge',
    status: 'IN_PROGRESS',
    decisionNote: 'HOD approved practical catch-up schedule with weekly tutor sign-off.',
    createdAt: '2026-03-02T09:00:00.000Z',
    updatedAt: '2026-03-03T10:00:00.000Z',
  },
];

const SEED_PLANS: InterventionPlanRecord[] = [
  {
    id: 'iplan-seed-001',
    referralId: 'aref-seed-001',
    studentRegNo: 'HCA/STU/2026/025',
    title: 'ICDL Spreadsheets Mastery & Lab Catch-Up Plan',
    academicGoal: 'Achieve >= 75% attendance and pass mock practical workbook before final sitting.',
    targetDate: '2026-04-30',
    ownerAdvisorId: 'usr-lecturer-kamau',
    ownerAdvisorName: 'Eng. Peter Kamau Njoroge',
    status: 'ACTIVE',
    createdAt: '2026-03-03T10:15:00.000Z',
    updatedAt: '2026-03-03T10:15:00.000Z',
  },
];

const SEED_ACTIVITIES: InterventionActivityRecord[] = [
  {
    id: 'iact-seed-001',
    planId: 'iplan-seed-001',
    studentRegNo: 'HCA/STU/2026/025',
    title: 'Complete Pivot Table & XLOOKUP Catch-Up Worksheet',
    instructions: 'Upload completed workbook in DMS and submit the document ID here for lecturer review.',
    dueDate: '2026-04-15',
    status: 'PENDING',
    documentId: null,
    studentCompletionNote: null,
    completedAt: null,
    createdAt: '2026-03-03T10:20:00.000Z',
  },
];

const SEED_REVIEWS: InterventionReviewRecord[] = [
  {
    id: 'irev-seed-001',
    planId: 'iplan-seed-001',
    reviewerId: 'usr-hod-001',
    reviewerName: 'Dr. Margaret Wambui',
    outcome: 'ON_TRACK',
    progressNote: 'Student attended remedial lab session 1 and resumed weekly practice.',
    nextReviewDate: '2026-04-20',
    createdAt: '2026-03-10T11:00:00.000Z',
  },
];

export function ensureInterventionsState(db: PortalDatabase) {
  const cs = db.certificationState;
  if (!Array.isArray(cs.academicWarningAlerts) || cs.academicWarningAlerts.length === 0) {
    cs.academicWarningAlerts = SEED_ALERTS.map((a) => ({ ...a }));
  }
  if (!Array.isArray(cs.academicReferrals) || cs.academicReferrals.length === 0) {
    cs.academicReferrals = SEED_REFERRALS.map((r) => ({ ...r }));
  }
  if (!Array.isArray(cs.interventionPlans) || cs.interventionPlans.length === 0) {
    cs.interventionPlans = SEED_PLANS.map((p) => ({ ...p }));
  }
  if (!Array.isArray(cs.interventionActivities) || cs.interventionActivities.length === 0) {
    cs.interventionActivities = SEED_ACTIVITIES.map((a) => ({ ...a }));
  }
  if (!Array.isArray(cs.interventionReviews) || cs.interventionReviews.length === 0) {
    cs.interventionReviews = SEED_REVIEWS.map((r) => ({ ...r }));
  }
  return cs;
}

function assertNoConfidentialCounsellingPayload(payload: Record<string, unknown>) {
  const forbiddenKeys = [
    'counsellingNotes',
    'counselingNotes',
    'welfareCaseId',
    'medicalNotes',
    'studentWelfareConfidential',
  ];
  for (const key of forbiddenKeys) {
    if (payload[key] !== undefined && payload[key] !== null && payload[key] !== '') {
      throw new InterventionError(
        403,
        'Privacy boundary violation: confidential Student Welfare / Counselling notes cannot be attached to academic intervention records.'
      );
    }
  }
  const combined = `${payload.summary || ''} ${payload.decisionNote || ''} ${payload.progressNote || ''}`.toUpperCase();
  if (combined.includes('STUDENT_WELFARE_CONFIDENTIAL')) {
    throw new InterventionError(
      403,
      'Privacy boundary violation: confidential welfare scope cannot be referenced in academic interventions.'
    );
  }
}

function resolveStudent(db: PortalDatabase, regNo: string) {
  const norm = regNo.trim().toUpperCase();
  const stu = db.studentAccounts.find((s) => s.admissionNumber.toUpperCase() === norm);
  const prog = db.certificationState.progressions.find(
    (p) => p.studentRegNo.toUpperCase() === norm
  );
  const matchedProg = stu
    ? db.programmes.find((p) => p.name.toLowerCase() === stu.programme.toLowerCase())
    : undefined;
  return {
    studentRegNo: norm,
    studentName: stu?.fullName || prog?.studentName || norm,
    departmentId: matchedProg?.departmentId || 'cdept-ict',
  };
}

export const academicInterventionsService = {
  /**
   * Evaluates configurable early-warning rules and creates deduplicated alerts per (studentRegNo, ruleCode, periodKey).
   */
  evaluateEarlyWarnings(input?: {
    periodKey?: string;
    attendanceThresholdPct?: number;
    failureCountThreshold?: number;
    missingAssignmentsThreshold?: number;
  }) {
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const periodKey = (input?.periodKey || '2026-T1').trim();
    const attendanceMin = Number(input?.attendanceThresholdPct ?? 75);
    const failureThreshold = Number(input?.failureCountThreshold ?? 2);
    const missingThreshold = Number(input?.missingAssignmentsThreshold ?? 2);

    const created: AcademicWarningAlertRecord[] = [];
    const skippedDuplicates: number[] = [0];

    const recordAlertIfNew = (
      studentRegNo: string,
      studentName: string,
      departmentId: string,
      ruleCode: WarningRuleCode,
      severity: AcademicWarningAlertRecord['severity'],
      metricSummary: string
    ) => {
      const norm = studentRegNo.trim().toUpperCase();
      const duplicate = cs.academicWarningAlerts!.find(
        (a) =>
          a.studentRegNo.toUpperCase() === norm &&
          a.ruleCode === ruleCode &&
          a.periodKey === periodKey &&
          (a.status === 'OPEN' || a.status === 'REFERRED')
      );
      if (duplicate) {
        skippedDuplicates[0] += 1;
        return;
      }
      const now = new Date().toISOString();
      const alert: AcademicWarningAlertRecord = {
        id: `awal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentRegNo: norm,
        studentName,
        departmentId,
        ruleCode,
        periodKey,
        severity,
        metricSummary,
        status: 'OPEN',
        referralId: null,
        createdAt: now,
        updatedAt: now,
      };
      cs.academicWarningAlerts!.unshift(alert);
      created.push(alert);
    };

    // 1. Check LOW_ATTENDANCE from attendance records (without touching confidential counselling notes)
    const attendanceByStudent = new Map<string, { present: number; total: number }>();
    for (const sess of db.attendanceSessions) {
      for (const mark of sess.records || []) {
        const key = mark.studentRegNo.trim().toUpperCase();
        const cur = attendanceByStudent.get(key) || { present: 0, total: 0 };
        if (mark.status !== 'EXCUSED') {
          cur.total += 1;
          if (mark.status === 'PRESENT' || mark.status === 'LATE') {
            cur.present += 1;
          }
        }
        attendanceByStudent.set(key, cur);
      }
    }
    for (const [regNo, stats] of attendanceByStudent.entries()) {
      if (stats.total > 0) {
        const pct = Math.round((stats.present / stats.total) * 100);
        if (pct < attendanceMin) {
          const stu = resolveStudent(db, regNo);
          recordAlertIfNew(
            regNo,
            stu.studentName,
            stu.departmentId,
            'LOW_ATTENDANCE',
            pct < 60 ? 'CRITICAL' : 'WARNING',
            `Attendance at ${pct}% (${stats.present}/${stats.total} sessions; minimum ${attendanceMin}%).`
          );
        }
      }
    }

    // 2. Check REPEATED_UNIT_FAILURE from released/approved marks
    const failuresByStudent = new Map<string, number>();
    for (const sub of cs.markingSubmissions) {
      if (sub.moderationStatus !== 'RELEASED') continue;
      if (sub.objectiveScore + sub.manualScore < sub.passMark) {
        const key = sub.studentRegNo.trim().toUpperCase();
        failuresByStudent.set(key, (failuresByStudent.get(key) || 0) + 1);
      }
    }
    for (const [regNo, failCount] of failuresByStudent.entries()) {
      if (failCount >= failureThreshold) {
        const stu = resolveStudent(db, regNo);
        recordAlertIfNew(
          regNo,
          stu.studentName,
          stu.departmentId,
          'REPEATED_UNIT_FAILURE',
          'CRITICAL',
          `${failCount} failed assessment(s) recorded (threshold ${failureThreshold}).`
        );
      }
    }

    // 3. Check MISSING_ASSIGNMENTS from module assignments stuck at 0%
    const incompleteByStudent = new Map<string, number>();
    for (const asg of cs.moduleAssignments) {
      if (asg.progressPercent === 0 && asg.status !== 'COMPLETED') {
        const key = asg.studentRegNo.trim().toUpperCase();
        incompleteByStudent.set(key, (incompleteByStudent.get(key) || 0) + 1);
      }
    }
    for (const [regNo, count] of incompleteByStudent.entries()) {
      if (count >= missingThreshold) {
        const stu = resolveStudent(db, regNo);
        recordAlertIfNew(
          regNo,
          stu.studentName,
          stu.departmentId,
          'MISSING_ASSIGNMENTS',
          'WATCH',
          `${count} assigned unit(s) with 0% coursework activity (threshold ${missingThreshold}).`
        );
      }
    }

    if (created.length > 0) {
      saveDb(db);
    }

    return {
      periodKey,
      createdCount: created.length,
      deduplicatedSkippedCount: skippedDuplicates[0],
      created,
      allAlerts: cs.academicWarningAlerts!,
    };
  },

  listDashboard(actor: InterventionActor) {
    const db = getDb();
    const cs = ensureInterventionsState(db);

    if (actor.role === 'STUDENT' || actor.registrationNumber) {
      const regNo = actor.registrationNumber!.trim().toUpperCase();
      return {
        alerts: cs.academicWarningAlerts!.filter((a) => a.studentRegNo.toUpperCase() === regNo),
        referrals: cs.academicReferrals!.filter((r) => r.studentRegNo.toUpperCase() === regNo),
        plans: cs.interventionPlans!.filter((p) => p.studentRegNo.toUpperCase() === regNo),
        activities: cs.interventionActivities!.filter((act) => act.studentRegNo.toUpperCase() === regNo),
        reviews: cs.interventionReviews!
          .filter((rev) =>
            cs.interventionPlans!.some(
              (p) => p.id === rev.planId && p.studentRegNo.toUpperCase() === regNo
            )
          )
          .map((rev) => ({
            id: rev.id,
            planId: rev.planId,
            outcome: rev.outcome,
            nextReviewDate: rev.nextReviewDate,
            createdAt: rev.createdAt,
          })),
      };
    }

    return {
      alerts: cs.academicWarningAlerts!,
      referrals: cs.academicReferrals!,
      plans: cs.interventionPlans!,
      activities: cs.interventionActivities!,
      reviews: cs.interventionReviews!,
    };
  },

  createReferral(
    rawActor: InterventionActor,
    input: {
      studentRegNo: string;
      unitCode: string;
      reasonCategory: AcademicReferralRecord['reasonCategory'];
      summary: string;
      alertId?: string;
      priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
      targetResolutionDate?: string;
      [key: string]: unknown;
    }
  ): AcademicReferralRecord {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const actor = enrichStaffActorScope(db, rawActor);

    if (actor.role === 'STUDENT' || actor.role === 'PARENT') {
      throw new InterventionError(403, 'Only authorised staff can create academic referrals.');
    }

    const stu = resolveStudent(db, input.studentRegNo || '');
    const summary = String(input.summary || '').trim();
    const unitCode = String(input.unitCode || '').trim().toUpperCase();

    const knownStudent =
      db.studentAccounts.some(
        (item) => item.admissionNumber.toUpperCase() === stu.studentRegNo
      ) ||
      cs.progressions.some(
        (item) => item.studentRegNo.toUpperCase() === stu.studentRegNo
      );

    if (!knownStudent) {
      throw new InterventionError(404, 'Student registration number was not found.');
    }

    const allowedReasons = [
      'ATTENDANCE',
      'ASSESSMENT_FAILURE',
      'COURSEWORK_BACKLOG',
      'PROGRESSION_RISK',
    ];
    if (!allowedReasons.includes(input.reasonCategory)) {
      throw new InterventionError(400, 'Unsupported academic referral category.');
    }

    if (!stu.studentRegNo || !unitCode || summary.length < 10) {
      throw new InterventionError(
        400,
        'Student registration number, unit code and a summary of at least 10 characters are required.'
      );
    }

    const institutionWide = [
      'ADMIN',
      'PRINCIPAL',
      'DEPUTY_PRINCIPAL',
      'ACADEMIC_DEAN',
    ].includes(actor.role);

    if (
      !institutionWide &&
      actor.departmentId &&
      !sameDepartmentScope(actor.departmentId, stu.departmentId)
    ) {
      throw new InterventionError(403, 'You cannot create a referral outside your department.');
    }

    if (input.targetResolutionDate && Number.isNaN(Date.parse(input.targetResolutionDate))) {
      throw new InterventionError(400, 'The target resolution date is invalid.');
    }

    const priority = ['LOW', 'NORMAL', 'HIGH', 'CRITICAL'].includes(
      String(input.priority || '').toUpperCase()
    )
      ? (String(input.priority).toUpperCase() as AcademicReferralRecord['priority'])
      : 'NORMAL';

    const timestamp = new Date().toISOString();
    const year = new Date().getFullYear();
    const existingSequences = cs.academicReferrals!.map((referral) => {
      const match = referral.referralRef.match(new RegExp(`^REF-${year}-(\\d+)$`));
      return match ? Number(match[1]) : 0;
    });
    const nextSequence = Math.max(0, ...existingSequences) + 1;

    const departmentRecord = db.departments.find((d) =>
      sameDepartmentScope(d.id, stu.departmentId),
    );
    const explicitHead = departmentRecord?.headStaffId
      ? db.staffAccounts.find(
          (s) => s.id === departmentRecord.headStaffId && s.status === 'ACTIVE',
        )
      : undefined;
    const activeDepartmentHod =
      explicitHead ??
      db.staffAccounts.find(
        (s) =>
          s.status === 'ACTIVE' &&
          s.role === 'HOD' &&
          sameDepartmentScope(s.departmentId, stu.departmentId),
      );

    const referral: AcademicReferralRecord = {
      id: `aref-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      referralRef: `REF-${year}-${String(nextSequence).padStart(4, '0')}`,
      studentRegNo: stu.studentRegNo,
      studentName: stu.studentName,
      departmentId: stu.departmentId,
      unitCode,
      reasonCategory: input.reasonCategory,
      summary,
      referredById: actor.id,
      referredByName: actor.fullName,
      assignedHodId: activeDepartmentHod?.id ?? null,
      assignedAdvisorId: null,
      assignedAdvisorName: null,
      status: 'SUBMITTED',
      decisionNote: null,
      priority,
      targetResolutionDate: input.targetResolutionDate || null,
      linkedTaskIds: [],
      lastReviewedById: null,
      lastReviewedAt: null,
      reviewHistory: [],
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    cs.academicReferrals!.unshift(referral);

    if (input.alertId) {
      const alert = cs.academicWarningAlerts!.find((a) => a.id === input.alertId);
      if (alert) {
        alert.status = 'REFERRED';
        alert.referralId = referral.id;
        alert.updatedAt = timestamp;
      }
    }

    taskNotificationService.notifyReferralEvent(db, {
      referral,
      event: 'CREATED',
      actorId: actor.id,
      actorName: actor.fullName,
    });

    saveDb(db);
    return referral;
  },

  reviewReferral(
    rawActor: InterventionActor,
    referralId: string,
    input: {
      status: AcademicReferralStatus;
      assignedAdvisorId?: string;
      assignedAdvisorName?: string;
      decisionNote?: string;
      [key: string]: unknown;
    }
  ): AcademicReferralRecord {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const actor = enrichStaffActorScope(db, rawActor);

    const referral = cs.academicReferrals!.find((r) => r.id === referralId);
    if (!referral) {
      throw new InterventionError(404, 'Academic referral not found.');
    }

    const institutionWideReviewer = [
      'ADMIN',
      'PRINCIPAL',
      'DEPUTY_PRINCIPAL',
      'ACADEMIC_DEAN',
    ].includes(actor.role);

    const isReferralParticipant =
      referral.referredById === actor.id ||
      referral.assignedHodId === actor.id ||
      referral.assignedAdvisorId === actor.id;

    const sameDepartment = sameDepartmentScope(actor.departmentId, referral.departmentId);
    const hasReviewPermission =
      actor.permissions?.includes('interventions.referral.review') === true;

    if (
      !institutionWideReviewer &&
      !isReferralParticipant &&
      !(sameDepartment && hasReviewPermission)
    ) {
      throw new InterventionError(
        403,
        'You can only review referrals within your authorised department or assigned caseload.'
      );
    }

    if (
      referral.referredById === actor.id &&
      ['ACCEPTED', 'ASSIGNED', 'REJECTED', 'CLOSED'].includes(input.status)
    ) {
      throw new InterventionError(
        403,
        'A referral creator cannot make the independent approval decision on their own referral.'
      );
    }

    if (!input.status || !Object.prototype.hasOwnProperty.call(REFERRAL_TRANSITIONS, input.status)) {
      throw new InterventionError(400, 'A valid referral status is required.');
    }

    assertReferralTransition(referral.status, input.status);

    const decisionNote = String(input.decisionNote || '').trim();
    if (['REJECTED', 'CLOSED'].includes(input.status) && decisionNote.length < 5) {
      throw new InterventionError(
        400,
        'A decision note of at least 5 characters is required to reject or close a referral.'
      );
    }

    let verifiedAdvisor: (typeof db.staffAccounts)[number] | undefined;
    if (input.assignedAdvisorId) {
      verifiedAdvisor = db.staffAccounts.find(
        (staff) => staff.id === input.assignedAdvisorId && staff.status === 'ACTIVE'
      );
      if (!verifiedAdvisor) {
        throw new InterventionError(404, 'The selected advisor is not an active staff account.');
      }
      if (!sameDepartmentScope(verifiedAdvisor.departmentId, referral.departmentId)) {
        throw new InterventionError(403, 'The selected advisor must belong to the referral department.');
      }
      if (
        verifiedAdvisor.campusId !== actor.campusId &&
        actor.campusId &&
        !institutionWideReviewer
      ) {
        throw new InterventionError(403, 'The selected advisor must belong to your authorised campus.');
      }
    }

    if (input.status === 'ASSIGNED' && !input.assignedAdvisorId && !referral.assignedAdvisorId) {
      throw new InterventionError(400, 'Select an active advisor before assigning the referral.');
    }

    const previousStatus = referral.status;
    const timestamp = new Date().toISOString();

    referral.status = input.status;
    referral.assignedHodId = referral.assignedHodId || actor.id;
    referral.lastReviewedById = actor.id;
    referral.lastReviewedAt = timestamp;
    referral.reviewHistory ??= [];
    referral.reviewHistory.unshift({
      reviewerId: actor.id,
      reviewerName: actor.fullName,
      fromStatus: previousStatus,
      toStatus: input.status,
      note: decisionNote,
      createdAt: timestamp,
    });

    if (verifiedAdvisor) {
      referral.assignedAdvisorId = verifiedAdvisor.id;
      referral.assignedAdvisorName = verifiedAdvisor.fullName;
    } else if (input.assignedAdvisorName && !referral.assignedAdvisorName) {
      referral.assignedAdvisorName = input.assignedAdvisorName;
    }

    if (decisionNote) {
      referral.decisionNote = decisionNote;
    }
    referral.updatedAt = timestamp;

    if (
      input.status === 'ASSIGNED' ||
      input.status === 'ESCALATED' ||
      input.status === 'COMPLETED' ||
      input.status === 'CLOSED' ||
      input.status === 'REJECTED'
    ) {
      taskNotificationService.notifyReferralEvent(db, {
        referral,
        event: input.status,
        actorId: actor.id,
        actorName: actor.fullName,
      });
    }

    saveDb(db);
    return referral;
  },

  createInterventionPlan(
    actor: InterventionActor,
    input: {
      referralId: string;
      title: string;
      academicGoal: string;
      targetDate: string;
      activities?: Array<{ title: string; instructions: string; dueDate: string }>;
      [key: string]: unknown;
    }
  ) {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const ref = cs.academicReferrals!.find((r) => r.id === input.referralId);
    if (!ref) {
      throw new InterventionError(404, 'Academic referral not found.');
    }

    const title = (input.title || '').trim();
    const goal = (input.academicGoal || '').trim();
    if (!title || !goal || !input.targetDate) {
      throw new InterventionError(400, 'Plan title, academicGoal, and targetDate are required.');
    }

    const now = new Date().toISOString();
    const plan: InterventionPlanRecord = {
      id: `iplan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      referralId: ref.id,
      studentRegNo: ref.studentRegNo,
      title,
      academicGoal: goal,
      targetDate: input.targetDate,
      ownerAdvisorId: ref.assignedAdvisorId || actor.id,
      ownerAdvisorName: ref.assignedAdvisorName || actor.fullName,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    cs.interventionPlans!.unshift(plan);

    const createdActivities: InterventionActivityRecord[] = (input.activities || []).map(
      (act, idx) => {
        const rec: InterventionActivityRecord = {
          id: `iact-${Date.now()}-${idx + 1}`,
          planId: plan.id,
          studentRegNo: ref.studentRegNo,
          title: act.title.trim(),
          instructions: act.instructions.trim(),
          dueDate: act.dueDate,
          status: 'PENDING',
          documentId: null,
          studentCompletionNote: null,
          completedAt: null,
          createdAt: now,
        };
        cs.interventionActivities!.unshift(rec);
        return rec;
      }
    );

    ref.status = 'IN_PROGRESS';
    ref.updatedAt = now;
    saveDb(db);
    return { plan, activities: createdActivities };
  },

  completeInterventionActivity(
    actor: InterventionActor,
    activityId: string,
    input: { documentId?: string; studentCompletionNote?: string }
  ): InterventionActivityRecord {
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const act = cs.interventionActivities!.find((a) => a.id === activityId);
    if (!act) {
      throw new InterventionError(404, 'Intervention activity not found.');
    }

    const isStudent = actor.role === 'STUDENT' || Boolean(actor.registrationNumber);
    if (isStudent && act.studentRegNo.toUpperCase() !== actor.registrationNumber!.trim().toUpperCase()) {
      throw new InterventionError(
        403,
        'Students can only submit completion for their own intervention plan activities.'
      );
    }

    if (input.documentId) {
      const doc = db.documents.find((d) => d.id === input.documentId);
      if (!doc) {
        throw new InterventionError(404, 'Referenced DMS document not found.');
      }
      if (isStudent) {
        const normReg = actor.registrationNumber!.trim().toUpperCase();
        const ownsDoc =
          doc.ownerId === actor.id ||
          doc.createdById === actor.id ||
          (doc.relatedStudentOrStaffId &&
            doc.relatedStudentOrStaffId.toUpperCase() === normReg);
        if (!ownsDoc) {
          throw new InterventionError(403, 'You can only attach DMS documents belonging to your own record.');
        }
      }
      act.documentId = doc.id;
    }

    act.studentCompletionNote = (input.studentCompletionNote || '').trim() || 'Completed by student.';
    act.status = 'COMPLETED';
    act.completedAt = new Date().toISOString();
    saveDb(db);
    return act;
  },

  reviewInterventionPlan(
    actor: InterventionActor,
    planId: string,
    input: {
      outcome: InterventionReviewRecord['outcome'];
      progressNote: string;
      nextReviewDate?: string;
      [key: string]: unknown;
    }
  ) {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const plan = cs.interventionPlans!.find((p) => p.id === planId);
    if (!plan) {
      throw new InterventionError(404, 'Intervention plan not found.');
    }
    const note = (input.progressNote || '').trim();
    if (note.length < 5) {
      throw new InterventionError(400, 'Progress note must be at least 5 characters.');
    }

    const now = new Date().toISOString();
    const review: InterventionReviewRecord = {
      id: `irev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      planId: plan.id,
      reviewerId: actor.id,
      reviewerName: actor.fullName,
      outcome: input.outcome,
      progressNote: note,
      nextReviewDate: input.nextReviewDate || null,
      createdAt: now,
    };
    cs.interventionReviews!.unshift(review);

    if (input.outcome === 'COMPLETED') {
      plan.status = 'COMPLETED';
      const ref = cs.academicReferrals!.find((r) => r.id === plan.referralId);
      if (ref) {
        ref.status = 'COMPLETED';
        ref.updatedAt = now;
      }
    } else if (input.outcome === 'ESCALATED_TO_DEAN') {
      plan.status = 'ESCALATED';
    }
    plan.updatedAt = now;

    saveDb(db);
    return { plan, review };
  },

  /**
   * Guardian academic support summary requiring verified guardian link + consent.
   * Exposes only high-level support status; never exposes staff notes or counselling data.
   */
  getParentInterventionSummary(guardianActor: InterventionActor, studentRegNo: string) {
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const targetReg = studentRegNo.trim().toUpperCase();

    const linkedList = (guardianActor.guardianStudentRegNos || []).map((r) =>
      r.trim().toUpperCase()
    );
    const isLinked = linkedList.includes(targetReg);
    if (!isLinked || !guardianActor.guardianConsentVerified) {
      throw new InterventionError(
        403,
        'Guardian access requires a verified parent/guardian link and active student/institutional consent.'
      );
    }

    const plans = cs.interventionPlans!.filter((p) => p.studentRegNo.toUpperCase() === targetReg);
    const activities = cs.interventionActivities!.filter(
      (a) => a.studentRegNo.toUpperCase() === targetReg
    );

    return {
      studentRegNo: targetReg,
      studentName: resolveStudent(db, targetReg).studentName,
      activeSupportPlanCount: plans.filter((p) => p.status === 'ACTIVE').length,
      plans: plans.map((p) => ({
        id: p.id,
        title: p.title,
        academicGoal: p.academicGoal,
        targetDate: p.targetDate,
        status: p.status,
      })),
      pendingActivitiesCount: activities.filter((a) => a.status === 'PENDING').length,
      completedActivitiesCount: activities.filter(
        (a) => a.status === 'COMPLETED' || a.status === 'VERIFIED'
      ).length,
    };
  },
};
