import type { Request } from 'express';
import { resolveActorIdentity } from './accessScope.ts';

/** Stable unsigned numeric id derived from a string actor key (djb2). */
export function stableNumericId(key: string): number {
  let hash = 5381;
  for (let i = 0; i < key.length; i += 1) {
    hash = ((hash << 5) + hash + key.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export interface ModuleActor {
  /** Stable numeric actor id used by repository-interface based modules. */
  userId: number;
  /** String identity (staff id, portal uid, or registration number). */
  id: string;
  actorKey: string;
  role: string;
  roles: string[];
  name: string;
  email: string | null;
  regNo: string | null;
  departmentId: string | null;
  departmentIds: string[];
  campusId: string | null;
  courseIds: string[];
  permissions: string[];
  isStaff: boolean;
}

const FULL_MANAGEMENT_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'REGISTRAR',
  'ACADEMIC_DEAN',
]);

export function resolveModuleActor(req: Request): ModuleActor {
  const identity = resolveActorIdentity(req);
  const staff = req.staffUser;
  const portal = req.portalUser;
  const id = identity?.id || portal?.uid || staff?.id || 'anonymous';
  const role = (identity?.role || portal?.primaryRole || staff?.role || '').toUpperCase();
  const departmentId = identity?.departmentId || staff?.departmentId || portal?.departmentId || null;
  const permissions = new Set<string>(staff?.permissions ?? []);
  // Role-based synthetic grants for repository-interface modules whose
  // permission strings are not part of the canonical staff permission list.
  if (FULL_MANAGEMENT_ROLES.has(role)) {
    for (const p of [
      'academic_calendar.view', 'academic_calendar.year.create', 'academic_calendar.year.update',
      'academic_calendar.year.activate', 'academic_calendar.year.close',
      'academic_calendar.period.create', 'academic_calendar.period.update',
      'academic_calendar.weeks.manage', 'academic_calendar.holidays.manage',
      'academic_calendar.rollover',
      'timetable.view', 'timetable.session.create', 'timetable.session.update',
      'timetable.session.cancel', 'timetable.session.reschedule', 'timetable.lecturer.allocate',
      'timetable.lecturer.substitute', 'timetable.room.view', 'timetable.room.manage',
      'timetable.conflict.view', 'timetable.report.view',
      'attendance.view', 'attendance.register.open', 'attendance.register.close',
      'attendance.record.manual', 'attendance.record.qr', 'attendance.correction.review',
      'attendance.leave.review', 'attendance.report.view',
      'learning.course.view', 'learning.course.create', 'learning.lesson.view',
      'learning.lesson.create', 'learning.lesson.publish', 'learning.material.view',
      'learning.virtual_class.view', 'learning.virtual_class.create',
      'learning.physical_class.view', 'learning.physical_class.create',
      'learning.attendance.record', 'learning.assignment.create',
      'events.view', 'events.create', 'events.update', 'events.delete', 'events.approve',
      'events.publish', 'events.manage_themes', 'events.manage_greetings',
      'events.manage_motivation', 'events.manage_preferences', 'events.manage_animations',
    ]) permissions.add(p);
  }
  if (role === 'HOD' || role === 'DEPARTMENT_ADMIN') {
    for (const p of [
      'academic_calendar.view', 'academic_calendar.period.create',
      'academic_calendar.weeks.manage', 'academic_calendar.holidays.manage',
      'timetable.view', 'timetable.session.create', 'timetable.session.update',
      'timetable.lecturer.allocate', 'timetable.room.view', 'timetable.conflict.view',
      'attendance.view', 'attendance.view.department', 'attendance.register.open',
      'attendance.register.close', 'attendance.record.manual', 'attendance.record.qr',
      'attendance.report.view',
      'learning.course.view', 'learning.lesson.view', 'learning.lesson.create',
      'learning.lesson.publish', 'learning.material.view', 'learning.virtual_class.view',
      'learning.virtual_class.create', 'learning.physical_class.view',
      'learning.physical_class.create',       'learning.attendance.record',
      'learning.assignment.create',
      'events.view', 'events.manage_preferences',
    ]) permissions.add(p);
  }
  if (role === 'LECTURER') {
    for (const p of [
      'timetable.view', 'timetable.view.own', 'attendance.view.own',
      'learning.course.view', 'learning.lesson.view', 'learning.lesson.create',
      'learning.lesson.publish', 'learning.material.view',
      'learning.virtual_class.view', 'learning.virtual_class.create',
      'learning.physical_class.view', 'learning.physical_class.create',
      'learning.attendance.record', 'learning.assignment.create',
      'events.view', 'events.manage_preferences',
    ]) permissions.add(p);
  }
  if (role === 'STUDENT' || role === 'PARENT') {
    for (const p of [
      'attendance.view.own', 'attendance.correction.submit', 'attendance.leave.submit',
      'learning.course.view', 'learning.lesson.view', 'learning.material.view',
      'learning.virtual_class.view', 'learning.physical_class.view',
      'events.view', 'events.manage_preferences',
    ]) permissions.add(p);
  }
  return {
    userId: portal?.pgUserId ?? stableNumericId(id),
    id,
    actorKey: id,
    role,
    roles: role ? [role] : [],
    name: identity?.name || staff?.fullName || portal?.fullName || 'Unknown',
    email: identity?.email || staff?.email || portal?.email || null,
    regNo: portal?.registrationNumber || staff?.employeeNumber || null,
    departmentId,
    departmentIds: departmentId ? [departmentId] : [],
    campusId: identity?.campus || staff?.campusId || portal?.campusId || null,
    courseIds: [],
    permissions: [...permissions],
    isStaff: Boolean(staff),
  };
}
