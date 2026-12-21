import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  learningAttendance,
  learningCourseLessons,
  learningCourses,
  learningMaterials,
  physicalClassSessions,
  physicalClassrooms,
  virtualClassParticipants,
  virtualClassSessions,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { recordLCAudit } from './learningCommunication.audit.ts';
import { ensureLearningCommunicationTables, getLCStoreSlice } from './learningCommunication.bootstrap.ts';
import {
  assertCourseMemberOrLecturer,
  isUserEnrolledOrAssignedCourse,
  resolveCourseParticipantUserIds,
} from './learningCommunication.enrolment.adapter.ts';
import { dispatchLCNotifications } from './learningCommunication.notifications.ts';
import {
  assertLCPermission,
  LCConflictError,
  LCNotFoundError,
  LC_PERMISSIONS,
  type LCActor,
} from './learningCommunication.permissions.ts';
import {
  assertDateRange,
  enumValue,
  nonNegativeInteger,
  optionalId,
  optionalText,
  positiveInteger,
  requiredId,
  requiredText,
  safeUrl,
  validDate,
} from './learningCommunication.validation.ts';

const DELIVERY_MODES = ['ONLINE', 'PHYSICAL', 'HYBRID'] as const;
const MATERIAL_TYPES = ['PDF', 'DOCX', 'VIDEO', 'SLIDES', 'LINK', 'NOTE'] as const;
const ROOM_TYPES = ['LECTURE_HALL', 'COMPUTER_LAB', 'WORKSHOP', 'SEMINAR_ROOM'] as const;
const ATTENDANCE_METHODS = ['QR_CHECKIN', 'ONLINE_JOIN', 'LECTURER_ROLL', 'HYBRID'] as const;
const ATTENDANCE_STATUSES = ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const;

export async function listCourses(actor: LCActor) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_VIEW);
  const rows = isPostgresConfigured()
    ? await (async () => {
        await ensureLearningCommunicationTables();
        return db.select().from(learningCourses).orderBy(desc(learningCourses.createdAt));
      })()
    : getLCStoreSlice().courses;

  const visible = [];
  for (const c of rows) {
    const courseId = String(c.id);
    const allowed = await isUserEnrolledOrAssignedCourse(actor, courseId);
    if (allowed) visible.push(c);
  }
  return visible;
}

export async function createCourse(actor: LCActor, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_COURSE_MANAGE);
  const code = requiredText(body.code, 'Course code', 40).toUpperCase();
  const title = requiredText(body.title, 'Course title', 200);
  const description = optionalText(body.description, 2000) ?? '';
  const deliveryMode = enumValue(body.deliveryMode ?? 'HYBRID', DELIVERY_MODES, 'Delivery mode');
  const academicTerm = optionalText(body.academicTerm, 100) ?? '2026/2027 Trimester 1';
  const programmeName = optionalText(body.programmeName, 160) ?? '';
  const departmentId = optionalId(body.departmentId) ?? actor.departmentId;
  const campusId = optionalId(body.campusId) ?? actor.campusId;

  const id = `crs-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const existing = await db
      .select()
      .from(learningCourses)
      .where(eq(learningCourses.code, code))
      .limit(1);
    if (existing[0]) {
      throw new LCConflictError(`Course code ${code} already exists.`);
    }
    const [inserted] = await db
      .insert(learningCourses)
      .values({
        id,
        code,
        title,
        description,
        departmentId,
        campusId,
        programmeName,
        lecturerUserId: actor.userId,
        lecturerName: actor.fullName,
        deliveryMode,
        academicTerm,
        status: 'ACTIVE',
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    await recordLCAudit({
      actor,
      module: 'LEARNING',
      action: 'COURSE_CREATED',
      entityType: 'learning_course',
      entityId: id,
      details: { code, title, deliveryMode },
    });
    return inserted;
  }

  const slice = getLCStoreSlice();
  if (slice.courses.some((c) => String(c.code).toUpperCase() === code)) {
    throw new LCConflictError(`Course code ${code} already exists.`);
  }
  const record = {
    id,
    code,
    title,
    description,
    departmentId,
    campusId,
    programmeName,
    lecturerUserId: actor.userId,
    lecturerName: actor.fullName,
    deliveryMode,
    academicTerm,
    status: 'ACTIVE',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  slice.courses.unshift(record);
  saveDb(getDb());
  await recordLCAudit({
    actor,
    module: 'LEARNING',
    action: 'COURSE_CREATED',
    entityType: 'learning_course',
    entityId: id,
    details: { code, title, deliveryMode },
  });
  return record;
}

export async function listCourseWorkspace(actor: LCActor, courseId: string) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_VIEW);
  await assertCourseMemberOrLecturer(actor, courseId);

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [course] = await db
      .select()
      .from(learningCourses)
      .where(eq(learningCourses.id, courseId))
      .limit(1);
    if (!course) throw new LCNotFoundError('Course not found.');
    const canManage =
      actor.role !== 'STUDENT' && actor.role !== 'PARENT';
    const lessons = (
      await db
        .select()
        .from(learningCourseLessons)
        .where(eq(learningCourseLessons.courseId, courseId))
    )
      .filter((l) => canManage || l.isPublished)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const materials = await db
      .select()
      .from(learningMaterials)
      .where(eq(learningMaterials.courseId, courseId));
    const virtualSessions = await db
      .select()
      .from(virtualClassSessions)
      .where(eq(virtualClassSessions.courseId, courseId))
      .orderBy(desc(virtualClassSessions.startsAt));
    const physicalSessions = await db
      .select()
      .from(physicalClassSessions)
      .where(eq(physicalClassSessions.courseId, courseId));
    const attendance = (
      await db
        .select()
        .from(learningAttendance)
        .where(eq(learningAttendance.courseId, courseId))
    ).filter((a) => actor.role !== 'STUDENT' || a.studentUserId === actor.userId);
    const classrooms = await db.select().from(physicalClassrooms);

    return { course, lessons, materials, virtualSessions, physicalSessions, attendance, classrooms };
  }

  const slice = getLCStoreSlice();
  const course = slice.courses.find((c) => c.id === courseId);
  if (!course) throw new LCNotFoundError('Course not found.');
  const canManage = actor.role !== 'STUDENT' && actor.role !== 'PARENT';
  return {
    course,
    lessons: slice.lessons.filter((l) => l.courseId === courseId && (canManage || Boolean(l.isPublished))),
    materials: slice.materials.filter((m) => m.courseId === courseId),
    virtualSessions: slice.virtualSessions.filter((s) => s.courseId === courseId),
    physicalSessions: slice.physicalSessions.filter((s) => s.courseId === courseId),
    attendance: slice.attendance.filter(
      (a) => a.courseId === courseId && (actor.role !== 'STUDENT' || a.studentUserId === actor.userId)
    ),
    classrooms: slice.physicalClassrooms,
  };
}

export async function createCourseLesson(actor: LCActor, courseId: string, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_CONTENT_MANAGE);
  await assertCourseMemberOrLecturer(actor, courseId);

  const title = requiredText(body.title, 'Lesson title', 200);
  const description = optionalText(body.description, 2000) ?? '';
  const deliveryMode = enumValue(body.deliveryMode ?? 'HYBRID', DELIVERY_MODES, 'Delivery mode');
  const lessonDate = optionalText(body.lessonDate, 40) ?? new Date().toISOString().slice(0, 10);
  const durationMinutes = positiveInteger(body.durationMinutes ?? 60, 'Duration minutes', 480);
  const meetingUrl = safeUrl(body.meetingUrl, 'Meeting URL');
  const recordedVideoUrl = safeUrl(body.recordedVideoUrl, 'Recorded video URL');
  const roomName = optionalText(body.roomName, 120);
  const topicCovered = optionalText(body.topicCovered, 500) ?? '';
  const sortOrder = positiveInteger(body.sortOrder ?? 1, 'Sort order', 1000);
  const isPublished = body.isPublished === undefined ? true : Boolean(body.isPublished);

  const id = `lsn-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [inserted] = await db
      .insert(learningCourseLessons)
      .values({
        id,
        courseId,
        title,
        description,
        deliveryMode,
        lessonDate,
        durationMinutes,
        meetingUrl,
        recordedVideoUrl,
        roomName,
        topicCovered,
        sortOrder,
        isPublished,
        createdByUserId: actor.userId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return inserted;
  }

  const slice = getLCStoreSlice();
  const record = {
    id,
    courseId,
    title,
    description,
    deliveryMode,
    lessonDate,
    durationMinutes,
    meetingUrl,
    recordedVideoUrl,
    roomName,
    topicCovered,
    sortOrder,
    isPublished,
    createdByUserId: actor.userId,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  slice.lessons.push(record);
  saveDb(getDb());
  return record;
}

export async function addLearningMaterial(actor: LCActor, courseId: string, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_CONTENT_MANAGE);
  await assertCourseMemberOrLecturer(actor, courseId);

  const title = requiredText(body.title, 'Material title', 220);
  const materialType = enumValue(body.materialType ?? 'PDF', MATERIAL_TYPES, 'Material type');
  const fileUrl = safeUrl(body.fileUrl, 'File URL', true)!;
  const lessonId = optionalId(body.lessonId);
  const fileSizeBytes =
    body.fileSizeBytes !== undefined ? nonNegativeInteger(body.fileSizeBytes, 'File size') : null;

  const id = `mat-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [inserted] = await db
      .insert(learningMaterials)
      .values({
        id,
        courseId,
        lessonId,
        title,
        materialType,
        fileUrl,
        fileSizeBytes,
        uploadedByUserId: actor.userId,
        uploadedByName: actor.fullName,
        createdAt: now,
      })
      .returning();
    const participants = (await resolveCourseParticipantUserIds(courseId)).filter((u) => u !== actor.userId);
    if (participants.length > 0) {
      await dispatchLCNotifications({
        recipientUserIds: participants,
        category: 'ACADEMIC',
        title: `New learning material: ${title}`,
        message: `${actor.fullName} uploaded a ${materialType} resource.`,
        senderName: actor.fullName,
      });
    }
    return inserted;
  }

  const slice = getLCStoreSlice();
  const record = {
    id,
    courseId,
    lessonId,
    title,
    materialType,
    fileUrl,
    fileSizeBytes,
    downloadCount: 0,
    uploadedByUserId: actor.userId,
    uploadedByName: actor.fullName,
    createdAt: now.toISOString(),
  };
  slice.materials.unshift(record);
  saveDb(getDb());
  return record;
}

export async function createVirtualSession(actor: LCActor, courseId: string, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_CONTENT_MANAGE);
  await assertCourseMemberOrLecturer(actor, courseId);

  const title = requiredText(body.title, 'Virtual session title', 200);
  const meetingProvider = optionalText(body.meetingProvider, 60) ?? 'INTERNAL';
  const meetingUrl = safeUrl(body.meetingUrl, 'Meeting URL', true)!;
  const recordedUrl = safeUrl(body.recordedUrl, 'Recorded URL');
  const whiteboardUrl = safeUrl(body.whiteboardUrl, 'Whiteboard URL');
  const lessonId = optionalId(body.lessonId);
  const startsAt = validDate(body.startsAt, 'Session start time');
  const endsAt = validDate(body.endsAt, 'Session end time');
  assertDateRange(startsAt, endsAt, 'Virtual session');

  const id = `vcs-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [inserted] = await db
      .insert(virtualClassSessions)
      .values({
        id,
        courseId,
        lessonId,
        title,
        hostUserId: actor.userId,
        hostName: actor.fullName,
        meetingProvider,
        meetingUrl,
        recordedUrl,
        whiteboardUrl,
        screenShareEnabled: body.screenShareEnabled === undefined ? true : Boolean(body.screenShareEnabled),
        startsAt,
        endsAt,
        status: enumValue(body.status ?? 'SCHEDULED', ['SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED'] as const, 'Status'),
        createdAt: now,
      })
      .returning();
    return inserted;
  }

  const slice = getLCStoreSlice();
  const record = {
    id,
    courseId,
    lessonId,
    title,
    hostUserId: actor.userId,
    hostName: actor.fullName,
    meetingProvider,
    meetingUrl,
    recordedUrl,
    whiteboardUrl,
    screenShareEnabled: true,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    status: String(body.status ?? 'SCHEDULED'),
    createdAt: now.toISOString(),
  };
  slice.virtualSessions.unshift(record);
  saveDb(getDb());
  return record;
}

export async function joinVirtualSession(actor: LCActor, sessionId: string) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_VIEW);

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [session] = await db
      .select()
      .from(virtualClassSessions)
      .where(eq(virtualClassSessions.id, sessionId))
      .limit(1);
    if (!session) throw new LCNotFoundError('Virtual class session not found.');
    await assertCourseMemberOrLecturer(actor, session.courseId);

    const participantId = `vcp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const [participant] = await db
      .insert(virtualClassParticipants)
      .values({
        id: participantId,
        sessionId,
        userId: actor.userId,
        userName: actor.fullName,
        userRole: actor.role,
      })
      .returning();

    if (actor.role === 'STUDENT') {
      await db.insert(learningAttendance).values({
        id: `att-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        courseId: session.courseId,
        lessonId: session.lessonId,
        virtualSessionId: session.id,
        studentUserId: actor.userId,
        studentName: actor.fullName,
        studentRegNo: actor.registrationNumber ?? '',
        deliveryMode: 'ONLINE',
        attendanceMethod: 'ONLINE_JOIN',
        status: 'PRESENT',
        durationMinutes: 60,
        markedByUserId: actor.userId,
      });
    }
    return { session, participant };
  }

  const slice = getLCStoreSlice();
  const session = slice.virtualSessions.find((s) => s.id === sessionId);
  if (!session) throw new LCNotFoundError('Virtual class session not found.');
  await assertCourseMemberOrLecturer(actor, String(session.courseId));

  const participant = {
    id: `vcp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    sessionId,
    userId: actor.userId,
    userName: actor.fullName,
    userRole: actor.role,
    joinedAt: new Date().toISOString(),
    durationMinutes: 60,
    participated: true,
  };
  slice.virtualParticipants.push(participant);
  if (actor.role === 'STUDENT') {
    slice.attendance.push({
      id: `att-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      courseId: session.courseId,
      lessonId: session.lessonId ?? null,
      virtualSessionId: session.id,
      physicalSessionId: null,
      studentUserId: actor.userId,
      studentName: actor.fullName,
      studentRegNo: actor.registrationNumber ?? '',
      deliveryMode: 'ONLINE',
      attendanceMethod: 'ONLINE_JOIN',
      status: 'PRESENT',
      durationMinutes: 60,
      markedByUserId: actor.userId,
      markedAt: new Date().toISOString(),
    });
  }
  saveDb(getDb());
  return { session, participant };
}

export async function listPhysicalClassrooms(actor: LCActor) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_VIEW);
  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    return db.select().from(physicalClassrooms);
  }
  return getLCStoreSlice().physicalClassrooms;
}

export async function createPhysicalClassroom(actor: LCActor, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_COURSE_MANAGE);
  const code = requiredText(body.code, 'Room code', 40).toUpperCase();
  const name = requiredText(body.name, 'Room name', 140);
  const campusId = optionalId(body.campusId) ?? actor.campusId ?? 'cmp-nairobi';
  const roomType = enumValue(body.roomType ?? 'LECTURE_HALL', ROOM_TYPES, 'Room type');
  const capacity = positiveInteger(body.capacity ?? 40, 'Capacity', 2000);
  const equipmentSummary = optionalText(body.equipmentSummary, 300) ?? '';
  const id = `rm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [inserted] = await db
      .insert(physicalClassrooms)
      .values({ id, code, name, campusId, roomType, capacity, equipmentSummary, status: 'AVAILABLE' })
      .returning();
    return inserted;
  }

  const slice = getLCStoreSlice();
  const record = { id, code, name, campusId, roomType, capacity, equipmentSummary, status: 'AVAILABLE' };
  slice.physicalClassrooms.push(record);
  saveDb(getDb());
  return record;
}

export async function createPhysicalSession(actor: LCActor, courseId: string, body: Record<string, unknown>) {
  assertLCPermission(actor, LC_PERMISSIONS.LEARNING_CONTENT_MANAGE);
  await assertCourseMemberOrLecturer(actor, courseId);

  const classroomId = requiredId(body.classroomId, 'classroomId');
  const title = requiredText(body.title, 'Class session title', 200);
  const sessionDate = requiredText(body.sessionDate, 'Session date', 20);
  const startTime = requiredText(body.startTime, 'Start time', 12);
  const endTime = requiredText(body.endTime, 'End time', 12);
  if (endTime <= startTime) {
    throw new LCConflictError('Physical session end time must be after start time.');
  }
  const topicCovered = optionalText(body.topicCovered, 500) ?? '';
  const id = `pcs-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const qrCheckinCode = `HTC-ATT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const existing = await db
      .select()
      .from(physicalClassSessions)
      .where(eq(physicalClassSessions.classroomId, classroomId));
    const conflict = existing.find(
      (s) =>
        s.sessionDate === sessionDate &&
        s.status !== 'CANCELLED' &&
        !(endTime <= s.startTime || startTime >= s.endTime)
    );
    if (conflict) {
      throw new LCConflictError(`Classroom already booked for ${conflict.startTime}-${conflict.endTime} on ${sessionDate}.`);
    }
    const [inserted] = await db
      .insert(physicalClassSessions)
      .values({
        id,
        courseId,
        classroomId,
        lecturerUserId: actor.userId,
        lecturerName: actor.fullName,
        title,
        sessionDate,
        startTime,
        endTime,
        topicCovered,
        qrCheckinCode,
        status: 'SCHEDULED',
      })
      .returning();
    return inserted;
  }

  const slice = getLCStoreSlice();
  const conflict = slice.physicalSessions.find(
    (s) =>
      s.classroomId === classroomId &&
      s.sessionDate === sessionDate &&
      s.status !== 'CANCELLED' &&
      !(endTime <= String(s.startTime) || startTime >= String(s.endTime))
  );
  if (conflict) {
    throw new LCConflictError(`Classroom already booked on ${sessionDate}.`);
  }
  const record = {
    id,
    courseId,
    classroomId,
    lecturerUserId: actor.userId,
    lecturerName: actor.fullName,
    title,
    sessionDate,
    startTime,
    endTime,
    topicCovered,
    qrCheckinCode,
    status: 'SCHEDULED',
    createdAt: new Date().toISOString(),
  };
  slice.physicalSessions.unshift(record);
  saveDb(getDb());
  return record;
}

export async function recordCourseAttendance(actor: LCActor, courseId: string, body: Record<string, unknown>) {
  await assertCourseMemberOrLecturer(actor, courseId);
  const deliveryMode = enumValue(body.deliveryMode ?? 'PHYSICAL', DELIVERY_MODES, 'Delivery mode');
  const attendanceMethod = enumValue(body.attendanceMethod ?? 'LECTURER_ROLL', ATTENDANCE_METHODS, 'Attendance method');
  const status = enumValue(body.status ?? 'PRESENT', ATTENDANCE_STATUSES, 'Attendance status');
  const durationMinutes = positiveInteger(body.durationMinutes ?? 60, 'Duration minutes', 480);

  // Students may only self-check-in via QR or online join
  const targetUserId =
    actor.role === 'STUDENT' ? actor.userId : requiredId(body.studentUserId ?? actor.userId, 'studentUserId');
  const targetName =
    actor.role === 'STUDENT' ? actor.fullName : requiredText(body.studentName ?? actor.fullName, 'Student name', 140);
  const targetRegNo =
    actor.role === 'STUDENT'
      ? actor.registrationNumber ?? ''
      : optionalText(body.studentRegNo, 60) ?? '';

  if (actor.role !== 'STUDENT') {
    assertLCPermission(actor, LC_PERMISSIONS.LEARNING_ATTENDANCE_MARK);
  }

  const id = `att-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date();

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [inserted] = await db
      .insert(learningAttendance)
      .values({
        id,
        courseId,
        lessonId: optionalId(body.lessonId),
        virtualSessionId: optionalId(body.virtualSessionId),
        physicalSessionId: optionalId(body.physicalSessionId),
        studentUserId: targetUserId,
        studentName: targetName,
        studentRegNo: targetRegNo,
        deliveryMode,
        attendanceMethod,
        status,
        durationMinutes,
        markedByUserId: actor.userId,
        markedAt: now,
      })
      .returning();
    return inserted;
  }

  const slice = getLCStoreSlice();
  const record = {
    id,
    courseId,
    lessonId: optionalId(body.lessonId),
    virtualSessionId: optionalId(body.virtualSessionId),
    physicalSessionId: optionalId(body.physicalSessionId),
    studentUserId: targetUserId,
    studentName: targetName,
    studentRegNo: targetRegNo,
    deliveryMode,
    attendanceMethod,
    status,
    durationMinutes,
    markedByUserId: actor.userId,
    markedAt: now.toISOString(),
  };
  slice.attendance.unshift(record);
  saveDb(getDb());
  return record;
}
