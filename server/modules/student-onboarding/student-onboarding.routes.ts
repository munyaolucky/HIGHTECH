import { Router } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import {
  findRegistrationRecordForStudent,
  updateRegistrationMetadata,
} from '../admissions/registration-lifecycle.service.ts';
import { calculateStudentProfileCompletion } from './student-onboarding-completion.ts';
import type { StudentOnboardingProfile } from './student-onboarding.types.ts';
import { validateStudentProfile } from './student-onboarding.validation.ts';

const router = Router();

interface OnboardingProfileStoreExt {
  studentOnboardingProfiles?: Record<string, StudentOnboardingProfile>;
  admissionOnboardingDocs?: Array<{
    applicationId?: string;
    studentId?: string | null;
    studentRegNo?: string | null;
    documentType: string;
    status: string;
  }>;
}

function getStoreExt() {
  const store = getDb() as ReturnType<typeof getDb> & OnboardingProfileStoreExt;
  if (!store.studentOnboardingProfiles || typeof store.studentOnboardingProfiles !== 'object') {
    store.studentOnboardingProfiles = {};
  }
  return store as ReturnType<typeof getDb> & {
    studentOnboardingProfiles: Record<string, StudentOnboardingProfile>;
    admissionOnboardingDocs?: Array<{
      applicationId?: string;
      studentId?: string | null;
      studentRegNo?: string | null;
      documentType: string;
      status: string;
    }>;
  };
}

export function getStudentOnboardingProfileByKey(
  key: string,
  defaults: { email: string; fullName: string; registrationNumber: string | null }
): StudentOnboardingProfile {
  const store = getStoreExt();
  const existing = store.studentOnboardingProfiles[key];
  if (existing) {
    return {
      ...existing,
      email: defaults.email,
      registrationNumber: defaults.registrationNumber ?? existing.registrationNumber,
    };
  }

  const parts = defaults.fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? '';
  const lastName = parts.length > 1 ? parts[parts.length - 1] : '';
  const middleName = parts.length > 2 ? parts.slice(1, -1).join(' ') : undefined;

  return {
    firstName,
    middleName,
    lastName,
    email: defaults.email,
    registrationNumber: defaults.registrationNumber,
    phoneNumber: '',
    dateOfBirth: '',
    gender: '',
    nationality: 'Kenyan',
    nationalIdOrPassport: '',
    county: '',
    town: '',
    postalAddress: '',
    residentialAddress: '',
    emergencyContactName: '',
    emergencyContactRelationship: '',
    emergencyContactPhone: '',
    submissionStatus: 'DRAFT',
    correctionReason: null,
    submittedAt: null,
    verifiedAt: null,
    updatedAt: new Date().toISOString(),
  };
}

export function updateStudentOnboardingStatus(
  key: string,
  patch: Partial<Pick<StudentOnboardingProfile, 'submissionStatus' | 'correctionReason' | 'verifiedAt'>>
): void {
  const store = getStoreExt();
  const existing = store.studentOnboardingProfiles[key];
  if (!existing) return;
  Object.assign(existing, patch, { updatedAt: new Date().toISOString() });
  saveDb(store);
}

function getStudentDocsSummary(identity: {
  userId: string;
  registrationNumber: string | null;
  applicationId?: string | null;
}) {
  const store = getStoreExt();
  const allDocs = Array.isArray(store.admissionOnboardingDocs) ? store.admissionOnboardingDocs : [];
  const mine = allDocs.filter(
    (d) =>
      (identity.applicationId && d.applicationId === identity.applicationId) ||
      (identity.userId && d.studentId === identity.userId) ||
      (identity.registrationNumber &&
        d.studentRegNo?.toUpperCase() === identity.registrationNumber.toUpperCase())
  );

  const requiredTypes = ['NATIONAL_ID', 'PASSPORT_PHOTO', 'ACADEMIC_CERTIFICATE'];
  const docStatuses = requiredTypes.map((type) => {
    const match = mine.find(
      (d) =>
        d.documentType === type ||
        (type === 'ACADEMIC_CERTIFICATE' && d.documentType === 'KCSE_RESULT')
    );
    return {
      type,
      status: match?.status ?? 'MISSING',
    };
  });

  return {
    uploadedCount: mine.length,
    requiredTotal: requiredTypes.length,
    requiredVerified: docStatuses.filter((d) => d.status === 'VERIFIED').length,
    hasCorrectionsRequested: mine.some((d) => d.status === 'CHANGES_REQUESTED'),
    hasMissingRequired: docStatuses.some((d) => d.status === 'MISSING'),
    required: docStatuses,
  };
}

function resolveProfileKey(portalUser: Express.Request['portalUser']): string {
  return portalUser?.uid || String(portalUser?.pgUserId ?? '');
}

router.get('/me', requirePortalAuth, (req, res) => {
  const user = req.portalUser!;
  const key = resolveProfileKey(user);
  const regRecord = findRegistrationRecordForStudent({
    userId: user.uid,
    email: user.email,
    registrationNumber: user.registrationNumber,
  });

  const profile = getStudentOnboardingProfileByKey(key, {
    email: user.email,
    fullName: user.fullName,
    registrationNumber: regRecord?.registrationNumber ?? user.registrationNumber,
  });

  if (regRecord?.status === 'ENROLLED' && profile.submissionStatus !== 'ENROLLED') {
    profile.submissionStatus = 'ENROLLED';
  }

  const completion = calculateStudentProfileCompletion(profile);
  const documents = getStudentDocsSummary({
    userId: user.uid,
    registrationNumber: profile.registrationNumber,
    applicationId: regRecord?.applicationId ?? null,
  });

  res.json({
    success: true,
    data: {
      profile,
      summary: {
        completion,
        documents,
        registrationStatus: regRecord?.status ?? null,
        registrationNumber: profile.registrationNumber,
        programmeName: regRecord?.programmeName ?? null,
        intakeName: regRecord?.intakeName ?? null,
        campusName: regRecord?.campusName ?? null,
        isEditable:
          profile.submissionStatus === 'DRAFT' ||
          profile.submissionStatus === 'CORRECTION_REQUESTED',
      },
    },
  });
});

router.put('/me/profile', requirePortalAuth, (req, res) => {
  const user = req.portalUser!;
  const key = resolveProfileKey(user);
  const regRecord = findRegistrationRecordForStudent({
    userId: user.uid,
    email: user.email,
    registrationNumber: user.registrationNumber,
  });

  const current = getStudentOnboardingProfileByKey(key, {
    email: user.email,
    fullName: user.fullName,
    registrationNumber: regRecord?.registrationNumber ?? user.registrationNumber,
  });

  if (
    current.submissionStatus !== 'DRAFT' &&
    current.submissionStatus !== 'CORRECTION_REQUESTED'
  ) {
    res.status(409).json({
      success: false,
      error:
        'Your profile is locked after submission. Contact Admissions if you need to make a correction.',
    });
    return;
  }

  const validation = validateStudentProfile(req.body ?? {}, { requireAll: false });
  if (!validation.valid) {
    res.status(400).json({
      success: false,
      error: 'Please check the highlighted profile fields.',
      errors: validation.errors,
    });
    return;
  }

  const updated: StudentOnboardingProfile = {
    ...current,
    ...validation.data,
    // Strictly preserve server-authoritative email & registration number
    email: user.email,
    registrationNumber: regRecord?.registrationNumber ?? user.registrationNumber,
    updatedAt: new Date().toISOString(),
  };

  const store = getStoreExt();
  store.studentOnboardingProfiles[key] = updated;
  saveDb(store);

  res.json({
    success: true,
    data: {
      profile: updated,
      completion: calculateStudentProfileCompletion(updated),
    },
  });
});

router.post('/me/submit', requirePortalAuth, (req, res) => {
  const user = req.portalUser!;
  const key = resolveProfileKey(user);
  const regRecord = findRegistrationRecordForStudent({
    userId: user.uid,
    email: user.email,
    registrationNumber: user.registrationNumber,
  });

  const current = getStudentOnboardingProfileByKey(key, {
    email: user.email,
    fullName: user.fullName,
    registrationNumber: regRecord?.registrationNumber ?? user.registrationNumber,
  });

  if (
    current.submissionStatus !== 'DRAFT' &&
    current.submissionStatus !== 'CORRECTION_REQUESTED'
  ) {
    res.status(409).json({
      success: false,
      error: 'Your onboarding profile has already been submitted.',
    });
    return;
  }

  const validation = validateStudentProfile(current, { requireAll: true });
  const completion = calculateStudentProfileCompletion(current);
  if (!validation.valid || !completion.isReadyToSubmit) {
    res.status(400).json({
      success: false,
      error: 'Please complete all required personal, address, and emergency contact details before submitting.',
      errors: validation.errors,
      missingFields: completion.missingFields,
    });
    return;
  }

  const docs = getStudentDocsSummary({
    userId: user.uid,
    registrationNumber: current.registrationNumber,
    applicationId: regRecord?.applicationId ?? null,
  });

  if (docs.hasCorrectionsRequested) {
    res.status(409).json({
      success: false,
      error: 'Please upload the requested document corrections before submitting your onboarding profile.',
    });
    return;
  }

  const now = new Date().toISOString();
  const submitted: StudentOnboardingProfile = {
    ...current,
    submissionStatus: 'SUBMITTED',
    correctionReason: null,
    submittedAt: now,
    updatedAt: now,
  };

  const store = getStoreExt();
  store.studentOnboardingProfiles[key] = submitted;
  if (regRecord) {
    updateRegistrationMetadata(
      regRecord.id,
      {
        studentUserId: user.uid,
        profileSubmittedAt: now,
        returnReason: null,
      },
      {
        action: 'PROFILE_SUBMITTED',
        actor: { id: user.uid, name: user.fullName, role: 'STUDENT' },
        reason: 'Student submitted onboarding profile for Admissions verification.',
      }
    );
  }
  saveDb(store);

  res.json({
    success: true,
    data: {
      profile: submitted,
      completion,
    },
  });
});

export default router;
