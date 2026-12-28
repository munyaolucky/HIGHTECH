import type { RegistrationLifecycleStatus } from './admissions.types.ts';

const ALLOWED_REGISTRATION_TRANSITIONS: Record<
  RegistrationLifecycleStatus,
  readonly RegistrationLifecycleStatus[]
> = {
  ALLOCATED: ['PORTAL_PENDING', 'CANCELLED'],
  PORTAL_PENDING: ['PORTAL_PENDING', 'PORTAL_ACTIVE', 'CANCELLED'],
  PORTAL_ACTIVE: ['ENROLLED', 'PORTAL_PENDING', 'CANCELLED'],
  ENROLLED: [],
  CANCELLED: [],
};

export function canTransitionRegistrationStatus(
  from: RegistrationLifecycleStatus,
  to: RegistrationLifecycleStatus
): boolean {
  return ALLOWED_REGISTRATION_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidRegistrationTransition(
  from: RegistrationLifecycleStatus,
  to: RegistrationLifecycleStatus
): void {
  if (!canTransitionRegistrationStatus(from, to)) {
    throw new Error(`Invalid registration status transition from ${from} to ${to}.`);
  }
}

export function normalizeCampusCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleaned || cleaned.length < 2 || cleaned.length > 8) {
    throw new Error('Campus code must be 2 to 8 alphanumeric characters.');
  }
  return cleaned;
}

export function validateRegistrationYear(year: number): number {
  if (!Number.isInteger(year) || year < 2000 || year > 2200) {
    throw new Error('Registration year must be a valid year between 2000 and 2200.');
  }
  return year;
}

export function validateEmailAddress(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Please provide a valid email address.');
  }
  return normalized;
}
