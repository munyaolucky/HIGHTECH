import { Router } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requireAuth, requirePermission, requirePortalAuth } from '../../middleware/auth.ts';
import { notifyAdmissionDocumentReview } from '../admissions/admission-notifications.service.ts';
import {
  findRegistrationRecordForStudent,
  getRegistrationRecordById,
  listRegistrationRecords,
  transitionRegistrationStatus,
  updateRegistrationMetadata,
} from '../admissions/registration-lifecycle.service.ts';
import { hasStaffPermission, STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { updateStudentOnboardingStatus } from '../student-onboarding/student-onboarding.routes.ts';
import { evaluateEnrolmentReadiness } from './enrolment-readiness.service.ts';
import type { RegistrarEnrolmentDecision } from './student-enrolment.types.ts';

const router = Router();

interface EnrolmentStoreExt {
  admissionOnboardingDocs?: Array<{
    applicationId?: string;
    studentId?: string | null;
    studentRegNo?: string | null;
    documentType: string;
    status: string;
  }>;
  admissionApplications?: Array<{
    id: string;
    status: string;
    generatedStudentRegNo?: string | null;
    updatedAt?: string;
  }>;
}

function getDocsForRegistration(record: {
  applicationId: string;
  studentUserId: string | null;
  registrationNumber: string;
}) {
  const store = getDb() as ReturnType<typeof getDb> & EnrolmentStoreExt;
  const docs = Array.isArray(store.admissionOnboardingDocs) ? store.admissionOnboardingDocs : [];
  return docs
    .filter(
      (d) =>
        d.applicationId === record.applicationId ||
        (record.studentUserId && d.studentId === record.studentUserId) ||
        d.studentRegNo?.toUpperCase() === record.registrationNumber.toUpperCase()
    )
    .map((d) => ({
      documentType: d.documentType,
      required: ['NATIONAL_ID', 'PASSPORT_PHOTO', 'ACADEMIC_CERTIFICATE', 'KCSE_RESULT'].includes(
        d.documentType.toUpperCase()
      ),
      status: d.status,
    }));
}

function enrichRegistration(record: NonNullable<ReturnType<typeof getRegistrationRecordById>>) {
  const docs = getDocsForRegistration(record);
  const readiness = evaluateEnrolmentReadiness({
    registrationStatus: record.status,
    profileSubmitted: Boolean(record.profileSubmittedAt),
    admissionsVerified: Boolean(record.admissionsVerifiedAt),
    hasProgramme: Boolean(record.programmeId && record.programmeName),
    hasIntake: Boolean(record.intakeId && record.intakeName),
    documents: docs,
  });
  return {
    ...record,
    documents: docs,
    readiness,
  };
}

// ============================================================================
// Admissions Verification Queue
// ============================================================================

router.get(
  '/admissions/queue',
  requireAuth,
  requirePermission(
    STAFF_PERMISSIONS.ADMISSIONS_VERIFICATION_VIEW,
    STAFF_PERMISSIONS.ADMISSIONS_MANAGE
  ),
  (_req, res) => {
    const records = listRegistrationRecords({
      status: ['ALLOCATED', 'PORTAL_PENDING', 'PORTAL_ACTIVE'],
    }).map(enrichRegistration);
    res.json({ success: true, data: records });
  }
);

router.get(
  '/admissions/:registrationId',
  requireAuth,
  requirePermission(
    STAFF_PERMISSIONS.ADMISSIONS_VERIFICATION_VIEW,
    STAFF_PERMISSIONS.ADMISSIONS_MANAGE
  ),
  (req, res) => {
    const record = getRegistrationRecordById(String(req.params.registrationId));
    if (!record) {
      res.status(404).json({ success: false, error: 'Registration record not found.' });
      return;
    }
    res.json({ success: true, data: enrichRegistration(record) });
  }
);

router.post(
  '/admissions/:registrationId/verify',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_PROFILE_VERIFY, STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const record = getRegistrationRecordById(String(req.params.registrationId));
    if (!record) {
      res.status(404).json({ success: false, error: 'Registration record not found.' });
      return;
    }
    const enriched = enrichRegistration(record);
    if (!enriched.readiness.readyForAdmissionsVerification) {
      res.status(409).json({
        success: false,
        error: 'This student is not ready for Admissions verification yet.',
        blockers: enriched.readiness.blockers.filter((b) => b.code !== 'ADMISSIONS_NOT_VERIFIED'),
      });
      return;
    }

    const now = new Date().toISOString();
    const updated = updateRegistrationMetadata(
      record.id,
      {
        admissionsVerifiedAt: now,
        admissionsVerifiedBy: req.staffUser!.id,
        admissionsVerifiedByName: req.staffUser!.fullName,
        returnReason: null,
      },
      {
        action: 'ADMISSIONS_VERIFIED',
        actor: {
          id: req.staffUser!.id,
          name: req.staffUser!.fullName,
          role: req.staffUser!.role,
        },
        reason: typeof req.body?.note === 'string' ? req.body.note.trim() : null,
      }
    );

    if (record.studentUserId) {
      updateStudentOnboardingStatus(record.studentUserId, {
        submissionStatus: 'VERIFIED',
        correctionReason: null,
        verifiedAt: now,
      });
    }

    res.json({ success: true, data: enrichRegistration(updated) });
  }
);

router.post(
  '/admissions/:registrationId/correction',
  requireAuth,
  requirePermission(
    STAFF_PERMISSIONS.ADMISSIONS_CORRECTION_REQUEST,
    STAFF_PERMISSIONS.ADMISSIONS_MANAGE
  ),
  (req, res) => {
    const reason = String(req.body?.reason ?? '').trim();
    if (reason.length < 5) {
      res.status(400).json({
        success: false,
        error: 'Please provide a clear correction reason (at least 5 characters).',
      });
      return;
    }
    const record = getRegistrationRecordById(String(req.params.registrationId));
    if (!record) {
      res.status(404).json({ success: false, error: 'Registration record not found.' });
      return;
    }

    const updated = updateRegistrationMetadata(
      record.id,
      {
        admissionsVerifiedAt: null,
        admissionsVerifiedBy: null,
        admissionsVerifiedByName: null,
        profileSubmittedAt: null,
        returnReason: reason,
      },
      {
        action: 'CORRECTION_REQUESTED',
        actor: {
          id: req.staffUser!.id,
          name: req.staffUser!.fullName,
          role: req.staffUser!.role,
        },
        reason,
      }
    );

    if (record.studentUserId) {
      updateStudentOnboardingStatus(record.studentUserId, {
        submissionStatus: 'CORRECTION_REQUESTED',
        correctionReason: reason,
      });
    }
    const numericCorrectionUserId =
      record.studentUserId && /^\d+$/.test(record.studentUserId)
        ? Number(record.studentUserId)
        : undefined;
    void notifyAdmissionDocumentReview({
      studentUserId: numericCorrectionUserId,
      studentEmail: record.studentEmail,
      applicationId: record.applicationId,
      documentId: record.id,
      documentTitle: 'Onboarding Profile',
      registrationNumber: record.registrationNumber,
      action: 'CHANGES_REQUESTED',
      comment: reason,
      reviewerName: req.staffUser!.fullName,
    });

    res.json({ success: true, data: enrichRegistration(updated) });
  }
);

// ============================================================================
// Registrar Final Enrolment Queue (Decision-Specific RBAC Enforcement)
// ============================================================================

const DECISION_PERMISSION_MAP: Record<RegistrarEnrolmentDecision, string> = {
  APPROVE: STAFF_PERMISSIONS.REGISTRAR_ENROLMENT_APPROVE,
  RETURN: STAFF_PERMISSIONS.REGISTRAR_ENROLMENT_RETURN,
  CANCEL: STAFF_PERMISSIONS.REGISTRAR_ENROLMENT_CANCEL,
};

router.get(
  '/registrar/queue',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.REGISTRAR_ENROLMENT_VIEW),
  (_req, res) => {
    const records = listRegistrationRecords({
      status: ['PORTAL_ACTIVE', 'ENROLLED'],
    }).map(enrichRegistration);
    res.json({ success: true, data: records });
  }
);

router.post('/registrar/:registrationId/decision', requireAuth, (req, res) => {
  const decision = String(req.body?.decision ?? '').trim().toUpperCase() as RegistrarEnrolmentDecision;
  if (decision !== 'APPROVE' && decision !== 'RETURN' && decision !== 'CANCEL') {
    res.status(400).json({
      success: false,
      error: 'Decision must be APPROVE, RETURN, or CANCEL.',
    });
    return;
  }

  // Enforce decision-specific RBAC permission on the server
  const requiredPermission = DECISION_PERMISSION_MAP[decision];
  if (!hasStaffPermission(req.staffUser!.permissions, requiredPermission)) {
    res.status(403).json({
      success: false,
      error: `Access denied: requires ${requiredPermission} permission.`,
    });
    return;
  }

  const record = getRegistrationRecordById(String(req.params.registrationId));
  if (!record) {
    res.status(404).json({ success: false, error: 'Registration record not found.' });
    return;
  }

  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  const actor = {
    id: req.staffUser!.id,
    name: req.staffUser!.fullName,
    role: req.staffUser!.role,
  };

  if (decision === 'APPROVE') {
    // Idempotent if already enrolled
    if (record.status === 'ENROLLED') {
      res.json({ success: true, data: enrichRegistration(record), idempotent: true });
      return;
    }

    const enriched = enrichRegistration(record);
    if (!enriched.readiness.readyForRegistrarApproval) {
      res.status(409).json({
        success: false,
        error: 'Cannot enrol student until all readiness requirements are met.',
        blockers: enriched.readiness.blockers,
      });
      return;
    }

    const updated = transitionRegistrationStatus(record.id, 'ENROLLED', actor, {
      action: 'REGISTRAR_ENROLMENT_APPROVED',
      reason: reason || 'Approved for official enrolment by the Academic Registrar.',
    });

    // Update linked admission application status if present in local store
    const store = getDb() as ReturnType<typeof getDb> & EnrolmentStoreExt;
    const app = store.admissionApplications?.find((a) => a.id === record.applicationId);
    if (app) {
      app.status = 'REGISTERED';
      app.generatedStudentRegNo = record.registrationNumber;
      app.updatedAt = new Date().toISOString();
      saveDb(store);
    }

    if (record.studentUserId) {
      updateStudentOnboardingStatus(record.studentUserId, {
        submissionStatus: 'ENROLLED',
        correctionReason: null,
      });
    }
    const numericEnrolUserId =
      record.studentUserId && /^\d+$/.test(record.studentUserId)
        ? Number(record.studentUserId)
        : undefined;
    void notifyAdmissionDocumentReview({
      studentUserId: numericEnrolUserId,
      studentEmail: record.studentEmail,
      applicationId: record.applicationId,
      documentId: record.id,
      documentTitle: 'Official Enrolment',
      registrationNumber: record.registrationNumber,
      action: 'APPROVED',
      comment: `Officially enrolled under ${record.registrationNumber}.`,
      reviewerName: actor.name,
    });

    res.json({ success: true, data: enrichRegistration(updated) });
    return;
  }

  if (reason.length < 5) {
    res.status(400).json({
      success: false,
      error: `Please provide a reason for ${decision.toLowerCase()}ing this enrolment record.`,
    });
    return;
  }

  if (decision === 'RETURN') {
    if (record.status === 'ENROLLED' || record.status === 'CANCELLED') {
      res.status(409).json({
        success: false,
        error: `Cannot return a registration that is already ${record.status}.`,
      });
      return;
    }

    const updated = updateRegistrationMetadata(
      record.id,
      {
        admissionsVerifiedAt: null,
        admissionsVerifiedBy: null,
        admissionsVerifiedByName: null,
        profileSubmittedAt: null,
        returnReason: reason,
      },
      {
        action: 'REGISTRAR_RETURNED_FOR_CORRECTION',
        actor,
        reason,
      }
    );

    if (record.studentUserId) {
      updateStudentOnboardingStatus(record.studentUserId, {
        submissionStatus: 'CORRECTION_REQUESTED',
        correctionReason: reason,
      });
    }

    res.json({ success: true, data: enrichRegistration(updated) });
    return;
  }

  // CANCEL
  if (record.status === 'ENROLLED' || record.status === 'CANCELLED') {
    res.status(409).json({
      success: false,
      error: `Cannot cancel a registration that is already ${record.status}.`,
    });
    return;
  }

  const updated = transitionRegistrationStatus(record.id, 'CANCELLED', actor, {
    action: 'REGISTRAR_CANCELLED_REGISTRATION',
    reason,
  });

  if (record.studentUserId) {
    updateStudentOnboardingStatus(record.studentUserId, {
      submissionStatus: 'CANCELLED',
      correctionReason: reason,
    });
  }

  res.json({ success: true, data: enrichRegistration(updated) });
});

// ============================================================================
// Student-safe admission & enrolment status (internal staff notes stripped)
// ============================================================================

export const studentAdmissionsStatusRouter = Router();

studentAdmissionsStatusRouter.get('/me', requirePortalAuth, (req, res) => {
  const user = req.portalUser!;
  const record = findRegistrationRecordForStudent({
    userId: user.uid,
    email: user.email,
    registrationNumber: user.registrationNumber,
  });

  if (!record) {
    res.json({
      success: true,
      data: {
        hasRegistrationRecord: false,
        status: user.registrationNumber ? 'ENROLLED' : 'PENDING',
        registrationNumber: user.registrationNumber,
        isOfficiallyEnrolled: Boolean(user.registrationNumber),
        milestones: [],
        studentSafeNotice: null,
      },
    });
    return;
  }

  const enriched = enrichRegistration(record);
  const milestones = [
    {
      key: 'ALLOCATED',
      label: 'Registration Number Allocated',
      completed: Boolean(record.allocatedAt),
      date: record.allocatedAt,
    },
    {
      key: 'PORTAL_ACTIVE',
      label: 'Student Portal Activated',
      completed: Boolean(record.portalActivatedAt),
      date: record.portalActivatedAt,
    },
    {
      key: 'PROFILE_SUBMITTED',
      label: 'Onboarding Profile Submitted',
      completed: Boolean(record.profileSubmittedAt),
      date: record.profileSubmittedAt,
    },
    {
      key: 'ADMISSIONS_VERIFIED',
      label: 'Admissions Verification Complete',
      completed: Boolean(record.admissionsVerifiedAt),
      date: record.admissionsVerifiedAt,
    },
    {
      key: 'ENROLLED',
      label: 'Officially Enrolled by Registrar',
      completed: record.status === 'ENROLLED',
      date: record.enrolledAt,
    },
  ];

  res.json({
    success: true,
    data: {
      hasRegistrationRecord: true,
      status: record.status,
      registrationNumber: record.registrationNumber,
      programmeName: record.programmeName,
      campusName: record.campusName,
      intakeName: record.intakeName,
      isOfficiallyEnrolled: record.status === 'ENROLLED',
      studentSafeNotice: record.returnReason ?? null,
      requiredDocumentsVerified: enriched.readiness.requiredDocumentsVerified,
      requiredDocumentsTotal: enriched.readiness.requiredDocumentsTotal,
      milestones,
    },
  });
});

export default router;
