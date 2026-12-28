import type {
  StudentOnboardingProfile,
  StudentProfileCompletionResult,
} from './student-onboarding.types.ts';

const REQUIRED_PROFILE_FIELDS: Array<{ key: keyof StudentOnboardingProfile; label: string }> = [
  { key: 'firstName', label: 'First name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'phoneNumber', label: 'Phone number' },
  { key: 'dateOfBirth', label: 'Date of birth' },
  { key: 'gender', label: 'Gender' },
  { key: 'nationality', label: 'Nationality' },
  { key: 'nationalIdOrPassport', label: 'National ID / Passport' },
  { key: 'county', label: 'County / region' },
  { key: 'town', label: 'Town / city' },
  { key: 'residentialAddress', label: 'Residential address' },
  { key: 'emergencyContactName', label: 'Emergency contact name' },
  { key: 'emergencyContactRelationship', label: 'Emergency contact relationship' },
  { key: 'emergencyContactPhone', label: 'Emergency contact phone' },
];

export function calculateStudentProfileCompletion(
  profile: Partial<StudentOnboardingProfile> | null | undefined
): StudentProfileCompletionResult {
  const missingFields: string[] = [];
  let completedFields = 0;

  for (const field of REQUIRED_PROFILE_FIELDS) {
    const val = profile?.[field.key];
    if (typeof val === 'string' && val.trim().length > 0) {
      completedFields += 1;
    } else {
      missingFields.push(field.label);
    }
  }

  const totalFields = REQUIRED_PROFILE_FIELDS.length;
  const percentage = totalFields === 0 ? 0 : Math.round((completedFields / totalFields) * 100);

  return {
    percentage,
    completedFields,
    totalFields,
    missingFields,
    isReadyToSubmit: missingFields.length === 0,
  };
}
