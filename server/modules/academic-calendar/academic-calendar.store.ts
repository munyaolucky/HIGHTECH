import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type AcademicCalendarStateRecord } from '../../data/store.ts';
import type { AcademicYear, AcademicPeriod, AcademicWeek, AcademicHoliday } from './academic-calendar.types.ts';
import type { AcademicCalendarRepository, AcademicCalendarNotFoundError } from './academic-calendar.repository.ts';
import type { CreateAcademicYearInput, CreateAcademicPeriodInput } from './academic-calendar.validation.ts';

type YearRecord = AcademicYear & { createdBy?: number };
type PeriodRecord = AcademicPeriod;

function state(): AcademicCalendarStateRecord {
  const db = getDb();
  db.academicCalendarState ??= { years: [], periods: [], weeks: [], holidays: [] };
  return db.academicCalendarState;
}

function persist(): void {
  saveDb(getDb());
}

export class StoreAcademicCalendarRepository implements AcademicCalendarRepository {
  async createYear(input: CreateAcademicYearInput, createdBy: number): Promise<AcademicYear> {
    const year: YearRecord = {
      id: `ay-${randomUUID()}`,
      name: input.name,
      startDate: input.startDate,
      endDate: input.endDate,
      description: input.description,
      status: 'DRAFT',
      isCurrent: false,
      createdBy,
    };
    state().years.unshift(year as unknown as Record<string, unknown>);
    persist();
    return year;
  }

  async getYear(id: string): Promise<AcademicYear | null> {
    const year = state().years.find((y) => y.id === id) as YearRecord | undefined;
    return year ?? null;
  }

  async listYears(): Promise<AcademicYear[]> {
    return [...(state().years as unknown as AcademicYear[])].sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  async updateYearStatus(id: string, status: AcademicYear['status']): Promise<AcademicYear> {
    const years = state().years as unknown as YearRecord[];
    const year = years.find((y) => y.id === id);
    if (!year) throw new Error('Academic year not found.');
    year.status = status;
    year.isCurrent = status === 'ACTIVE';
    if (status === 'ACTIVE') {
      for (const other of years) if (other.id !== id) { other.isCurrent = false; }
    }
    persist();
    return year;
  }

  async activateYear(id: string): Promise<AcademicYear> {
    const year = await this.updateYearStatus(id, 'ACTIVE');
    const st = state();
    for (const p of st.periods) {
      if (p.academicYearId === id && p.status === 'SCHEDULED') p.status = 'ACTIVE';
    }
    persist();
    return year;
  }

  async createPeriod(input: CreateAcademicPeriodInput): Promise<AcademicPeriod> {
    const period: PeriodRecord = {
      id: `ap-${randomUUID()}`,
      academicYearId: input.academicYearId,
      name: input.name,
      periodType: input.periodType,
      startDate: input.startDate,
      endDate: input.endDate,
      registrationOpensAt: input.registrationOpensAt,
      registrationClosesAt: input.registrationClosesAt,
      teachingStartsAt: input.teachingStartsAt,
      teachingEndsAt: input.teachingEndsAt,
      examinationStartsAt: input.examinationStartsAt,
      examinationEndsAt: input.examinationEndsAt,
      status: 'SCHEDULED',
      sequence: input.sequence,
    };
    state().periods.unshift(period as unknown as Record<string, unknown>);
    persist();
    return period;
  }

  async getPeriod(id: string): Promise<AcademicPeriod | null> {
    return (state().periods.find((p) => p.id === id) as PeriodRecord | undefined) ?? null;
  }

  async listPeriods(yearId: string): Promise<AcademicPeriod[]> {
    return (state().periods as unknown as AcademicPeriod[])
      .filter((p) => p.academicYearId === yearId)
      .sort((a, b) => a.sequence - b.sequence);
  }

  async createWeeks(periodId: string, weeks: Array<Omit<AcademicWeek, 'id' | 'periodId'>>): Promise<AcademicWeek[]> {
    const existing = state().weeks.filter((w) => w.periodId === periodId);
    if (existing.length) state().weeks = state().weeks.filter((w) => w.periodId !== periodId);
    const created: AcademicWeek[] = weeks.map((w) => ({ id: `aw-${randomUUID()}`, periodId, ...w }));
    state().weeks.push(...(created as unknown as Array<Record<string, unknown>>));
    persist();
    return created;
  }

  async listWeeks(periodId: string): Promise<AcademicWeek[]> {
    return (state().weeks as unknown as AcademicWeek[])
      .filter((w) => w.periodId === periodId)
      .sort((a, b) => a.weekNumber - b.weekNumber);
  }

  async listHolidays(yearId: string): Promise<AcademicHoliday[]> {
    return (state().holidays as unknown as AcademicHoliday[])
      .filter((h) => h.academicYearId === yearId)
      .sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  }

  async createHoliday(input: Omit<AcademicHoliday, 'id'>): Promise<AcademicHoliday> {
    const holiday: AcademicHoliday = { id: `ah-${randomUUID()}`, ...input };
    state().holidays.push(holiday as unknown as Record<string, unknown>);
    persist();
    return holiday;
  }

  async periodOverlaps(yearId: string, startsOn: string, endsOn: string, excludeId?: string): Promise<boolean> {
    const periods = await this.listPeriods(yearId);
    return periods.some((p) => p.id !== excludeId && p.status !== 'CANCELLED' && startsOn <= p.endDate && p.startDate <= endsOn);
  }

  async hasDependentRecords(periodId: string): Promise<boolean> {
    const db = getDb();
    const weeks = state().weeks.filter((w) => w.periodId === periodId);
    if (weeks.length > 0) return false;
    const sessions = db.timetableState?.sessions ?? [];
    return sessions.some((s) => s.academicPeriodId === periodId);
  }
}

export { AcademicCalendarNotFoundError };
