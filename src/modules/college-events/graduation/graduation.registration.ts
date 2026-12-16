import { parseCountdownTimestamp } from '../countdown/countdown.engine';
import {
  VALID_GOWN_SIZES,
  type GraduationEvent,
  type GraduationStatus,
} from './graduation.types';

export interface RegistrationSubmissionInput {
  attendanceConfirmed: boolean;
  guestCount: number;
  gownSize?: string | null;
  remarks?: string | null;
}

export interface RegistrationValidationResult {
  valid: boolean;
  errors: string[];
  guestCount: number;
  gownSize: string | null;
}

export function isRegistrationWindowOpen(
  event: Pick<
    GraduationEvent,
    'status' | 'registrationEnabled' | 'registrationOpeningDate' | 'registrationClosingDate'
  >,
  now: Date = new Date()
): { open: boolean; reason?: string } {
  if (event.status === 'CANCELLED') {
    return { open: false, reason: 'This graduation ceremony has been cancelled.' };
  }
  if (event.status === 'COMPLETED' || event.status === 'IN_PROGRESS') {
    return { open: false, reason: 'Registration is closed because the ceremony is already underway or completed.' };
  }
  if (!event.registrationEnabled || event.status !== 'REGISTRATION_OPEN') {
    return { open: false, reason: 'Graduation registration is not currently open.' };
  }
  const nowMs = now.getTime();
  if (event.registrationOpeningDate) {
    const openMs = parseCountdownTimestamp(event.registrationOpeningDate);
    if (Number.isFinite(openMs) && nowMs < openMs) {
      return { open: false, reason: 'The registration window has not opened yet.' };
    }
  }
  if (event.registrationClosingDate) {
    const closeMs = parseCountdownTimestamp(event.registrationClosingDate);
    if (Number.isFinite(closeMs) && nowMs > closeMs) {
      return { open: false, reason: 'The graduation registration deadline has passed.' };
    }
  }
  return { open: true };
}

export function validateGraduationRegistration(
  input: RegistrationSubmissionInput,
  event: Pick<GraduationEvent, 'maximumGuests'>
): RegistrationValidationResult {
  const errors: string[] = [];
  const maxGuests = Math.max(0, Math.min(20, Math.floor(event.maximumGuests ?? 2)));
  const rawGuests = Number(input.guestCount ?? 0);

  if (!Number.isInteger(rawGuests) || rawGuests < 0) {
    errors.push('Guest count must be a non-negative whole number.');
  } else if (rawGuests > maxGuests) {
    errors.push(`Guest count cannot exceed the ceremony limit of ${maxGuests}.`);
  }

  let gownSize: string | null = null;
  if (input.gownSize !== undefined && input.gownSize !== null && String(input.gownSize).trim() !== '') {
    const normalized = String(input.gownSize).trim().toUpperCase();
    if (!(VALID_GOWN_SIZES as readonly string[]).includes(normalized)) {
      errors.push(`Gown size must be one of: ${VALID_GOWN_SIZES.join(', ')}.`);
    } else {
      gownSize = normalized;
    }
  }

  if (input.attendanceConfirmed && !gownSize) {
    errors.push('Please select a gown size when confirming physical attendance.');
  }

  if (input.remarks && input.remarks.length > 600) {
    errors.push('Remarks cannot exceed 600 characters.');
  }

  return {
    valid: errors.length === 0,
    errors,
    guestCount: Number.isInteger(rawGuests) ? Math.max(0, rawGuests) : 0,
    gownSize,
  };
}

export const ALLOWED_GRADUATION_EVENT_TRANSITIONS: Record<GraduationStatus, readonly GraduationStatus[]> = {
  DRAFT: ['PUBLISHED', 'REGISTRATION_OPEN', 'CANCELLED'],
  PUBLISHED: ['REGISTRATION_OPEN', 'DRAFT', 'CANCELLED'],
  REGISTRATION_OPEN: ['REGISTRATION_CLOSED', 'IN_PROGRESS', 'CANCELLED'],
  REGISTRATION_CLOSED: ['REGISTRATION_OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: ['DRAFT'],
};

export function canTransitionGraduationEvent(
  from: GraduationStatus,
  to: GraduationStatus
): boolean {
  if (from === to) return true;
  return ALLOWED_GRADUATION_EVENT_TRANSITIONS[from]?.includes(to) ?? false;
}
