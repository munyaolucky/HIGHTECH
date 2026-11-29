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
  email?: string;
  registrationNumber?: string;
  permissions?: string[];
  guardianStudentRegNos?: string[];
  guardianConsentVerified?: boolean;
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
  const stu = db.studentAccounts.find((s) => s.registrationNumber.toUpperCase() === norm);
  const prog = db.certificationState.progressions.find(
    (p) => p.studentRegNo.toUpperCase() === norm
  );
  return {
    studentRegNo: norm,
    studentName: stu?.fullName || prog?.studentName || norm,
    departmentId: 'cdept-ict',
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
    actor: InterventionActor,
    input: {
      studentRegNo: string;
      unitCode: string;
      reasonCategory: AcademicReferralRecord['reasonCategory'];
      summary: string;
      alertId?: string;
      [key: string]: unknown;
    }
  ): AcademicReferralRecord {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const stu = resolveStudent(db, input.studentRegNo || '');
    const summary = (input.summary || '').trim();
    const unitCode = (input.unitCode || '').trim().toUpperCase();
    if (!stu.studentRegNo || !unitCode || summary.length < 10) {
      throw new InterventionError(
        400,
        'studentRegNo, unitCode, and a summary of at least 10 characters are required.'
      );
    }

    const now = new Date().toISOString();
    const seq = cs.academicReferrals!.length + 1;
    const referral: AcademicReferralRecord = {
      id: `aref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      referralRef: `REF-2026-${String(seq).padStart(4, '0')}`,
      studentRegNo: stu.studentRegNo,
      studentName: stu.studentName,
      departmentId: stu.departmentId,
      unitCode,
      reasonCategory: input.reasonCategory || 'ASSESSMENT_FAILURE',
      summary,
      referredById: actor.id,
      referredByName: actor.fullName,
      assignedHodId: null,
      assignedAdvisorId: null,
      assignedAdvisorName: null,
      status: 'SUBMITTED',
      decisionNote: null,
      createdAt: now,
      updatedAt: now,
    };
    cs.academicReferrals!.unshift(referral);

    if (input.alertId) {
      const alert = cs.academicWarningAlerts!.find((a) => a.id === input.alertId);
      if (alert) {
        alert.status = 'REFERRED';
        alert.referralId = referral.id;
        alert.updatedAt = now;
      }
    }

    saveDb(db);
    return referral;
  },

  reviewReferral(
    actor: InterventionActor,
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
    const ref = cs.academicReferrals!.find((r) => r.id === referralId);
    if (!ref) {
      throw new InterventionError(404, 'Academic referral not found.');
    }

    const now = new Date().toISOString();
    ref.status = input.status;
    ref.assignedHodId = actor.id;
    if (input.assignedAdvisorId) ref.assignedAdvisorId = input.assignedAdvisorId;
    if (input.assignedAdvisorName) ref.assignedAdvisorName = input.assignedAdvisorName;
    if (input.decisionNote) ref.decisionNote = input.decisionNote.trim();
    ref.updatedAt = now;
    saveDb(db);
    return ref;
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
