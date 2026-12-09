import {
  StudentAssessmentStatus,
  StudentPortalSection,
} from '../../../../types/studentPortal';
import type { ExamSession } from '../../exams/secure/examTypes';

export interface ExamWorkspaceProps {
  onNavigate: (section: StudentPortalSection) => void;
  onNotify: (type: 'ok' | 'err', message: string) => void;
  onRefresh: () => void;
  onSwitchPortal?: (role: string) => void;
  onLaunchSecureExam?: (session: ExamSession) => void;
}

export async function examWorkspaceFetch<T>(
  url: string,
  init?: RequestInit
): Promise<T | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(url, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      ...init,
    });
    const body = (await res.json().catch(() => null)) as
      | { success?: boolean; data?: T }
      | null;
    if (!res.ok || !body?.success) return null;
    return body.data ?? null;
  } catch {
    return null;
  }
}

export function getStatusTextClasses(status: StudentAssessmentStatus | string): string {
  const norm = status.toLowerCase();
  if (norm === 'marked' || norm === 'released' || norm === 'completed' || norm === 'submitted') {
    return norm === 'submitted'
      ? 'text-[#1769AA] dark:text-blue-400'
      : 'text-emerald-700 dark:text-emerald-400';
  }
  if (norm === 'in progress' || norm === 'in_progress' || norm === 'available') {
    return 'text-sky-700 dark:text-sky-400';
  }
  if (norm === 'overdue') {
    return 'text-red-700 dark:text-red-400';
  }
  if (norm === 'upcoming' || norm === 'scheduled') {
    return 'text-slate-600 dark:text-slate-300';
  }
  return 'text-amber-700 dark:text-amber-400';
}

export function formatCountdownLabel(deadlineIso?: string | null): string {
  if (!deadlineIso) return 'Scheduled';
  const target = new Date(deadlineIso).getTime();
  if (Number.isNaN(target)) return 'Scheduled';
  const diffMs = target - Date.now();
  if (diffMs < 0) {
    const overdueDays = Math.max(1, Math.floor(Math.abs(diffMs) / 86400000));
    return `${overdueDays}d overdue`;
  }
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  if (days >= 1) return `${days}d ${hours}h left`;
  const mins = Math.max(1, Math.floor((diffMs % 3600000) / 60000));
  return `${hours}h ${mins}m left`;
}
