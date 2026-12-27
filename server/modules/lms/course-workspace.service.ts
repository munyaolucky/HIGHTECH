import { listCourseWorkspace } from '../learning-communication/learning.service.ts';
import { listDiscussions } from '../learning-communication/discussions.service.ts';
import { listAssessments } from '../learning-communication/examinations.service.ts';
import { resolveDirectoryUserById } from '../learning-communication/learningCommunication.enrolment.adapter.ts';
import {
  hasLCPermission,
  LC_PERMISSIONS,
  type LCActor,
} from '../learning-communication/learningCommunication.permissions.ts';

export interface CourseOfferingSource {
  findApprovedOffering(id: string): Promise<{
    id: string;
    title: string;
    courseCode: string;
    academicPeriodId: string;
    classGroupId: string;
    startDate: Date;
    endDate: Date;
    deliveryMode: 'ONLINE' | 'PHYSICAL' | 'HYBRID';
    lecturerIds: string[];
  } | null>;
}

export interface LearningCourseRepository {
  findByOfferingId(id: string): Promise<{ id: string } | null>;
  create(input: {
    courseOfferingId: string;
    title: string;
    deliveryMode: 'ONLINE' | 'PHYSICAL' | 'HYBRID';
    startDate: Date;
    endDate: Date;
    createdBy: string;
  }): Promise<{ id: string }>;
}

export class CourseWorkspaceService {
  constructor(
    private readonly offerings: CourseOfferingSource,
    private readonly courses: LearningCourseRepository
  ) {}

  async createWorkspace(offeringId: string, actorId: string) {
    const offering = await this.offerings.findApprovedOffering(offeringId);
    if (!offering) throw new Error('APPROVED_OFFERING_NOT_FOUND');
    const existing = await this.courses.findByOfferingId(offeringId);
    if (existing) return { created: false, courseId: existing.id };
    const course = await this.courses.create({
      courseOfferingId: offering.id,
      title: `${offering.courseCode} - ${offering.title}`,
      deliveryMode: offering.deliveryMode,
      startDate: offering.startDate,
      endDate: offering.endDate,
      createdBy: actorId,
    });
    return { created: true, courseId: course.id };
  }
}

const OFFLINE_ALLOWED_MATERIAL_TYPES = new Set(['PDF', 'DOCX', 'SLIDES', 'NOTE', 'NOTES', 'DOCUMENT', 'HANDOUT']);
const RESTRICTED_MATERIAL_PATTERNS = [
  /exam[-_\s]?paper/i,
  /answer[-_\s]?key/i,
  /marking[-_\s]?scheme/i,
  /\/api\/student\/exam-pdfs/i,
  /\/api\/student\/exam-sessions/i,
  /\/api\/exams\/pdf/i,
  /\/api\/exam-admin/i,
];

export function isMaterialOfflineEligible(material: {
  materialType?: string | null;
  title?: string | null;
  fileUrl?: string | null;
}): boolean {
  const type = String(material.materialType ?? '').trim().toUpperCase();
  if (!OFFLINE_ALLOWED_MATERIAL_TYPES.has(type)) return false;
  const hay = `${material.title ?? ''} ${material.fileUrl ?? ''}`;
  return !RESTRICTED_MATERIAL_PATTERNS.some((pattern) => pattern.test(hay));
}

export async function buildUnifiedCourseWorkspace(actor: LCActor, courseId: string) {
  const base = await listCourseWorkspace(actor, courseId);
  const lecturerUserId = String((base.course as { lecturerUserId?: string }).lecturerUserId ?? '');

  const [lecturerProfile, discussions, allAssessments] = await Promise.all([
    lecturerUserId ? resolveDirectoryUserById(lecturerUserId).catch(() => null) : Promise.resolve(null),
    hasLCPermission(actor.role, LC_PERMISSIONS.DISCUSSION_VIEW)
      ? listDiscussions(actor, { courseId }).catch(() => [])
      : Promise.resolve([]),
    hasLCPermission(actor.role, LC_PERMISSIONS.EXAM_VIEW)
      ? listAssessments(actor, courseId).catch(() => [])
      : Promise.resolve([]),
  ]);

  const materials = base.materials.map((m) => ({
    ...m,
    offlineEligible: isMaterialOfflineEligible({
      materialType: String((m as { materialType?: string }).materialType ?? ''),
      title: String((m as { title?: string }).title ?? ''),
      fileUrl: String((m as { fileUrl?: string }).fileUrl ?? ''),
    }),
  }));

  const categorize = (assessment: Record<string, unknown>) =>
    String(assessment.assessmentType ?? 'CAT').toUpperCase();

  const assignments = allAssessments.filter((a) => categorize(a as Record<string, unknown>) === 'ASSIGNMENT');
  const practicals = allAssessments.filter((a) => {
    const t = categorize(a as Record<string, unknown>);
    return t === 'PRACTICAL' || t === 'PROJECT' || t === 'LAB';
  });
  const examinations = allAssessments.filter((a) => {
    const t = categorize(a as Record<string, unknown>);
    return t === 'EXAM' || t === 'EXAMINATION' || t === 'END_TERM' || t === 'SUPPLEMENTARY' || t === 'DEFERRED';
  });
  const catsAndQuizzes = allAssessments.filter((a) => {
    const t = categorize(a as Record<string, unknown>);
    return t === 'CAT' || t === 'QUIZ' || t === 'TEST';
  });

  const attendanceRecords = base.attendance;
  const presentCount = attendanceRecords.filter((a) => {
    const status = String((a as { status?: string }).status ?? '').toUpperCase();
    return status === 'PRESENT' || status === 'LATE';
  }).length;
  const attendanceRatePct = attendanceRecords.length > 0
    ? Math.round((presentCount / attendanceRecords.length) * 100)
    : 0;

  const publishedLessons = base.lessons.filter((l) => Boolean((l as { isPublished?: boolean }).isPublished)).length;

  return {
    ...base,
    materials,
    lecturer: {
      userId: lecturerUserId,
      fullName: lecturerProfile?.fullName ?? String((base.course as { lecturerName?: string }).lecturerName ?? 'Assigned Lecturer'),
      email: lecturerProfile?.email ?? null,
      role: lecturerProfile?.role ?? 'LECTURER',
      departmentId: lecturerProfile?.departmentId ?? (base.course as { departmentId?: string | null }).departmentId ?? null,
    },
    assignments,
    catsAndQuizzes,
    practicals,
    examinations,
    discussions,
    progress: {
      totalLessons: base.lessons.length,
      publishedLessons,
      materialsCount: materials.length,
      offlineEligibleCount: materials.filter((m) => m.offlineEligible).length,
      virtualSessionsCount: base.virtualSessions.length,
      physicalSessionsCount: base.physicalSessions.length,
      assignmentsCount: assignments.length,
      catsAndQuizzesCount: catsAndQuizzes.length,
      practicalsCount: practicals.length,
      examinationsCount: examinations.length,
      discussionsCount: discussions.length,
      attendanceRecords: attendanceRecords.length,
      presentCount,
      attendanceRatePct,
    },
  };
}
