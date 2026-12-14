import type { AcademicPeriodType, AcademicYearStatus } from './academic-calendar.types.ts';

function dateOnly(value: unknown, field: string): string {
  if (typeof value !== 'string') throw new Error(`${field} is required.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${field} must use YYYY-MM-DD.`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error(`${field} is not a valid calendar date.`);
  return value;
}

function optionalDate(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  return dateOnly(value, field);
}

function assertDateOrder(start: string, end: string, field: string): void {
  if (end <= start) throw new Error(`${field} end date must be after its start date.`);
}

export interface CreateAcademicYearInput { name: string; startDate: string; endDate: string; description: string | null; }

export function validateCreateAcademicYear(input: Record<string, unknown>): CreateAcademicYearInput {
  const name = String(input.name ?? '').trim();
  if (name.length < 4 || name.length > 100) throw new Error('Academic year name must contain 4–100 characters.');
  const startDate = dateOnly(input.startDate, 'Start date');
  const endDate = dateOnly(input.endDate, 'End date');
  assertDateOrder(startDate, endDate, 'Academic year');
  const description = input.description === undefined || input.description === null ? null : String(input.description).trim();
  if (description && description.length > 2000) throw new Error('Description is too long.');
  return { name, startDate, endDate, description };
}

export interface CreateAcademicPeriodInput {
  academicYearId: string; name: string; periodType: AcademicPeriodType; startDate: string; endDate: string;
  registrationOpensAt: string | null; registrationClosesAt: string | null; teachingStartsAt: string | null; teachingEndsAt: string | null;
  examinationStartsAt: string | null; examinationEndsAt: string | null; sequence: number;
}

export function validateCreateAcademicPeriod(input: Record<string, unknown>): CreateAcademicPeriodInput {
  const academicYearId = String(input.academicYearId ?? '').trim();
  const name = String(input.name ?? '').trim();
  if (!academicYearId) throw new Error('Academic year is required.');
  if (!name || name.length > 120) throw new Error('Period name is invalid.');
  const validTypes: AcademicPeriodType[] = ['SEMESTER', 'TERM', 'TRIMESTER', 'QUARTER', 'CUSTOM'];
  const periodType = String(input.periodType ?? '');
  if (!validTypes.includes(periodType as AcademicPeriodType)) throw new Error('Invalid academic period type.');
  const startDate = dateOnly(input.startDate, 'Period start date');
  const endDate = dateOnly(input.endDate, 'Period end date');
  assertDateOrder(startDate, endDate, 'Academic period');
  const registrationOpensAt = input.registrationOpensAt ? new Date(String(input.registrationOpensAt)).toISOString() : null;
  const registrationClosesAt = input.registrationClosesAt ? new Date(String(input.registrationClosesAt)).toISOString() : null;
  const teachingStartsAt = optionalDate(input.teachingStartsAt, 'Teaching start date');
  const teachingEndsAt = optionalDate(input.teachingEndsAt, 'Teaching end date');
  const examinationStartsAt = optionalDate(input.examinationStartsAt, 'Examination start date');
  const examinationEndsAt = optionalDate(input.examinationEndsAt, 'Examination end date');
  if (registrationOpensAt && registrationClosesAt && new Date(registrationClosesAt) <= new Date(registrationOpensAt)) throw new Error('Registration closing must be after opening.');
  if (teachingStartsAt && (teachingStartsAt < startDate || teachingStartsAt > endDate)) throw new Error('Teaching start must be within the period.');
  if (teachingEndsAt && (teachingEndsAt < startDate || teachingEndsAt > endDate)) throw new Error('Teaching end must be within the period.');
  if (teachingStartsAt && teachingEndsAt && teachingEndsAt < teachingStartsAt) throw new Error('Teaching end must follow teaching start.');
  if (examinationStartsAt && (examinationStartsAt < startDate || examinationStartsAt > endDate)) throw new Error('Examination start must be within the period.');
  if (examinationEndsAt && (examinationEndsAt < startDate || examinationEndsAt > endDate)) throw new Error('Examination end must be within the period.');
  if (examinationStartsAt && examinationEndsAt && examinationEndsAt < examinationStartsAt) throw new Error('Examination end must follow examination start.');
  const sequence = Number(input.sequence);
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 20) throw new Error('Period sequence must be between 1 and 20.');
  return { academicYearId, name, periodType: periodType as AcademicPeriodType, startDate, endDate, registrationOpensAt, registrationClosesAt, teachingStartsAt, teachingEndsAt, examinationStartsAt, examinationEndsAt, sequence };
}

export function validateYearStatus(value: unknown): AcademicYearStatus {
  const allowed: AcademicYearStatus[] = ['DRAFT', 'PLANNED', 'ACTIVE', 'COMPLETED', 'ARCHIVED'];
  if (!allowed.includes(value as AcademicYearStatus)) throw new Error('Invalid academic year status.');
  return value as AcademicYearStatus;
}
