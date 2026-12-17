import { and, eq, inArray, or } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  academicRegistrations,
  lcChatConversationMembers as chatConversationMembers,
  learningCourses,
  studentGuardians,
  studentProfiles,
  users,
} from '../../../src/db/schema.ts';
import { getDb } from '../../data/store.ts';
import { ensureLearningCommunicationTables, getLCStoreSlice } from './learningCommunication.bootstrap.ts';
import { LCForbiddenError, type LCActor } from './learningCommunication.permissions.ts';

export interface DirectoryUserRecord {
  userId: string;
  pgUserId?: number;
  fullName: string;
  email: string;
  role: string;
  registrationNumber: string | null;
  campusId: string | null;
  departmentId: string | null;
  accountStatus: string;
}

const ELEVATED_ROLES = new Set([
  'SUPER_ADMIN',
  'ADMIN',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ACADEMIC_DEAN',
  'REGISTRAR',
  'EXAMINATIONS_OFFICER',
  'QUALITY_ASSURANCE',
]);

export async function lookupDirectoryUsers(
  actor: LCActor,
  searchQuery?: string
): Promise<DirectoryUserRecord[]> {
  const q = String(searchQuery ?? '').trim().toLowerCase();
  const resultMap = new Map<string, DirectoryUserRecord>();

  if (isPostgresConfigured()) {
    const pgUsers = await db.select().from(users).limit(300);
    for (const u of pgUsers) {
      if (u.accountStatus !== 'ACTIVE') continue;
      const rec: DirectoryUserRecord = {
        userId: String(u.uid || u.id),
        pgUserId: u.id,
        fullName: u.fullName,
        email: u.email,
        role: String(u.primaryRole || 'STUDENT').toUpperCase(),
        registrationNumber: u.registrationNumber ?? null,
        campusId: null,
        departmentId: null,
        accountStatus: u.accountStatus,
      };
      resultMap.set(rec.userId, rec);
    }
  }

  const store = getDb();
  for (const s of store.staffAccounts) {
    if (s.status && s.status !== 'ACTIVE') continue;
    if (!resultMap.has(s.id)) {
      resultMap.set(s.id, {
        userId: s.id,
        fullName: s.fullName,
        email: s.email,
        role: String(s.role || 'STAFF').toUpperCase(),
        registrationNumber: s.employeeNumber ?? null,
        campusId: s.campusId ?? null,
        departmentId: s.departmentId ?? null,
        accountStatus: s.status || 'ACTIVE',
      });
    }
  }
  for (const st of store.studentAccounts) {
    const stExtra = st as unknown as { departmentId?: string | null };
    if (!resultMap.has(st.id)) {
      resultMap.set(st.id, {
        userId: st.id,
        fullName: st.fullName,
        email: st.email,
        role: 'STUDENT',
        registrationNumber: st.admissionNumber ?? null,
        campusId: st.campusId ?? null,
        departmentId: stExtra.departmentId ?? st.programme ?? null,
        accountStatus: 'ACTIVE',
      });
    }
  }

  let items = Array.from(resultMap.values()).filter((u) => u.userId !== actor.userId);

  // Enforce Parent messaging policy: parents can only search/message authorized staff or admin support
  if (actor.role === 'PARENT') {
    items = items.filter((u) => u.role !== 'STUDENT' && u.role !== 'PARENT');
  }

  if (q) {
    items = items.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.registrationNumber ?? '').toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }

  return items.slice(0, 60);
}

export async function resolveDirectoryUserById(userId: string): Promise<DirectoryUserRecord | null> {
  if (isPostgresConfigured()) {
    const numericId = /^\d+$/.test(userId) ? Number(userId) : -1;
    const rows = await db
      .select()
      .from(users)
      .where(
        numericId > 0
          ? or(eq(users.uid, userId), eq(users.id, numericId))
          : eq(users.uid, userId)
      )
      .limit(1);
    if (rows[0]) {
      const u = rows[0];
      return {
        userId: String(u.uid || u.id),
        pgUserId: u.id,
        fullName: u.fullName,
        email: u.email,
        role: String(u.primaryRole || 'STUDENT').toUpperCase(),
        registrationNumber: u.registrationNumber ?? null,
        campusId: null,
        departmentId: null,
        accountStatus: u.accountStatus,
      };
    }
  }

  const store = getDb();
  const staff = store.staffAccounts.find((s) => s.id === userId || s.employeeNumber === userId);
  if (staff) {
    return {
      userId: staff.id,
      fullName: staff.fullName,
      email: staff.email,
      role: String(staff.role).toUpperCase(),
      registrationNumber: staff.employeeNumber,
      campusId: staff.campusId ?? null,
      departmentId: staff.departmentId ?? null,
      accountStatus: staff.status || 'ACTIVE',
    };
  }
  const student = store.studentAccounts.find((s) => s.id === userId || s.admissionNumber === userId);
  if (student) {
    const stExtra = student as unknown as { departmentId?: string | null };
    return {
      userId: student.id,
      fullName: student.fullName,
      email: student.email,
      role: 'STUDENT',
      registrationNumber: student.admissionNumber,
      campusId: student.campusId ?? null,
      departmentId: stExtra.departmentId ?? student.programme ?? null,
      accountStatus: 'ACTIVE',
    };
  }
  return null;
}

export async function getStudentEnrolledCourseCodes(actor: LCActor): Promise<string[]> {
  const codes = new Set<string>();
  const store = getDb();

  // Local store student match
  const studentAcc = store.studentAccounts.find(
    (s) =>
      s.id === actor.userId ||
      (actor.registrationNumber && s.admissionNumber === actor.registrationNumber)
  );
  const accUnits = (studentAcc as unknown as { registeredUnits?: unknown[] } | undefined)?.registeredUnits;
  if (Array.isArray(accUnits)) {
    for (const unit of accUnits) {
      const code = String(unit).split('·')[0].trim().toUpperCase();
      if (code) codes.add(code);
    }
  }

  if (isPostgresConfigured()) {
    const conditions = [];
    if (actor.pgUserId) conditions.push(eq(studentProfiles.userId, actor.pgUserId));
    if (actor.registrationNumber) {
      conditions.push(eq(studentProfiles.registrationNumber, actor.registrationNumber));
    }
    if (conditions.length > 0) {
      const profiles = await db
        .select()
        .from(studentProfiles)
        .where(or(...conditions))
        .limit(1);
      if (profiles[0]) {
        const regs = await db
          .select()
          .from(academicRegistrations)
          .where(
            and(
              eq(academicRegistrations.studentProfileId, profiles[0].id),
              eq(academicRegistrations.approvalStatus, 'APPROVED')
            )
          );
        for (const r of regs) {
          for (const unit of r.unitsJson ?? []) {
            if (unit?.code) codes.add(String(unit.code).trim().toUpperCase());
          }
        }
      }
    }
  }

  return Array.from(codes);
}

export async function isUserEnrolledOrAssignedCourse(
  actor: LCActor,
  courseId: string
): Promise<boolean> {
  if (ELEVATED_ROLES.has(actor.role)) return true;

  let courseRow: {
    id: string;
    code: string;
    departmentId: string | null;
    campusId: string | null;
    lecturerUserId: string;
  } | null = null;

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const rows = await db
      .select()
      .from(learningCourses)
      .where(eq(learningCourses.id, courseId))
      .limit(1);
    if (rows[0]) courseRow = rows[0];
  } else {
    const c = getLCStoreSlice().courses.find((item) => item.id === courseId);
    if (c) {
      courseRow = {
        id: String(c.id),
        code: String(c.code),
        departmentId: (c.departmentId as string | null) ?? null,
        campusId: (c.campusId as string | null) ?? null,
        lecturerUserId: String(c.lecturerUserId),
      };
    }
  }

  if (!courseRow) return false;

  if (actor.role === 'HOD') {
    return !actor.departmentId || !courseRow.departmentId || actor.departmentId === courseRow.departmentId;
  }

  if (actor.role === 'LECTURER') {
    if (courseRow.lecturerUserId === actor.userId) return true;
    // Check staff assignedUnits in store
    const staff = getDb().staffAccounts.find((s) => s.id === actor.userId);
    if (staff?.assignedUnits?.some((u) => u.toUpperCase().startsWith(courseRow!.code.toUpperCase()))) {
      return true;
    }
    return false;
  }

  if (actor.role === 'STUDENT') {
    const enrolledCodes = await getStudentEnrolledCourseCodes(actor);
    // If student has explicit registered unit codes, match against course code; if institution hasn't assigned units yet and campus matches, deny unauthorized cross-campus access only
    if (enrolledCodes.length > 0) {
      return enrolledCodes.includes(courseRow.code.toUpperCase());
    }
    // Check if campus matches when student profile has not yet had units assigned
    return !actor.campusId || !courseRow.campusId || actor.campusId === courseRow.campusId;
  }

  if (actor.role === 'PARENT') {
    return false;
  }

  return !actor.campusId || !courseRow.campusId || actor.campusId === courseRow.campusId;
}

export async function assertCourseMemberOrLecturer(actor: LCActor, courseId: string): Promise<void> {
  const allowed = await isUserEnrolledOrAssignedCourse(actor, courseId);
  if (!allowed) {
    throw new LCForbiddenError('You do not have access to this course.');
  }
}

export async function isConversationMember(
  userId: string,
  conversationId: string
): Promise<boolean> {
  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const rows = await db
      .select()
      .from(chatConversationMembers)
      .where(
        and(
          eq(chatConversationMembers.conversationId, conversationId),
          eq(chatConversationMembers.userId, userId)
        )
      )
      .limit(1);
    return Boolean(rows[0] && !rows[0].isBlocked);
  }
  const member = getLCStoreSlice().conversationMembers.find(
    (m) => m.conversationId === conversationId && m.userId === userId
  );
  return Boolean(member && !member.isBlocked);
}

export async function assertConversationMember(actor: LCActor, conversationId: string): Promise<void> {
  const member = await isConversationMember(actor.userId, conversationId);
  if (!member) {
    throw new LCForbiddenError('You are not a member of this conversation.');
  }
}

export async function assertValidChatRecipients(
  actor: LCActor,
  recipientIds: string[],
  conversationType: string
): Promise<DirectoryUserRecord[]> {
  const uniqueIds = Array.from(new Set(recipientIds.filter((id) => id && id !== actor.userId)));
  const resolved: DirectoryUserRecord[] = [];

  for (const id of uniqueIds) {
    const target = await resolveDirectoryUserById(id);
    if (!target || target.accountStatus !== 'ACTIVE') {
      throw new LCForbiddenError(`Recipient ${id} is not an active HIGHTECH COLLEGE account.`);
    }

    // Parent communication guardrail: parents can only message staff/support/admin, or linked consented student guardianships
    if (actor.role === 'PARENT' && target.role === 'STUDENT') {
      throw new LCForbiddenError('Parents must communicate through authorized staff or parent-staff channels.');
    }

    if (conversationType === 'PARENT' && actor.role === 'PARENT' && isPostgresConfigured() && actor.pgUserId) {
      const guardianLinks = await db
        .select()
        .from(studentGuardians)
        .where(
          and(
            eq(studentGuardians.guardianUserId, actor.pgUserId),
            eq(studentGuardians.portalAccess, true)
          )
        )
        .limit(5);
      if (guardianLinks.length === 0 && !['ADMIN', 'REGISTRAR', 'PRINCIPAL', 'STUDENT_AFFAIRS', 'FINANCE_OFFICER', 'IT_SUPPORT', 'LECTURER', 'HOD'].includes(target.role)) {
        throw new LCForbiddenError('Parent channel requires active guardian consent or authorized staff recipient.');
      }
    }

    resolved.push(target);
  }

  return resolved;
}

export async function resolveCourseParticipantUserIds(courseId: string): Promise<string[]> {
  const ids = new Set<string>();
  let courseCode = '';

  if (isPostgresConfigured()) {
    await ensureLearningCommunicationTables();
    const [course] = await db
      .select()
      .from(learningCourses)
      .where(eq(learningCourses.id, courseId))
      .limit(1);
    if (course) {
      ids.add(course.lecturerUserId);
      courseCode = course.code.toUpperCase();
    }
    const profiles = await db.select().from(studentProfiles).limit(300);
    const profileIds = profiles.map((p) => p.id);
    if (profileIds.length > 0 && courseCode) {
      const regs = await db
        .select()
        .from(academicRegistrations)
        .where(
          and(
            inArray(academicRegistrations.studentProfileId, profileIds),
            eq(academicRegistrations.approvalStatus, 'APPROVED')
          )
        );
      const profileById = new Map(profiles.map((p) => [p.id, p]));
      const pgUsers = await db.select().from(users).limit(300);
      const userByPgId = new Map(pgUsers.map((u) => [u.id, String(u.uid || u.id)]));
      for (const r of regs) {
        const hasUnit = (r.unitsJson ?? []).some(
          (u) => String(u.code || '').trim().toUpperCase() === courseCode
        );
        if (hasUnit) {
          const prof = profileById.get(r.studentProfileId);
          if (prof) {
            const uid = userByPgId.get(prof.userId);
            if (uid) ids.add(uid);
          }
        }
      }
    }
  } else {
    const c = getLCStoreSlice().courses.find((x) => x.id === courseId);
    if (c) {
      ids.add(String(c.lecturerUserId));
      courseCode = String(c.code || '').toUpperCase();
    }
  }

  const store = getDb();
  for (const st of store.studentAccounts) {
    const stUnits = (st as unknown as { registeredUnits?: unknown[] }).registeredUnits;
    if (
      courseCode &&
      Array.isArray(stUnits) &&
      stUnits.some((u: unknown) => String(u).toUpperCase().startsWith(courseCode))
    ) {
      ids.add(st.id);
    }
  }

  return Array.from(ids);
}
