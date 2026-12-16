import type { CollegeCountdown } from '../countdown/countdown.types';
import type {
  GraduateEligibility,
  GraduationClearance,
  GraduationClearanceDepartment,
  GraduationClearanceStatus,
  GraduationDashboardSummary,
  GraduationEvent,
  GraduationProgrammeItem,
  GraduationRegistration,
} from './graduation.types';
import type { ClearanceSummary } from './graduation.clearance';

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const payload = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string } | string;
  } | null;
  if (!res.ok || !payload?.success) {
    const msg =
      typeof payload?.error === 'string'
        ? payload.error
        : payload?.error?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return payload.data as T;
}

export interface StudentGraduationOverview {
  event: GraduationEvent | null;
  countdown: {
    completed: boolean;
    totalMilliseconds: number;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null;
  eligibility: GraduateEligibility | null;
  registration: GraduationRegistration | null;
  clearanceSummary: ClearanceSummary | null;
  registrationWindow: { open: boolean; reason?: string };
}

export const graduationApi = {
  // Part 6 — Countdowns
  getPublicCountdowns(params?: {
    surface?: string;
    limit?: number;
    includeCompleted?: boolean;
  }): Promise<CollegeCountdown[]> {
    const qs = new URLSearchParams();
    if (params?.surface) qs.set('surface', params.surface);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.includeCompleted) qs.set('includeCompleted', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiJson<CollegeCountdown[]>(`/api/college-events/countdowns${suffix}`);
  },

  getFeaturedCountdown(surface?: string): Promise<CollegeCountdown | null> {
    const suffix = surface ? `?surface=${encodeURIComponent(surface)}` : '';
    return apiJson<CollegeCountdown | null>(`/api/college-events/countdowns/featured${suffix}`);
  },

  listAdminCountdowns(): Promise<CollegeCountdown[]> {
    return apiJson<CollegeCountdown[]>('/api/college-events/countdowns/admin');
  },

  createCountdown(body: Record<string, unknown>): Promise<CollegeCountdown> {
    return apiJson<CollegeCountdown>('/api/college-events/countdowns', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateCountdown(id: string, body: Record<string, unknown>): Promise<CollegeCountdown> {
    return apiJson<CollegeCountdown>(`/api/college-events/countdowns/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  deleteCountdown(id: string): Promise<void> {
    return fetch(`/api/college-events/countdowns/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    }).then(async (res) => {
      if (!res.ok) throw new Error('Unable to delete countdown.');
    });
  },

  // Part 6/7 — Public graduation
  getPublicGraduation(): Promise<GraduationEvent | null> {
    return apiJson<GraduationEvent | null>('/api/college-events/graduation');
  },

  // Student self-service
  getMyGraduation(): Promise<StudentGraduationOverview> {
    return apiJson<StudentGraduationOverview>('/api/college-events/graduation/me');
  },

  registerForGraduation(
    eventId: string,
    body: { attendanceConfirmed: boolean; guestCount: number; gownSize?: string; remarks?: string }
  ): Promise<GraduationRegistration> {
    return apiJson<GraduationRegistration>(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}/register`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  // Staff administration
  listEvents(): Promise<GraduationEvent[]> {
    return apiJson<GraduationEvent[]>('/api/college-events/graduation/events');
  },

  createEvent(body: Record<string, unknown>): Promise<GraduationEvent> {
    return apiJson<GraduationEvent>('/api/college-events/graduation/events', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateEvent(eventId: string, body: Record<string, unknown>): Promise<GraduationEvent> {
    return apiJson<GraduationEvent>(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },

  addProgrammeItem(eventId: string, body: Record<string, unknown>): Promise<GraduationProgrammeItem> {
    return apiJson<GraduationProgrammeItem>(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}/programme`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  deleteProgrammeItem(eventId: string, itemId: string): Promise<void> {
    return fetch(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}/programme/${encodeURIComponent(itemId)}`,
      { method: 'DELETE', credentials: 'include' }
    ).then((res) => {
      if (!res.ok) throw new Error('Unable to delete programme item.');
    });
  },

  getDashboard(eventId: string): Promise<GraduationDashboardSummary> {
    return apiJson<GraduationDashboardSummary>(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}/dashboard`
    );
  },

  listEligibility(eventId: string): Promise<GraduateEligibility[]> {
    return apiJson<GraduateEligibility[]>(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}/eligibility`
    );
  },

  evaluateEligibility(eventId: string, body: Record<string, unknown>): Promise<GraduateEligibility> {
    return apiJson<GraduateEligibility>(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}/eligibility`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  approveEligibility(
    eventId: string,
    eligibilityId: string,
    body?: { awardClassification?: string; reviewNotes?: string }
  ): Promise<GraduateEligibility> {
    return apiJson<GraduateEligibility>(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}/eligibility/${encodeURIComponent(eligibilityId)}/approve`,
      { method: 'POST', body: JSON.stringify(body ?? {}) }
    );
  },

  listRegistrations(eventId: string): Promise<GraduationRegistration[]> {
    return apiJson<GraduationRegistration[]>(
      `/api/college-events/graduation/events/${encodeURIComponent(eventId)}/registrations`
    );
  },

  reviewRegistration(
    registrationId: string,
    body: { status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'; seatNumber?: string; remarks?: string }
  ): Promise<GraduationRegistration> {
    return apiJson<GraduationRegistration>(
      `/api/college-events/graduation/registrations/${encodeURIComponent(registrationId)}/review`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },

  updateClearance(
    registrationId: string,
    department: GraduationClearanceDepartment,
    body: { status: GraduationClearanceStatus; remarks?: string }
  ): Promise<GraduationClearance> {
    return apiJson<GraduationClearance>(
      `/api/college-events/graduation/registrations/${encodeURIComponent(registrationId)}/clearances/${encodeURIComponent(department)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },
};
