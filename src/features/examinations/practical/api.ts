import { parseJsonSafely } from '../../../lib/safeJson';
import type {
  AttendanceStatus,
  PracticalAssessment,
  PracticalAssessmentType,
  PracticalCandidate,
  PracticalCompetency,
  PracticalProjectProgress,
  PracticalProjectReview,
  PracticalProjectTask,
} from './types';

const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  error?: string;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const parsed = await parseJsonSafely<ApiEnvelope<T>>(res);
  if (!res.ok || !parsed?.success || parsed.data === undefined) {
    throw new Error(parsed?.error || `Request failed (${res.status}).`);
  }
  return parsed.data;
}

export const practicalApi = {
  listAssessments: () => requestJson<PracticalAssessment[]>('/api/examinations/practical'),

  createAssessment: (payload: {
    title: string;
    description?: string;
    unitId: string;
    venue?: string;
    assessmentType: PracticalAssessmentType;
    durationMinutes: number;
    totalMarks: number;
    passMarks: number;
    startAt: string;
    endAt: string;
    instructions?: string;
  }) =>
    requestJson<PracticalAssessment>('/api/examinations/practical', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listCandidates: (assessmentId: string) =>
    requestJson<PracticalCandidate[]>(`/api/examinations/practical/${encodeURIComponent(assessmentId)}/candidates`),

  addCandidate: (
    assessmentId: string,
    payload: { studentId: string; studentName: string; stationCode?: string }
  ) =>
    requestJson<PracticalCandidate>(`/api/examinations/practical/${encodeURIComponent(assessmentId)}/candidates`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recordAttendance: (
    assessmentId: string,
    entries: Array<{ studentId: string; attendanceStatus: AttendanceStatus; remarks?: string }>
  ) =>
    requestJson<unknown>(`/api/examinations/practical/${encodeURIComponent(assessmentId)}/attendance`, {
      method: 'PUT',
      body: JSON.stringify({ entries }),
    }),

  listCompetencies: (assessmentId: string) =>
    requestJson<PracticalCompetency[]>(`/api/examinations/practical/${encodeURIComponent(assessmentId)}/competencies`),

  addCompetency: (
    assessmentId: string,
    payload: { competencyCode?: string; competencyName: string; maximumMarks: number; weight?: number }
  ) =>
    requestJson<PracticalCompetency>(`/api/examinations/practical/${encodeURIComponent(assessmentId)}/competencies`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveResult: (
    assessmentId: string,
    payload: {
      studentId: string;
      competencyScores: Array<{
        competencyId: string;
        awardedMarks: number;
        maximumMarks: number;
        comment?: string;
      }>;
      feedback?: string;
    }
  ) =>
    requestJson<unknown>(`/api/examinations/practical/${encodeURIComponent(assessmentId)}/results`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getProjectProgress: (assessmentId: string) =>
    requestJson<PracticalProjectProgress>(
      `/api/examinations/practical/${encodeURIComponent(assessmentId)}/project-progress`
    ),

  createProjectTask: (
    assessmentId: string,
    payload: {
      title: string;
      instructions: string;
      submissionType: 'FILE' | 'TEXT' | 'CODE' | 'URL' | 'MULTIPLE_FILES';
      maximumFileSizeMb: number;
      allowedExtensions: string[];
      maximumMarks: number;
      dueAt?: string;
    }
  ) =>
    requestJson<PracticalProjectTask>(`/api/examinations/practical/${encodeURIComponent(assessmentId)}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitProjectTask: (
    taskId: string,
    payload: { content?: string; url?: string; changeDescription?: string }
  ) =>
    requestJson<unknown>(`/api/examinations/practical/tasks/${encodeURIComponent(taskId)}/submissions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reviewSubmission: (
    submissionId: string,
    payload: {
      reviewStatus: PracticalProjectReview['reviewStatus'];
      marksAwarded: number | null;
      feedback: string;
    }
  ) =>
    requestJson<PracticalProjectReview>(
      `/api/examinations/practical/submissions/${encodeURIComponent(submissionId)}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};
