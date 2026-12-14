import type {
  LearningCourse,
  LearningLesson,
  LearningMaterial,
  VirtualClassSession,
  PhysicalClassSession,
  LearningAttendance,
  LearningAssignment,
  LearningProgress,
} from "../types/learning.types";

const BASE_URL = "/api/learning";

export class LearningApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "LearningApiError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new LearningApiError(
      result?.error || "Learning request failed.",
      response.status
    );
  }

  if (result?.success === false) {
    throw new LearningApiError(
      result.error || "Learning request failed.",
      response.status
    );
  }

  return result?.data ?? result;
}

export const learningApi = {
  courses: {
    list: () =>
      request<LearningCourse[]>("/courses"),

    get: (id: string) =>
      request<LearningCourse>(
        `/courses/${encodeURIComponent(id)}`
      ),

    lessons: (courseId: string) =>
      request<LearningLesson[]>(
        `/courses/${encodeURIComponent(courseId)}/lessons`
      ),

    progress: (courseId: string) =>
      request<LearningProgress>(
        `/courses/${encodeURIComponent(courseId)}/progress`
      ),
  },

  materials: {
    list: (lessonId: string) =>
      request<LearningMaterial[]>(
        `/lessons/${encodeURIComponent(lessonId)}/materials`
      ),

    download: (materialId: string) =>
      request<{ downloadUrl: string }>(
        `/materials/${encodeURIComponent(materialId)}/download`
      ),
  },

  virtualClasses: {
    list: () =>
      request<VirtualClassSession[]>("/virtual-classes"),

    get: (id: string) =>
      request<VirtualClassSession>(
        `/virtual-classes/${encodeURIComponent(id)}`
      ),

    join: (id: string) =>
      request<{ meetingUrl: string }>(
        `/virtual-classes/${encodeURIComponent(id)}/join`,
        { method: "POST" }
      ),
  },

  physicalClasses: {
    list: () =>
      request<PhysicalClassSession[]>("/physical-classes"),

    get: (id: string) =>
      request<PhysicalClassSession>(
        `/physical-classes/${encodeURIComponent(id)}`
      ),
  },

  attendance: {
    list: (courseId: string) =>
      request<LearningAttendance[]>(
        `/courses/${encodeURIComponent(courseId)}/attendance`
      ),

    checkIn: (sessionId: string, code: string) =>
      request<LearningAttendance>(
        `/sessions/${encodeURIComponent(sessionId)}/check-in`,
        {
          method: "POST",
          body: JSON.stringify({ code }),
        }
      ),
  },

  assignments: {
    list: (courseId: string) =>
      request<LearningAssignment[]>(
        `/courses/${encodeURIComponent(courseId)}/assignments`
      ),

    get: (id: string) =>
      request<LearningAssignment>(
        `/assignments/${encodeURIComponent(id)}`
      ),

    submit: (id: string, formData: FormData) =>
      request<{ submissionId: string }>(
        `/assignments/${encodeURIComponent(id)}/submissions`,
        {
          method: "POST",
          body: formData,
        }
      ),
  },
};
