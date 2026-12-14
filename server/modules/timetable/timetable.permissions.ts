export const TIMETABLE_PERMISSIONS = {
  view: 'timetable.view',
  viewOwn: 'timetable.view.own',
  sessionCreate: 'timetable.session.create',
  sessionUpdate: 'timetable.session.update',
  sessionCancel: 'timetable.session.cancel',
  sessionReschedule: 'timetable.session.reschedule',
  lecturerAllocate: 'timetable.lecturer.allocate',
  lecturerSubstitute: 'timetable.lecturer.substitute',
  roomView: 'timetable.room.view',
  roomManage: 'timetable.room.manage',
  conflictView: 'timetable.conflict.view',
  reportView: 'timetable.report.view',
} as const;
