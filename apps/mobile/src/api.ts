import Constants from 'expo-constants';

/**
 * The portal uses an HttpOnly session cookie. React Native's networking stack keeps
 * cookies per host automatically, so every call just sets credentials: 'include'.
 * Set the server address in app.json -> expo.extra.apiBaseUrl (must be https in production).
 */
const BASE = String((Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined)?.apiBaseUrl ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      credentials: 'include',
      ...init,
      headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...init?.headers },
    });
  } catch {
    throw new ApiError('Cannot reach the portal. Check your internet connection.', 0);
  }
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string } | null;
  if (!res.ok || !json?.success) throw new ApiError(json?.error ?? `Request failed (${res.status}).`, res.status);
  return json.data as T;
}

export interface Me { authenticated: boolean; displayName?: string; fullName?: string; role?: string; email?: string }
export interface NotificationItem { id: string | number; title: string; message?: string; body?: string; read?: boolean; createdAt?: string }

export const api = {
  login: (identifier: string, password: string) =>
    call<unknown>('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password, rememberMe: true }) }),
  logout: () => call<unknown>('/api/auth/logout', { method: 'POST' }),
  me: () => call<Me>('/api/auth/me'),
  notifications: () => call<{ items: NotificationItem[]; unreadCount: number }>('/api/notifications'),
  timetable: () => call<unknown>('/api/student/academic/timetable'),
  feeStatement: () => call<unknown>('/api/student/fees/statement'),
};
