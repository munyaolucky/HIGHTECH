import type { AcademicYear, AcademicPeriod, AcademicWeek, AcademicHoliday } from './academic-calendar.types.ts';
import type { CreateAcademicYearInput, CreateAcademicPeriodInput } from './academic-calendar.validation.ts';

export interface AcademicCalendarRepository {
  createYear(input: CreateAcademicYearInput, createdBy: number): Promise<AcademicYear>;
  getYear(id: string): Promise<AcademicYear | null>;
  listYears(): Promise<AcademicYear[]>;
  updateYearStatus(id: string, status: AcademicYear['status']): Promise<AcademicYear>;
  activateYear(id: string): Promise<AcademicYear>;
  createPeriod(input: CreateAcademicPeriodInput): Promise<AcademicPeriod>;
  getPeriod(id: string): Promise<AcademicPeriod | null>;
  listPeriods(yearId: string): Promise<AcademicPeriod[]>;
  createWeeks(periodId: string, weeks: Array<Omit<AcademicWeek, 'id' | 'periodId'>>): Promise<AcademicWeek[]>;
  listWeeks(periodId: string): Promise<AcademicWeek[]>;
  listHolidays(yearId: string): Promise<AcademicHoliday[]>;
  createHoliday(input: Omit<AcademicHoliday, 'id'>): Promise<AcademicHoliday>;
  periodOverlaps(yearId: string, startsOn: string, endsOn: string, excludeId?: string): Promise<boolean>;
  hasDependentRecords(periodId: string): Promise<boolean>;
}

export class AcademicCalendarNotFoundError extends Error {
  constructor(message = 'Academic calendar record not found.') { super(message); this.name = 'AcademicCalendarNotFoundError'; }
}

export class AcademicCalendarConflictError extends Error {
  constructor(message: string) { super(message); this.name = 'AcademicCalendarConflictError'; }
}
