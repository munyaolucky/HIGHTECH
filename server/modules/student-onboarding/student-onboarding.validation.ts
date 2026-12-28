export interface StudentProfileValidationInput {
  firstName?: unknown;
  middleName?: unknown;
  lastName?: unknown;
  phoneNumber?: unknown;
  dateOfBirth?: unknown;
  gender?: unknown;
  nationality?: unknown;
  nationalIdOrPassport?: unknown;
  county?: unknown;
  town?: unknown;
  postalAddress?: unknown;
  residentialAddress?: unknown;
  emergencyContactName?: unknown;
  emergencyContactRelationship?: unknown;
  emergencyContactPhone?: unknown;
}

export interface NormalizedStudentProfilePatch {
  firstName: string;
  middleName?: string;
  lastName: string;
  phoneNumber: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY' | '';
  nationality: string;
  nationalIdOrPassport: string;
  county: string;
  town: string;
  postalAddress: string;
  residentialAddress: string;
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactPhone: string;
}

export const KENYAN_PHONE_RE = /^(?:\+254|254|0)(?:7\d{8}|1\d{8})$/;
const ALLOWED_GENDERS = new Set(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY', '']);

export function normalizeKenyanPhone(raw: string): string {
  const compact = raw.replace(/[\s()-]+/g, '');
  if (!compact) return '';
  if (compact.startsWith('0') && compact.length === 10) {
    return `+254${compact.slice(1)}`;
  }
  if (compact.startsWith('254') && compact.length === 12) {
    return `+${compact}`;
  }
  return compact;
}

export function isValidKenyanPhone(raw: string): boolean {
  const compact = raw.replace(/[\s()-]+/g, '');
  return KENYAN_PHONE_RE.test(compact);
}

export function validateDateOfBirth(raw: string, now = new Date()): string | null {
  const value = raw.trim();
  if (!value) return 'Date of birth is required.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return 'Date of birth must be in YYYY-MM-DD format.';
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return 'Please enter a valid calendar date of birth.';
  }
  if (date.getTime() > now.getTime()) {
    return 'Date of birth cannot be in the future.';
  }
  const minYear = now.getUTCFullYear() - 120;
  if (date.getUTCFullYear() < minYear) {
    return 'Please enter a valid date of birth.';
  }
  return null;
}

function asTrimmed(value: unknown, maxLen = 180): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function validateStudentProfile(
  input: StudentProfileValidationInput,
  options?: { requireAll?: boolean }
): {
  valid: boolean;
  errors: Record<string, string>;
  data: NormalizedStudentProfilePatch;
} {
  const requireAll = options?.requireAll ?? true;
  const errors: Record<string, string> = {};

  const genderRaw = asTrimmed(input.gender, 32).toUpperCase();
  const gender = (ALLOWED_GENDERS.has(genderRaw) ? genderRaw : '') as NormalizedStudentProfilePatch['gender'];

  const data: NormalizedStudentProfilePatch = {
    firstName: asTrimmed(input.firstName, 80),
    middleName: asTrimmed(input.middleName, 80) || undefined,
    lastName: asTrimmed(input.lastName, 80),
    phoneNumber: normalizeKenyanPhone(asTrimmed(input.phoneNumber, 32)),
    dateOfBirth: asTrimmed(input.dateOfBirth, 16),
    gender,
    nationality: asTrimmed(input.nationality, 80),
    nationalIdOrPassport: asTrimmed(input.nationalIdOrPassport, 40),
    county: asTrimmed(input.county, 80),
    town: asTrimmed(input.town, 80),
    postalAddress: asTrimmed(input.postalAddress, 160),
    residentialAddress: asTrimmed(input.residentialAddress, 220),
    emergencyContactName: asTrimmed(input.emergencyContactName, 120),
    emergencyContactRelationship: asTrimmed(input.emergencyContactRelationship, 60),
    emergencyContactPhone: normalizeKenyanPhone(asTrimmed(input.emergencyContactPhone, 32)),
  };

  if (requireAll || data.firstName) {
    if (!data.firstName || data.firstName.length < 2) {
      errors.firstName = 'First name is required.';
    }
  }
  if (requireAll || data.lastName) {
    if (!data.lastName || data.lastName.length < 2) {
      errors.lastName = 'Last name is required.';
    }
  }
  if (requireAll || data.phoneNumber) {
    if (!data.phoneNumber) {
      errors.phoneNumber = 'Phone number is required.';
    } else if (!isValidKenyanPhone(data.phoneNumber)) {
      errors.phoneNumber = 'Enter a valid Kenyan phone number (e.g. 0712345678 or +254712345678).';
    }
  }
  if (requireAll || data.dateOfBirth) {
    const dobErr = validateDateOfBirth(data.dateOfBirth);
    if (dobErr) errors.dateOfBirth = dobErr;
  }
  if (requireAll && !data.gender) {
    errors.gender = 'Please select your gender.';
  }
  if (requireAll && !data.nationality) {
    errors.nationality = 'Nationality is required.';
  }
  if (requireAll && (!data.nationalIdOrPassport || data.nationalIdOrPassport.length < 5)) {
    errors.nationalIdOrPassport = 'National ID or Passport number is required.';
  }
  if (requireAll && !data.county) {
    errors.county = 'County / region is required.';
  }
  if (requireAll && !data.town) {
    errors.town = 'Town / city is required.';
  }
  if (requireAll && !data.residentialAddress) {
    errors.residentialAddress = 'Current residential address is required.';
  }
  if (requireAll && !data.emergencyContactName) {
    errors.emergencyContactName = 'Emergency contact full name is required.';
  }
  if (requireAll && !data.emergencyContactRelationship) {
    errors.emergencyContactRelationship = 'Emergency contact relationship is required.';
  }
  if (requireAll || data.emergencyContactPhone) {
    if (!data.emergencyContactPhone) {
      errors.emergencyContactPhone = 'Emergency contact phone number is required.';
    } else if (!isValidKenyanPhone(data.emergencyContactPhone)) {
      errors.emergencyContactPhone =
        'Enter a valid Kenyan emergency contact phone number (e.g. 0712345678 or +254712345678).';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data,
  };
}
