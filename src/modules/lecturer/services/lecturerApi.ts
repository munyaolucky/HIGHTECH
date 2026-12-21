import { useEffect, useState } from "react";
import type {
  TeachingAssignment,
  LessonPlanItem,
  SchemeOfWorkItem,
  SchemeWeek,
  LearningMaterialItem,
  TimetableEntry,
  CollegeClassroom,
  LaboratoryEquipmentItem,
  EquipmentFaultItem,
  OnlineClassItem,
  QuestionBankItem,
  LecturerAssessmentItem,
  LecturerAssessmentType,
} from "../types/lecturer";

export type {
  TeachingAssignment,
  LessonPlanItem,
  SchemeOfWorkItem,
  SchemeWeek,
  LearningMaterialItem,
  TimetableEntry,
  CollegeClassroom,
  LaboratoryEquipmentItem,
  EquipmentFaultItem,
  OnlineClassItem,
  QuestionBankItem,
  LecturerAssessmentItem,
  LecturerAssessmentType,
};

export interface LecturerProfileData {
  id: string;
  staffId: string;
  registrationNumber: string;
  staffRegistrationNumber: string;
  fullName: string;
  officialEmail: string;
  phone: string;
  designation: string;
  employmentType: string;
  specialization: string;
  academicQualifications: string;
  professionalQualifications: string;
  employmentStatus: "ACTIVE" | "ON_LEAVE" | "SUSPENDED" | "TERMINATED";
  department: string;
  school: string;
  campus: string;
  reportingHod: string;
  officeLocation: string;
  hireDate: string;
}

export interface ProfileCorrectionRequest {
  id: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  submittedAt: string;
  reviewedBy?: string;
}

export interface EnrolledStudentItem {
  id: string;
  studentId: string;
  registrationNumber: string;
  fullName: string;
  email: string;
  phone: string;
  courseName: string;
  studyYear: string;
  attendancePercentage: number;
  catAverage: number;
  status: "APPROVED" | "PROVISIONAL" | "SUSPENDED";
}

export interface TimetableChangeRequestItem {
  id: string;
  assignmentId: string;
  unitCode: string;
  currentDate: string;
  requestedDate: string;
  currentStart: string;
  requestedStart: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
}

export interface LecturerDashboardSnapshot {
  lecturer: {
    id: string;
    name: string;
    registrationNumber: string;
    staffRegistrationNumber: string;
    employmentStatus: string;
    designation: string;
    department: string;
  };
  statistics: {
    assignedUnits: number;
    pendingLessonPlans: number;
    pendingAttendance: number;
    pendingAssessments: number;
    pendingResults: number;
  };
  notifications: Array<{ id: string; title: string; message: string; category?: string }>;
}

interface LecturerWorkspaceCache {
  hydrated: boolean;
  loading: boolean;
  error: string | null;
  profile: LecturerProfileData;
  profileCorrections: ProfileCorrectionRequest[];
  assignments: TeachingAssignment[];
  students: EnrolledStudentItem[];
  lessonPlans: LessonPlanItem[];
  schemes: SchemeOfWorkItem[];
  materials: LearningMaterialItem[];
  timetable: TimetableEntry[];
  timetableRequests: TimetableChangeRequestItem[];
  classrooms: CollegeClassroom[];
  labEquipment: LaboratoryEquipmentItem[];
  faults: EquipmentFaultItem[];
  onlineClasses: OnlineClassItem[];
  assessments: LecturerAssessmentItem[];
  questions: QuestionBankItem[];
  dashboard: LecturerDashboardSnapshot | null;
}

const EMPTY_PROFILE: LecturerProfileData = {
  id: "",
  staffId: "",
  registrationNumber: "",
  staffRegistrationNumber: "",
  fullName: "",
  officialEmail: "",
  phone: "",
  designation: "Lecturer",
  employmentType: "",
  specialization: "",
  academicQualifications: "",
  professionalQualifications: "",
  employmentStatus: "ACTIVE",
  department: "",
  school: "",
  campus: "",
  reportingHod: "",
  officeLocation: "",
  hireDate: "",
};

const cache: LecturerWorkspaceCache = {
  hydrated: false,
  loading: false,
  error: null,
  profile: { ...EMPTY_PROFILE },
  profileCorrections: [],
  assignments: [],
  students: [],
  lessonPlans: [],
  schemes: [],
  materials: [],
  timetable: [],
  timetableRequests: [],
  classrooms: [],
  labEquipment: [],
  faults: [],
  onlineClasses: [],
  assessments: [],
  questions: [],
  dashboard: null,
};

const listeners = new Set<() => void>();
let inflightHydration: Promise<void> | null = null;

function notify() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore subscriber render errors
    }
  });
}

async function apiJson<T>(url: string, options?: RequestInit): Promise<T | null> {
  if (typeof fetch !== "function") return null;
  const res = await fetch(url, {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
  });
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string } | null;
  if (!res.ok || !json?.success) {
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json.data ?? null;
}

class LecturerApiClient {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  getVersionState() {
    return {
      hydrated: cache.hydrated,
      loading: cache.loading,
      error: cache.error,
    };
  }

  async hydrate(force = false): Promise<void> {
    if (typeof window === "undefined") return;
    if (cache.hydrated && !force) return;
    if (inflightHydration && !force) return inflightHydration;

    cache.loading = true;
    cache.error = null;
    notify();

    inflightHydration = (async () => {
      try {
        const data = await apiJson<Partial<LecturerWorkspaceCache> & { dashboard?: LecturerDashboardSnapshot }>(
          "/api/teaching/workspace/state"
        );
        if (data) {
          cache.profile = data.profile ?? { ...EMPTY_PROFILE };
          cache.profileCorrections = data.profileCorrections ?? [];
          cache.assignments = data.assignments ?? [];
          cache.students = data.students ?? [];
          cache.lessonPlans = data.lessonPlans ?? [];
          cache.schemes = data.schemes ?? [];
          cache.materials = data.materials ?? [];
          cache.timetable = data.timetable ?? [];
          cache.timetableRequests = data.timetableRequests ?? [];
          cache.classrooms = data.classrooms ?? [];
          cache.labEquipment = data.labEquipment ?? [];
          cache.faults = data.faults ?? [];
          cache.onlineClasses = data.onlineClasses ?? [];
          cache.assessments = data.assessments ?? [];
          cache.questions = data.questions ?? [];
          cache.dashboard = data.dashboard ?? null;
        }
        cache.hydrated = true;
      } catch (err) {
        cache.error = err instanceof Error ? err.message : "Failed to load lecturer workspace.";
      } finally {
        cache.loading = false;
        inflightHydration = null;
        notify();
      }
    })();

    return inflightHydration;
  }

  // 1. Dashboard
  async dashboard(): Promise<LecturerDashboardSnapshot> {
    await this.hydrate();
    const profile = this.getProfile();
    const assignments = this.getAssignments();
    const lessonPlans = this.getLessonPlans();
    const assessments = this.getAssessments();

    if (cache.dashboard) {
      return cache.dashboard;
    }

    return {
      lecturer: {
        id: profile.id,
        name: profile.fullName || "Signed-in Lecturer",
        registrationNumber: profile.registrationNumber,
        staffRegistrationNumber: profile.staffRegistrationNumber,
        employmentStatus: profile.employmentStatus,
        designation: profile.designation,
        department: profile.department,
      },
      statistics: {
        assignedUnits: assignments.length,
        pendingLessonPlans: lessonPlans.filter((l) => l.status === "SUBMITTED" || l.status === "DRAFT").length,
        pendingAttendance: cache.timetable.length,
        pendingAssessments: assessments.filter((a) => a.status === "DRAFT" || a.status === "PENDING_APPROVAL").length,
        pendingResults: 0,
      },
      notifications: [],
    };
  }

  // 2. Profile
  getProfile(): LecturerProfileData {
    return cache.profile;
  }

  saveProfile(profile: LecturerProfileData): void {
    cache.profile = profile;
    notify();
  }

  getProfileCorrections(): ProfileCorrectionRequest[] {
    return cache.profileCorrections;
  }

  requestProfileCorrection(data: { fieldName: string; newValue: string; reason: string }): ProfileCorrectionRequest {
    const oldValue = (cache.profile as unknown as Record<string, string>)[data.fieldName] || "";
    const optimistic: ProfileCorrectionRequest = {
      id: "pcr-" + Date.now(),
      fieldName: data.fieldName,
      oldValue: String(oldValue),
      newValue: data.newValue,
      reason: data.reason,
      status: "PENDING",
      submittedAt: new Date().toISOString().split("T")[0],
    };

    cache.profileCorrections = [optimistic, ...cache.profileCorrections];
    notify();

    void apiJson<ProfileCorrectionRequest>("/api/teaching/workspace/profile-corrections", {
      method: "POST",
      body: JSON.stringify({ ...data, oldValue: optimistic.oldValue }),
    })
      .then((saved) => {
        if (saved) {
          cache.profileCorrections = cache.profileCorrections.map((item) =>
            item.id === optimistic.id ? saved : item
          );
          notify();
        }
      })
      .catch(() => {
        // Keep UI non-blocking if network call rejects
      });

    return optimistic;
  }

  // 3. Teaching Assignments
  getAssignments(): TeachingAssignment[] {
    return cache.assignments;
  }

  // 4. Enrolled Students
  getClassStudents(assignmentId?: string, search = ""): EnrolledStudentItem[] {
    const assignment = assignmentId ? cache.assignments.find((a) => a.id === assignmentId) : undefined;
    const term = search.trim().toLowerCase();
    return cache.students.filter((s) => {
      const matchSearch =
        !term ||
        s.fullName.toLowerCase().includes(term) ||
        s.registrationNumber.toLowerCase().includes(term) ||
        s.courseName.toLowerCase().includes(term);
      if (!matchSearch) return false;
      if (assignment && assignment.courseName && s.courseName) {
        const crsLower = s.courseName.toLowerCase();
        const asgLower = assignment.courseName.toLowerCase();
        return crsLower.includes(asgLower) || asgLower.includes(crsLower);
      }
      return true;
    });
  }

  getStudentProfile(studentId: string): EnrolledStudentItem | undefined {
    return cache.students.find((s) => s.id === studentId || s.registrationNumber === studentId);
  }

  // 5. Lesson Plans
  getLessonPlans(): LessonPlanItem[] {
    return cache.lessonPlans;
  }

  createLessonPlan(data: Omit<LessonPlanItem, "id" | "createdAt" | "status">): LessonPlanItem {
    const optimistic: LessonPlanItem = {
      ...data,
      id: "lp-" + Date.now(),
      status: "SUBMITTED",
      createdAt: new Date().toISOString().split("T")[0],
    };
    cache.lessonPlans = [optimistic, ...cache.lessonPlans];
    notify();

    void apiJson<LessonPlanItem>("/api/teaching/workspace/lesson-plans", {
      method: "POST",
      body: JSON.stringify(data),
    })
      .then((saved) => {
        if (saved) {
          cache.lessonPlans = cache.lessonPlans.map((item) =>
            item.id === optimistic.id ? saved : item
          );
          notify();
        }
      })
      .catch(() => undefined);

    return optimistic;
  }

  // 6. Schemes of Work
  getSchemes(): SchemeOfWorkItem[] {
    return cache.schemes;
  }

  createScheme(data: Omit<SchemeOfWorkItem, "id" | "createdAt" | "status">): SchemeOfWorkItem {
    const optimistic: SchemeOfWorkItem = {
      ...data,
      id: "sch-" + Date.now(),
      status: "SUBMITTED",
      createdAt: new Date().toISOString().split("T")[0],
    };
    cache.schemes = [optimistic, ...cache.schemes];
    notify();

    const assignment = cache.assignments.find((a) => a.id === data.assignmentId);
    void apiJson<Record<string, unknown>>("/api/teaching/schemes", {
      method: "POST",
      body: JSON.stringify({
        unitCode: data.unitCode,
        unitTitle: data.unitTitle || assignment?.unitName || data.unitCode,
        classGroupId: assignment?.classGroupId || "GENERAL",
        academicYear: data.academicYear,
        term: data.semester,
        title: data.title,
        topics: (data.weeks || []).map((w) => ({
          weekNumber: w.weekNumber,
          plannedDate: w.plannedDate || new Date().toISOString().split("T")[0],
          topicTitle: w.topic,
          subtopics: w.subtopic,
          learningOutcomes: w.learningOutcome,
          activities: w.activities,
          resources: w.resources,
        })),
      }),
    })
      .then(() => this.hydrate(true))
      .catch(() => undefined);

    return optimistic;
  }

  // 7. Learning Materials
  getMaterials(): LearningMaterialItem[] {
    return cache.materials;
  }

  uploadMaterial(data: Omit<LearningMaterialItem, "id" | "downloadCount">): LearningMaterialItem {
    const optimistic: LearningMaterialItem = {
      ...data,
      id: "mat-" + Date.now(),
      downloadCount: 0,
    };
    cache.materials = [optimistic, ...cache.materials];
    notify();

    void apiJson<LearningMaterialItem>("/api/teaching/workspace/materials", {
      method: "POST",
      body: JSON.stringify(data),
    })
      .then((saved) => {
        if (saved) {
          cache.materials = cache.materials.map((m) => (m.id === optimistic.id ? saved : m));
          notify();
        }
      })
      .catch(() => undefined);

    return optimistic;
  }

  toggleMaterialPublish(id: string): LearningMaterialItem | undefined {
    const item = cache.materials.find((m) => m.id === id);
    if (!item) return undefined;
    item.published = !item.published;
    if (item.published) {
      item.publishedAt = new Date().toISOString().split("T")[0];
    }
    notify();

    void apiJson<LearningMaterialItem>(`/api/teaching/workspace/materials/${encodeURIComponent(id)}/publish`, {
      method: "PATCH",
    })
      .then((saved) => {
        if (saved) {
          cache.materials = cache.materials.map((m) => (m.id === id ? saved : m));
          notify();
        }
      })
      .catch(() => undefined);

    return item;
  }

  // 8. Timetable
  getTimetable(): TimetableEntry[] {
    return cache.timetable;
  }

  getTimetableRequests(): TimetableChangeRequestItem[] {
    return cache.timetableRequests;
  }

  createTimetableRequest(data: Omit<TimetableChangeRequestItem, "id" | "status" | "createdAt">): TimetableChangeRequestItem {
    const optimistic: TimetableChangeRequestItem = {
      ...data,
      id: "ttr-" + Date.now(),
      status: "PENDING",
      createdAt: new Date().toISOString().split("T")[0],
    };
    cache.timetableRequests = [optimistic, ...cache.timetableRequests];
    notify();

    void apiJson<TimetableChangeRequestItem>("/api/teaching/workspace/timetable-requests", {
      method: "POST",
      body: JSON.stringify(data),
    })
      .then((saved) => {
        if (saved) {
          cache.timetableRequests = cache.timetableRequests.map((r) => (r.id === optimistic.id ? saved : r));
          notify();
        }
      })
      .catch(() => undefined);

    return optimistic;
  }

  // 9. Classrooms & Venues
  getClassrooms(): CollegeClassroom[] {
    return cache.classrooms;
  }

  // 10. Lab Equipment & Faults
  getLabEquipment(): LaboratoryEquipmentItem[] {
    return cache.labEquipment;
  }

  getFaults(): EquipmentFaultItem[] {
    return cache.faults;
  }

  reportFault(data: Omit<EquipmentFaultItem, "id" | "reportedAt" | "status">): EquipmentFaultItem {
    const optimistic: EquipmentFaultItem = {
      ...data,
      id: "flt-" + Date.now(),
      status: "REPORTED",
      reportedAt: new Date().toISOString().replace("T", " ").substring(0, 16),
    };
    cache.faults = [optimistic, ...cache.faults];
    notify();

    void apiJson<EquipmentFaultItem>("/api/teaching/workspace/faults", {
      method: "POST",
      body: JSON.stringify(data),
    })
      .then((saved) => {
        if (saved) {
          cache.faults = cache.faults.map((f) => (f.id === optimistic.id ? saved : f));
          notify();
        }
      })
      .catch(() => undefined);

    return optimistic;
  }

  // 11. Online Classes
  getOnlineClasses(): OnlineClassItem[] {
    return cache.onlineClasses;
  }

  scheduleOnlineClass(data: Omit<OnlineClassItem, "id" | "status">): OnlineClassItem {
    const optimistic: OnlineClassItem = {
      ...data,
      id: "onc-" + Date.now(),
      status: "SCHEDULED",
    };
    cache.onlineClasses = [optimistic, ...cache.onlineClasses];
    notify();

    void apiJson<OnlineClassItem>("/api/teaching/workspace/online-classes", {
      method: "POST",
      body: JSON.stringify(data),
    })
      .then((saved) => {
        if (saved) {
          cache.onlineClasses = cache.onlineClasses.map((c) => (c.id === optimistic.id ? saved : c));
          notify();
        }
      })
      .catch(() => undefined);

    return optimistic;
  }

  // 12. Assessments
  getAssessments(): LecturerAssessmentItem[] {
    return cache.assessments;
  }

  createAssessment(data: Omit<LecturerAssessmentItem, "id" | "createdAt" | "questionsCount" | "submissionsCount">): LecturerAssessmentItem {
    const optimistic: LecturerAssessmentItem = {
      ...data,
      id: "ass-" + Date.now(),
      questionsCount: 0,
      submissionsCount: 0,
      createdAt: new Date().toISOString().split("T")[0],
    };
    cache.assessments = [optimistic, ...cache.assessments];
    notify();

    void apiJson<LecturerAssessmentItem>("/api/teaching/workspace/assessments", {
      method: "POST",
      body: JSON.stringify(data),
    })
      .then((saved) => {
        if (saved) {
          cache.assessments = cache.assessments.map((a) => (a.id === optimistic.id ? saved : a));
          notify();
        }
      })
      .catch(() => undefined);

    return optimistic;
  }

  getAssessmentById(id: string): LecturerAssessmentItem | undefined {
    return cache.assessments.find((a) => a.id === id);
  }

  addQuestionsToAssessment(assessmentId: string, questionIds: string[]): boolean {
    const item = cache.assessments.find((a) => a.id === assessmentId);
    if (!item) return false;
    item.questionsCount += questionIds.length;
    notify();

    void apiJson<LecturerAssessmentItem>(
      `/api/teaching/workspace/assessments/${encodeURIComponent(assessmentId)}/questions`,
      {
        method: "POST",
        body: JSON.stringify({ questionIds }),
      }
    )
      .then((saved) => {
        if (saved) {
          cache.assessments = cache.assessments.map((a) => (a.id === assessmentId ? saved : a));
          notify();
        }
      })
      .catch(() => undefined);

    return true;
  }

  // 13. Question Bank
  getQuestions(filters?: { search?: string; type?: string; difficulty?: string; unitCode?: string }): QuestionBankItem[] {
    return cache.questions.filter((q) => {
      if (filters?.search) {
        const s = filters.search.toLowerCase();
        if (!q.title.toLowerCase().includes(s) && !q.prompt.toLowerCase().includes(s)) {
          return false;
        }
      }
      if (filters?.type && filters.type !== "ALL" && q.type !== filters.type) return false;
      if (filters?.difficulty && filters.difficulty !== "ALL" && q.difficulty !== filters.difficulty) return false;
      if (filters?.unitCode && filters.unitCode !== "ALL" && q.unitCode !== filters.unitCode) return false;
      return true;
    });
  }

  createQuestion(data: Omit<QuestionBankItem, "id" | "updatedAt">): QuestionBankItem {
    const optimistic: QuestionBankItem = {
      ...data,
      id: "q-" + Date.now(),
      updatedAt: new Date().toISOString().split("T")[0],
    };
    cache.questions = [optimistic, ...cache.questions];
    notify();

    void apiJson<QuestionBankItem>("/api/teaching/workspace/questions", {
      method: "POST",
      body: JSON.stringify(data),
    })
      .then((saved) => {
        if (saved) {
          cache.questions = cache.questions.map((q) => (q.id === optimistic.id ? saved : q));
          notify();
        }
      })
      .catch(() => undefined);

    return optimistic;
  }
}

export const lecturerApi = new LecturerApiClient();

export function useLecturerWorkspaceSync(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const unsub = lecturerApi.subscribe(() => setTick((t) => t + 1));
    void lecturerApi.hydrate();
    return unsub;
  }, []);
  return tick;
}
