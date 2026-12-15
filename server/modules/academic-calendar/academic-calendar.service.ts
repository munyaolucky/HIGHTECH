import type { AcademicCalendarActor } from './academic-calendar.permissions.ts';
import { requireAcademicCalendarPermission } from './academic-calendar.permissions.ts';
import type { AcademicCalendarRepository } from './academic-calendar.repository.ts';
import { AcademicCalendarConflictError, AcademicCalendarNotFoundError } from './academic-calendar.repository.ts';
import { validateCreateAcademicYear, validateCreateAcademicPeriod } from './academic-calendar.validation.ts';

export interface AcademicCalendarAudit { record(input: { actorId: number; action: string; recordId: string; details?: Record<string, unknown> }): Promise<void>; }

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export class AcademicCalendarService {
  constructor(private readonly repository: AcademicCalendarRepository, private readonly audit: AcademicCalendarAudit) {}

  async createYear(actor: AcademicCalendarActor, body: Record<string, unknown>) {
    requireAcademicCalendarPermission(actor, 'CREATE_YEAR');
    const input = validateCreateAcademicYear(body);
    const existing = await this.repository.listYears();
    if (existing.some((year) => overlaps(input.startDate, input.endDate, year.startDate, year.endDate))) {
      throw new AcademicCalendarConflictError('The academic year overlaps an existing academic year.');
    }
    const year = await this.repository.createYear(input, actor.userId);
    await this.audit.record({ actorId: actor.userId, action: 'ACADEMIC_YEAR_CREATED', recordId: year.id, details: { name: year.name, startDate: year.startDate, endDate: year.endDate } });
    return year;
  }

  async createPeriod(actor: AcademicCalendarActor, body: Record<string, unknown>) {
    requireAcademicCalendarPermission(actor, 'CREATE_PERIOD');
    const input = validateCreateAcademicPeriod(body);
    const year = await this.repository.getYear(input.academicYearId);
    if (!year) throw new AcademicCalendarNotFoundError('Academic year not found.');
    if (input.startDate < year.startDate || input.endDate > year.endDate) throw new Error('Academic period must be inside its academic year.');
    const existingPeriods = await this.repository.listPeriods(year.id);
    if (existingPeriods.some((period) => overlaps(input.startDate, input.endDate, period.startDate, period.endDate))) {
      throw new AcademicCalendarConflictError('This period overlaps another period in the academic year.');
    }
    const period = await this.repository.createPeriod(input);
    await this.audit.record({ actorId: actor.userId, action: 'ACADEMIC_PERIOD_CREATED', recordId: period.id, details: { academicYearId: year.id, periodType: period.periodType } });
    return period;
  }

  async activateYear(actor: AcademicCalendarActor, yearId: string) {
    requireAcademicCalendarPermission(actor, 'ACTIVATE_YEAR');
    const year = await this.repository.getYear(yearId);
    if (!year) throw new AcademicCalendarNotFoundError('Academic year not found.');
    if (year.status === 'COMPLETED' || year.status === 'ARCHIVED') throw new Error('A completed or archived academic year cannot be activated.');
    const periods = await this.repository.listPeriods(yearId);
    if (periods.length === 0) throw new Error('Create at least one academic period before activation.');
    const activePeriods = periods.filter((period) => period.status !== 'CANCELLED');
    if (activePeriods.length === 0) throw new Error('The academic year has no usable periods.');
    const activated = await this.repository.activateYear(yearId);
    await this.audit.record({ actorId: actor.userId, action: 'ACADEMIC_YEAR_ACTIVATED', recordId: yearId });
    return activated;
  }

  async closeYear(actor: AcademicCalendarActor, yearId: string) {
    requireAcademicCalendarPermission(actor, 'CLOSE_YEAR');
    const year = await this.repository.getYear(yearId);
    if (!year) throw new AcademicCalendarNotFoundError('Academic year not found.');
    if (year.status !== 'ACTIVE') throw new Error('Only an active academic year can be closed.');
    const periods = await this.repository.listPeriods(yearId);
    const unfinished = periods.filter((period) => period.status !== 'COMPLETED' && period.status !== 'CANCELLED');
    if (unfinished.length > 0) throw new Error('Complete or cancel all academic periods before closing the year.');
    const closed = await this.repository.updateYearStatus(yearId, 'COMPLETED');
    await this.audit.record({ actorId: actor.userId, action: 'ACADEMIC_YEAR_CLOSED', recordId: yearId });
    return closed;
  }

  async generateWeeks(actor: AcademicCalendarActor, periodId: string, weekStartDay = 1) {
    requireAcademicCalendarPermission(actor, 'MANAGE_WEEKS');
    if (!Number.isInteger(weekStartDay) || weekStartDay < 0 || weekStartDay > 6) throw new Error('Invalid week start day.');
    const period = await this.repository.getPeriod(periodId);
    if (!period) throw new AcademicCalendarNotFoundError('Academic period not found.');
    if (await this.repository.hasDependentRecords(periodId)) throw new Error('Existing teaching records prevent automatic week regeneration.');
    const weeks: Array<{ weekNumber: number; label: string; startDate: string; endDate: string; weekType: 'TEACHING'; isTeachingWeek: boolean }> = [];
    const start = new Date(`${period.startDate}T00:00:00.000Z`);
    const end = new Date(`${period.endDate}T00:00:00.000Z`);
    const day = start.getUTCDay();
    const offset = (day - weekStartDay + 7) % 7;
    start.setUTCDate(start.getUTCDate() - offset);
    let weekNumber = 1;
    while (start <= end) {
      const weekEnd = new Date(start);
      weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
      const actualStart = new Date(Math.max(start.getTime(), new Date(`${period.startDate}T00:00:00.000Z`).getTime()));
      const actualEnd = new Date(Math.min(weekEnd.getTime(), end.getTime()));
      weeks.push({ weekNumber, label: `Week ${weekNumber}`, startDate: actualStart.toISOString().slice(0, 10), endDate: actualEnd.toISOString().slice(0, 10), weekType: 'TEACHING', isTeachingWeek: true });
      start.setUTCDate(start.getUTCDate() + 7);
      weekNumber += 1;
    }
    const created = await this.repository.createWeeks(periodId, weeks);
    await this.audit.record({ actorId: actor.userId, action: 'ACADEMIC_WEEKS_GENERATED', recordId: periodId, details: { count: created.length } });
    return created;
  }

  async getOverview(actor: AcademicCalendarActor) {
    requireAcademicCalendarPermission(actor, 'VIEW');
    const years = await this.repository.listYears();
    const currentYear =
      years.find((year) => year.status === 'ACTIVE') ??
      [...years].sort((a, b) => b.startDate.localeCompare(a.startDate))[0] ??
      null;
    if (!currentYear) {
      return { currentYear: null, upcomingYear: null, periods: [], currentPeriod: null, upcomingPeriods: [], holidays: [], nextHoliday: null, teachingWeeksInCurrentPeriod: 0 };
    }
    const periods = await this.repository.listPeriods(currentYear.id);
    const upcomingYear =
      years
        .filter((y) => y.startDate > currentYear.startDate)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null;
    const today = new Date().toISOString().slice(0, 10);
    const currentPeriod =
      periods.find((p) => p.startDate <= today && p.endDate >= today && p.status !== 'CANCELLED') ??
      periods.find((p) => p.status === 'ACTIVE') ??
      null;
    const upcomingPeriods = periods
      .filter((p) => p.startDate > today && p.status !== 'CANCELLED')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    const holidays = await this.repository.listHolidays(currentYear.id);
    const nextHoliday =
      holidays
        .filter((h) => h.startsOn >= today)
        .sort((a, b) => a.startsOn.localeCompare(b.startsOn))[0] ?? null;
    let teachingWeeksInCurrentPeriod = 0;
    if (currentPeriod) {
      const weeks = await this.repository.listWeeks(currentPeriod.id);
      teachingWeeksInCurrentPeriod = weeks.filter((w) => w.isTeachingWeek).length;
    }
    return { currentYear, upcomingYear, periods, currentPeriod, upcomingPeriods, holidays, nextHoliday, teachingWeeksInCurrentPeriod };
  }

  async createHoliday(actor: AcademicCalendarActor, body: Record<string, unknown>) {
    requireAcademicCalendarPermission(actor, 'MANAGE_HOLIDAYS');
    const academicYearId = typeof body.academicYearId === 'string' ? body.academicYearId.trim() : '';
    const startsOn = typeof body.startsOn === 'string' ? body.startsOn : typeof body.date === 'string' ? body.date : '';
    const endsOn = typeof body.endsOn === 'string' ? body.endsOn : startsOn;
    const title = typeof body.title === 'string' ? body.title.trim() : typeof body.name === 'string' ? body.name.trim() : '';
    if (!academicYearId || !/^\d{4}-\d{2}-\d{2}$/.test(startsOn) || !/^\d{4}-\d{2}-\d{2}$/.test(endsOn) || endsOn < startsOn || !title) {
      throw new Error('Holiday requires academicYearId, title, startsOn and endsOn (YYYY-MM-DD).');
    }
    const year = await this.repository.getYear(academicYearId);
    if (!year) throw new AcademicCalendarNotFoundError('Academic year not found.');
    const holiday = await this.repository.createHoliday({
      academicYearId,
      title,
      description: typeof body.description === 'string' ? body.description : null,
      startsOn,
      endsOn,
      holidayType: typeof body.holidayType === 'string' ? body.holidayType : typeof body.appliesTo === 'string' ? body.appliesTo : 'PUBLIC_HOLIDAY',
    });
    await this.audit.record({ actorId: actor.userId, action: 'ACADEMIC_HOLIDAY_CREATED', recordId: holiday.id, details: { startsOn } });
    return holiday;
  }
}
