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

export interface Me {
  authenticated: boolean;
  displayName?: string;
  fullName?: string;
  role?: string;
  email?: string;
}

export interface NotificationItem {
  id: string | number;
  title: string;
  message?: string;
  body?: string;
  read?: boolean;
  createdAt?: string;
}

export interface TimetableSlot {
  id: string;
  unitCode: string;
  unitTitle: string;
  courseName?: string;
  classGroupId?: string;
  lecturerName?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  roomName?: string;
  sessionType?: string;
  isToday?: boolean;
}

export interface StudentTimetableResponse {
  studentRegNo: string;
  programmeName: string | null;
  slots: TimetableSlot[];
}

export interface FeeStatementEntry {
  id: string;
  date: string;
  description: string;
  reference: string;
  type: 'CHARGE' | 'PAYMENT';
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface FeeTermInvoice {
  invoiceNumber: string;
  termLabel: string;
  academicYear: string;
  dueDate?: string;
  totalBilled: number;
  totalCredited: number;
  balanceDue: number;
  status: 'PAID' | 'PARTIAL' | 'DUE';
}

export interface MpesaReceiptSummary {
  paymentId: string;
  mpesaReceiptNumber: string;
  receiptNumber: string;
  amount: number;
  paidAt: string;
  status: string;
}

export interface StudentFeeStatementResponse {
  account?: {
    studentRegNo?: string;
    studentName?: string;
    programme?: string;
    termLabel?: string;
    academicYear?: string;
  };
  totalFees: number;
  totalPaid: number;
  outstandingBalance: number;
  entries?: FeeStatementEntry[];
  termInvoices?: FeeTermInvoice[];
  mpesaVerifications?: MpesaReceiptSummary[];
}

export const api = {
  login: (identifier: string, password: string) =>
    call<unknown>('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password, rememberMe: true }) }),
  logout: () => call<unknown>('/api/auth/logout', { method: 'POST' }),
  me: () => call<Me>('/api/auth/me'),
  notifications: () => call<{ items: NotificationItem[]; unreadCount: number }>('/api/notifications'),
  timetable: () => call<StudentTimetableResponse>('/api/student/academic/timetable'),
  feeStatement: () => call<StudentFeeStatementResponse>('/api/student/fees/statement'),
};
