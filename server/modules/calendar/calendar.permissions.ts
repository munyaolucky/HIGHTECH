import type { CalendarActor, CalendarEvent } from './calendar.types.ts';

const COLLEGE_EVENT_MANAGERS = new Set(['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'REGISTRAR']);
const DEPARTMENT_EVENT_MANAGERS = new Set(['HOD', 'DEPARTMENT_ADMIN']);
const STAFF_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'REGISTRAR', 'FINANCE_OFFICER', 'HR', 'LECTURER', 'LIBRARIAN', 'HOD', 'DEPARTMENT_ADMIN']);

export function canCreateCollegeEvent(actor: CalendarActor): boolean {
  return actor.roles.some((role) => COLLEGE_EVENT_MANAGERS.has(role));
}

export function canCreateDepartmentEvent(actor: CalendarActor, departmentId: string): boolean {
  if (canCreateCollegeEvent(actor)) return true;
  return actor.roles.some((role) => DEPARTMENT_EVENT_MANAGERS.has(role)) && actor.departmentIds.includes(departmentId);
}

export function canViewCalendarEvent(actor: CalendarActor, event: CalendarEvent): boolean {
  if (event.status === 'DRAFT') {
    return event.createdBy === actor.userId || canCreateCollegeEvent(actor);
  }
  if (event.visibility === 'COLLEGE') return true;
  if (event.visibility === 'PRIVATE') return event.createdBy === actor.userId;
  if (event.visibility === 'STAFF') return actor.roles.some((role) => STAFF_ROLES.has(role));
  if (event.visibility === 'LECTURERS') return actor.roles.includes('LECTURER') || canCreateCollegeEvent(actor);
  if (event.visibility === 'STUDENTS') return actor.roles.includes('STUDENT') || canCreateCollegeEvent(actor);
  if (event.visibility === 'PARENTS') return actor.roles.includes('PARENT') || canCreateCollegeEvent(actor);
  if (event.visibility === 'DEPARTMENT') return Boolean(event.departmentId && actor.departmentIds.includes(event.departmentId));
  if (event.visibility === 'COURSE') return Boolean(event.courseId && actor.courseIds.includes(event.courseId));
  return false;
}

export function canEditCalendarEvent(actor: CalendarActor, event: CalendarEvent): boolean {
  if (event.source !== 'CALENDAR') return false;
  if (canCreateCollegeEvent(actor)) return true;
  if (event.createdBy === actor.userId) return true;
  if (event.departmentId && canCreateDepartmentEvent(actor, event.departmentId)) return true;
  return false;
}
