import type {
  EnrolmentReadinessBlocker,
  EnrolmentReadinessInput,
  EnrolmentReadinessResult,
} from './student-enrolment.types.ts';

export const REQUIRED_ENROLMENT_DOCUMENT_GROUPS: Array<{
  label: string;
  acceptedTypes: readonly string[];
}> = [
  { label: 'National ID / Passport', acceptedTypes: ['NATIONAL_ID'] },
  { label: 'Passport Photograph', acceptedTypes: ['PASSPORT_PHOTO'] },
  {
    label: 'KCSE / Academic Certificate',
    acceptedTypes: ['ACADEMIC_CERTIFICATE', 'KCSE_RESULT'],
  },
];

/**
 * Evaluates whether a student registration is ready for Admissions verification
 * and final Registrar enrolment approval.
 *
 * Important rule: OPTIONAL documents NEVER block approval.
 */
export function evaluateEnrolmentReadiness(
  input: EnrolmentReadinessInput
): EnrolmentReadinessResult {
  const blockers: EnrolmentReadinessBlocker[] = [];

  if (input.registrationStatus === 'CANCELLED') {
    blockers.push({
      code: 'REGISTRATION_CANCELLED',
      message: 'This registration record has been cancelled.',
    });
  }

  if (
    input.registrationStatus !== 'PORTAL_ACTIVE' &&
    input.registrationStatus !== 'ENROLLED'
  ) {
    blockers.push({
      code: 'PORTAL_NOT_ACTIVATED',
      message: 'Student has not activated their portal account yet.',
    });
  }

  if (!input.hasProgramme || !input.hasIntake) {
    blockers.push({
      code: 'MISSING_PROGRAMME_OR_INTAKE',
      message: 'Programme and intake must be assigned before enrolment.',
    });
  }

  if (!input.profileSubmitted) {
    blockers.push({
      code: 'PROFILE_NOT_SUBMITTED',
      message: 'Student onboarding profile has not been submitted.',
    });
  }

  let requiredDocumentsVerified = 0;

  for (const group of REQUIRED_ENROLMENT_DOCUMENT_GROUPS) {
    const matches = input.documents.filter((doc) =>
      group.acceptedTypes.includes(doc.documentType.toUpperCase())
    );
    if (matches.length === 0) {
      blockers.push({
        code: 'REQUIRED_DOCUMENT_MISSING',
        message: `Required document missing: ${group.label}.`,
      });
      continue;
    }
    const isVerified = matches.some((doc) => doc.status.toUpperCase() === 'VERIFIED');
    if (isVerified) {
      requiredDocumentsVerified += 1;
    } else {
      blockers.push({
        code: 'REQUIRED_DOCUMENT_NOT_VERIFIED',
        message: `Required document not yet verified: ${group.label}.`,
      });
    }
  }

  const admissionsBlockers = blockers.filter((b) => b.code !== 'ADMISSIONS_NOT_VERIFIED');
  const readyForAdmissionsVerification = admissionsBlockers.length === 0;

  if (!input.admissionsVerified) {
    blockers.push({
      code: 'ADMISSIONS_NOT_VERIFIED',
      message: 'Admissions verification must be completed before Registrar approval.',
    });
  }

  return {
    readyForAdmissionsVerification,
    readyForRegistrarApproval: blockers.length === 0,
    requiredDocumentsTotal: REQUIRED_ENROLMENT_DOCUMENT_GROUPS.length,
    requiredDocumentsVerified,
    blockers,
  };
}
