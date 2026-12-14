import type { CollegeCalendarEvent } from '../types/calendar.types';

const API_BASE = '/api/calendar';

interface ApiResponse<T> { success: boolean; data: T; error?: string; }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const payload = await response.json() as ApiResponse<T>;
  if (!response.ok || !payload.success) throw new Error(payload.error || 'Calendar request failed.');
  return payload.data;
}

export const calendarApi = {
  list(input: { from: Date; to: Date; includeLinkedEvents?: boolean }): Promise<CollegeCalendarEvent[]> {
    const params = new URLSearchParams({ from: input.from.toISOString(), to: input.to.toISOString(), includeLinkedEvents: String(input.includeLinkedEvents ?? true) });
    return request(`/?${params.toString()}`);
  },
  get(eventId: string): Promise<CollegeCalendarEvent> {
    return request(`/${encodeURIComponent(eventId)}`);
  },
  create(input: Record<string, unknown>) {
    return request<CollegeCalendarEvent>('/', { method: 'POST', body: JSON.stringify(input) });
  },
  update(eventId: string, input: Record<string, unknown>) {
    return request<CollegeCalendarEvent>(`/${encodeURIComponent(eventId)}`, { method: 'PATCH', body: JSON.stringify(input) });
  },
  cancel(eventId: string) {
    return request<CollegeCalendarEvent>(`/${encodeURIComponent(eventId)}/cancel`, { method: 'POST', body: JSON.stringify({}) });
  },
};
