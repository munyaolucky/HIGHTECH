export type AcademicCalendarAction = 'VIEW' | 'CREATE_YEAR' | 'EDIT_YEAR' | 'ACTIVATE_YEAR' | 'CLOSE_YEAR' | 'CREATE_PERIOD' | 'EDIT_PERIOD' | 'MANAGE_WEEKS' | 'MANAGE_HOLIDAYS' | 'ROLLOVER';

export interface AcademicCalendarActor { userId: number; permissions: string[]; }

const ACTION_PERMISSIONS: Record<AcademicCalendarAction, string> = {
  VIEW: 'academic_calendar.view',
  CREATE_YEAR: 'academic_calendar.year.create',
  EDIT_YEAR: 'academic_calendar.year.update',
  ACTIVATE_YEAR: 'academic_calendar.year.activate',
  CLOSE_YEAR: 'academic_calendar.year.close',
  CREATE_PERIOD: 'academic_calendar.period.create',
  EDIT_PERIOD: 'academic_calendar.period.update',
  MANAGE_WEEKS: 'academic_calendar.weeks.manage',
  MANAGE_HOLIDAYS: 'academic_calendar.holidays.manage',
  ROLLOVER: 'academic_calendar.rollover',
};

export function hasAcademicCalendarPermission(actor: AcademicCalendarActor, action: AcademicCalendarAction): boolean {
  return actor.permissions.includes(ACTION_PERMISSIONS[action]);
}

export function requireAcademicCalendarPermission(actor: AcademicCalendarActor, action: AcademicCalendarAction): void {
  if (!hasAcademicCalendarPermission(actor, action)) throw new Error(`Missing permission: ${ACTION_PERMISSIONS[action]}`);
}
