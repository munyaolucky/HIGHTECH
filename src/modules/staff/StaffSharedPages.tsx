import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  CheckCircle2,
  Download,
  FileText,
  LayoutGrid,
  LifeBuoy,
  Lock,
  Mail,
  Moon,
  Plus,
  Send,
  Settings,
  Star,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import {
  DEFAULT_WIDGET_ORDER,
  type DashboardWidgetId,
  type NavNode,
  type UserUiPreferences,
} from '../../config/navigationTree';
import {
  ALL_STAFF_ROLES,
  STAFF_ACCOUNTS,
  type StaffRole,
  type StaffUserAccount,
} from '../../config/staff-navigation';
import { useTheme } from '../../context/ThemeContext';
import { buildSafeCsv } from '../../lib/csv';
import type {
  GeneralSupportTicket,
  SupportTicketCategory,
} from '../../types/aiSupportCentre';
import AccountRoleWorkspace from '../../components/portal/AccountRoleWorkspace';
import {
  StaffButton,
  StaffPageHeader,
  StaffPermissionNotice,
  StaffSearchToolbar,
  StaffStatusTag,
  type StaffTaskStatus,
} from './components/StaffDashboardUI';
import TaskAssigneeAutocomplete, {
  type AssignableUserOption,
} from './components/TaskAssigneeAutocomplete';
import TaskPerformanceDashboard, {
  type TaskPerformanceReport,
} from './components/TaskPerformanceDashboard';

interface ServerStaffMessageItem {
  id: string;
  fromUserId: string;
  fromRole: StaffRole;
  fromName: string;
  toRole: StaffRole;
  subject: string;
  body: string;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

interface ServerNotificationItem {
  id: string;
  category: string;
  priority: string;
  title: string;
  message: string;
  actionUrl?: string | null;
  senderName?: string | null;
  readAt?: string | null;
  createdAt: string;
}

interface ServerDocumentItem {
  id: string;
  referenceNumber?: string;
  documentNumber?: string;
  title: string;
  category: string;
  confidentiality: string;
  status: string;
  campusName?: string;
  ownerId?: string;
}

export function StaffProfilePage({ user }: { user: StaffUserAccount }) {
  const [phone, setPhone] = useState('');
  const [office, setOffice] = useState(user.campus);
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/staff/me', { credentials: 'include' })
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json?.success || !json.data) return;
        setPhone(json.data.phone ?? '');
        setOffice(json.data.officeLocation ?? user.campus);
        setBio(json.data.bio ?? '');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user.role, user.campus]);

  const handleSaveProfile = async () => {
    setSaving(true);
    setSavedNotice(null);
    setErrorNotice(null);
    try {
      const res = await fetch('/api/staff/me', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, officeLocation: office, bio }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorNotice(json.error || 'Unable to update staff profile.');
      } else {
        setSavedNotice('Staff profile details saved to server.');
      }
    } catch {
      setErrorNotice('Network error while saving profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="My Staff Profile"
        description="Manage your permitted contact details, office location, and review authorized role boundaries."
        breadcrumb="My Profile"
      />

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1.4fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#102D50] text-lg font-extrabold text-[#E8B44A]">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#102D50] dark:text-white truncate">
                {user.fullName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.roleTitle} · <span className="font-mono">{user.employeeNumber}</span>
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="flex justify-between gap-2 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Email</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-100">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-2 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Department</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-100">{user.department}</dd>
            </div>
            <div className="flex justify-between gap-2 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Primary Campus</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-100">{user.campus}</dd>
            </div>
            <div className="flex justify-between gap-2 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Authorized Campuses</dt>
              <dd className="text-right font-medium text-slate-800 dark:text-slate-100">
                {user.allowedCampuses.join(', ')}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-[#102D50] dark:text-white">
            <User size={18} />
            <span>Permitted Contact &amp; Office Details</span>
          </div>

          {savedNotice && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 size={15} /> {savedNotice}
            </div>
          )}
          {errorNotice && (
            <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-2.5 text-xs font-semibold text-red-800 dark:text-red-300">
              {errorNotice}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Extension / Work Phone
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Office Location
              <input
                type="text"
                value={office}
                onChange={(e) => setOffice(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Role Responsibility Summary
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
            />
          </label>

          <div className="flex justify-end">
            <StaffButton disabled={saving} onClick={handleSaveProfile}>
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </StaffButton>
          </div>
        </section>
      </div>

      <StaffPermissionNotice
        roleTitle={user.roleTitle}
        dataScopeSummary={user.dataScopeSummary}
        restrictedFrom={user.restrictedFrom}
      />

      <AccountRoleWorkspace roleOverride={user.role} compact />
    </div>
  );
}

type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
type TaskVisibility = 'PRIVATE' | 'ASSIGNEE' | 'DEPARTMENT' | 'CAMPUS';
type TaskRecurrence = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';

interface TaskCommentItem {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

interface TaskHistoryItem {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  note?: string;
  createdAt: string;
}

interface ApiTaskItem {
  id: string;
  title: string;
  description: string;
  dueAt?: string;
  status: StaffTaskStatus;
  priority?: TaskPriority;
  visibility?: TaskVisibility;
  recurrence?: TaskRecurrence;
  assignedToId?: string;
  assignedToName?: string;
  assignedToRole?: string;
  assignedToRegistrationNumber?: string;
  createdById?: string;
  createdByName?: string;
  sourceReferralId?: string | null;
  sourceModule?: string | null;
  parentTaskId?: string | null;
  escalatedAt?: string | null;
  reviewComment?: string | null;
  completionEvidence?: string[];
  comments?: TaskCommentItem[];
  history?: TaskHistoryItem[];
}

interface TaskDashboardSummary {
  totalVisible: number;
  assignedToMe: number;
  createdByMe: number;
  open: number;
  submitted: number;
  underReview: number;
  completed: number;
  overdue: number;
  critical: number;
}

interface TaskNotificationPreferences {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  dueReminderHours: number;
  overdueAlertEnabled: boolean;
}

interface TaskAlertItem {
  id: string;
  taskId: string;
  eventType: string;
  channels: string[];
  emailStatus?: string | null;
  title: string;
  message: string;
  readAt?: string | null;
  createdAt: string;
}

function priorityTextTone(priority?: string): string {
  switch (priority) {
    case 'CRITICAL':
      return 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300';
    case 'HIGH':
      return 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300';
    case 'LOW':
      return 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
    default:
      return 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-[#1769AA] dark:text-blue-300';
  }
}

export function StaffTasksPage({
  user,
  initialShowPerformance = true,
}: {
  user: StaffUserAccount;
  initialShowPerformance?: boolean;
}) {
  const titleInputRef = useRef<HTMLInputElement>(null);
  const [tasks, setTasks] = useState<ApiTaskItem[]>([]);
  const [summary, setSummary] = useState<TaskDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'MINE' | 'CREATED'>('ALL');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create & assign form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [due, setDue] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('NORMAL');
  const [visibility, setVisibility] = useState<TaskVisibility>('ASSIGNEE');
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('NONE');
  const [selectedAssignee, setSelectedAssignee] = useState<AssignableUserOption | null>(null);
  const [studentRegNo, setStudentRegNo] = useState('');

  // Inline card panels (using inline React state instead of browser dialogs)
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [activeRejectId, setActiveRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [activeEvidenceId, setActiveEvidenceId] = useState<string | null>(null);
  const [evidenceDocId, setEvidenceDocId] = useState('');
  const [activeSubtaskId, setActiveSubtaskId] = useState<string | null>(null);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [subtaskDue, setSubtaskDue] = useState('');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Task Performance dashboard + notification preferences
  const [showPerformancePanel, setShowPerformancePanel] = useState(initialShowPerformance);
  const [showOpsPanel, setShowOpsPanel] = useState(false);
  const [prefs, setPrefs] = useState<TaskNotificationPreferences | null>(null);
  const [workload, setWorkload] = useState<TaskPerformanceReport | null>(null);
  const [workloadLoading, setWorkloadLoading] = useState(false);
  const [workloadError, setWorkloadError] = useState<string | null>(null);
  const [taskAlerts, setTaskAlerts] = useState<TaskAlertItem[]>([]);

  const loadPerformanceReport = useCallback(async () => {
    setWorkloadLoading(true);
    setWorkloadError(null);
    try {
      const workRes = await fetch('/api/task-centre/reports/summary', {
        credentials: 'include',
      });
      const workJson = await workRes.json().catch(() => ({}));
      if (workRes.ok && workJson.success) {
        setWorkload(workJson.data as TaskPerformanceReport);
      } else {
        setWorkloadError(workJson.error || 'Unable to load task performance summary.');
      }
    } catch {
      setWorkloadError('Network error loading task performance summary.');
    } finally {
      setWorkloadLoading(false);
    }
  }, []);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (filter !== 'ALL') qs.set('status', filter);
      if (priorityFilter !== 'ALL') qs.set('priority', priorityFilter);
      if (scopeFilter === 'MINE') qs.set('assignedToMe', 'true');
      if (scopeFilter === 'CREATED') qs.set('createdByMe', 'true');

      const [listRes, dashRes] = await Promise.all([
        fetch(`/api/task-centre?${qs.toString()}`, { credentials: 'include' }),
        fetch('/api/task-centre/dashboard', { credentials: 'include' }),
      ]);
      const [listJson, dashJson] = await Promise.all([listRes.json(), dashRes.json()]);

      if (listRes.ok && listJson.success) {
        setTasks(Array.isArray(listJson.data) ? listJson.data : []);
      } else if (!listRes.ok) {
        setNotice({ type: 'err', text: listJson.error || 'Unable to load task queue.' });
      }
      if (dashRes.ok && dashJson.success) {
        setSummary(dashJson.data);
      }
    } catch {
      setNotice({ type: 'err', text: 'Network error loading tasks.' });
    } finally {
      setLoading(false);
    }
  }, [search, filter, priorityFilter, scopeFilter]);

  const loadOpsDetails = useCallback(async () => {
    try {
      const [prefRes, notifRes] = await Promise.all([
        fetch('/api/task-centre/preferences', { credentials: 'include' }),
        fetch('/api/task-centre/notifications', { credentials: 'include' }),
      ]);
      const [prefJson, notifJson] = await Promise.all([
        prefRes.json(),
        notifRes.json(),
      ]);
      if (prefRes.ok && prefJson.success) setPrefs(prefJson.data);
      if (notifRes.ok && notifJson.success && Array.isArray(notifJson.data)) {
        setTaskAlerts(notifJson.data);
      }
    } catch {
      // Ignore silent background load errors
    }
    await loadPerformanceReport();
  }, [loadPerformanceReport]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (showPerformancePanel || showOpsPanel) {
      void loadPerformanceReport();
    }
  }, [showPerformancePanel, showOpsPanel, loadPerformanceReport]);

  useEffect(() => {
    if (showOpsPanel) {
      void loadOpsDetails();
    }
  }, [showOpsPanel, loadOpsDetails]);

  const handleCreateTask = async () => {
    setNotice(null);
    const payload: Record<string, unknown> = {
      title,
      description,
      dueAt: due || undefined,
      priority,
      visibility,
      recurrence,
    };

    if (selectedAssignee) {
      payload.assignedToId = selectedAssignee.id;
      payload.assignedToName = selectedAssignee.fullName;
      payload.assignedToRole = selectedAssignee.role;
      if (selectedAssignee.registrationNumber) {
        payload.assignedToRegistrationNumber = selectedAssignee.registrationNumber;
      }
      if (selectedAssignee.departmentId) {
        payload.departmentId = selectedAssignee.departmentId;
      }
      if (selectedAssignee.campusId) {
        payload.campusId = selectedAssignee.campusId;
      }
    } else if (studentRegNo.trim()) {
      payload.assignedToRegistrationNumber = studentRegNo.trim().toUpperCase();
      payload.assignedToRole = 'STUDENT';
    }

    const res = await fetch('/api/task-centre', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setNotice({ type: 'err', text: json.error || 'Could not create task.' });
      return;
    }

    setTitle('');
    setDescription('');
    setDue('');
    setPriority('NORMAL');
    setVisibility('ASSIGNEE');
    setRecurrence('NONE');
    setSelectedAssignee(null);
    setStudentRegNo('');
    setNotice({ type: 'ok', text: 'Task created and logged in Task Centre.' });
    await Promise.all([loadTasks(), loadPerformanceReport()]);
  };

  const handleStatusChange = async (
    taskId: string,
    nextStatus: StaffTaskStatus,
    note = '',
  ) => {
    setNotice(null);
    const res = await fetch(`/api/task-centre/${taskId}/status`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus, note }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setNotice({ type: 'err', text: json.error || 'Unable to transition task status.' });
      return;
    }
    setActiveRejectId(null);
    setRejectReason('');
    setNotice({ type: 'ok', text: `Task moved to ${nextStatus.replaceAll('_', ' ')}.` });
    await Promise.all([loadTasks(), loadPerformanceReport()]);
  };

  const handleAddComment = async (taskId: string) => {
    if (!commentText.trim()) return;
    setNotice(null);
    const res = await fetch(`/api/task-centre/${taskId}/comments`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: commentText }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setNotice({ type: 'err', text: json.error || 'Unable to post comment.' });
      return;
    }
    setCommentText('');
    setActiveCommentId(null);
    await loadTasks();
  };

  const handleAttachEvidence = async (taskId: string) => {
    if (!evidenceDocId.trim()) return;
    setNotice(null);
    const res = await fetch(`/api/task-centre/${taskId}/evidence`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId: evidenceDocId.trim() }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setNotice({ type: 'err', text: json.error || 'Unable to attach DMS evidence.' });
      return;
    }
    setEvidenceDocId('');
    setActiveEvidenceId(null);
    setNotice({ type: 'ok', text: 'DMS document evidence attached.' });
    await loadTasks();
  };

  const handleCreateSubtask = async (taskId: string) => {
    if (!subtaskTitle.trim()) return;
    setNotice(null);
    const res = await fetch(`/api/task-centre/${taskId}/subtasks`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: subtaskTitle.trim(),
        description: `Follow-up subtask under ${taskId}`,
        dueAt: subtaskDue || undefined,
        priority: 'NORMAL',
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setNotice({ type: 'err', text: json.error || 'Unable to create subtask.' });
      return;
    }
    setSubtaskTitle('');
    setSubtaskDue('');
    setActiveSubtaskId(null);
    setNotice({ type: 'ok', text: 'Subtask added.' });
    await loadTasks();
  };

  const handleDeleteTask = async (taskId: string) => {
    setNotice(null);
    const res = await fetch(`/api/task-centre/${taskId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setNotice({ type: 'err', text: json.error || 'Only pending or cancelled tasks can be deleted.' });
      return;
    }
    await loadTasks();
  };

  const handleEscalateOverdue = async () => {
    setNotice(null);
    const res = await fetch('/api/task-centre/escalate-overdue', {
      method: 'POST',
      credentials: 'include',
    });
    const json = await res.json();
    if (res.ok && json.success) {
      const hodCount = Number(json.data.hodNotificationsSent ?? 0);
      setNotice({
        type: 'ok',
        text: `Escalated ${json.data.escalatedCount} overdue task(s) and sent ${hodCount} department head alert(s).`,
      });
      await Promise.all([loadTasks(), loadOpsDetails()]);
    } else {
      setNotice({ type: 'err', text: json.error || 'Escalation failed.' });
    }
  };

  const handleRunReminders = async () => {
    setNotice(null);
    const res = await fetch('/api/task-centre/reminders/run', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        windowHours: prefs?.dueReminderHours ?? 24,
        includeOverdue: true,
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setNotice({
        type: 'ok',
        text: `Dispatched ${json.data.dispatchedCount} reminder(s) (${json.data.upcomingCount ?? 0} upcoming, ${json.data.overdueCount ?? 0} overdue).`,
      });
      await loadOpsDetails();
    } else {
      setNotice({ type: 'err', text: json.error || 'Reminder dispatch unavailable for this role.' });
    }
  };

  const handleMarkAlertRead = async (notificationId: string) => {
    const res = await fetch(`/api/task-centre/notifications/${notificationId}/read`, {
      method: 'POST',
      credentials: 'include',
    });
    if (res.ok) {
      setTaskAlerts((prev) =>
        prev.map((item) =>
          item.id === notificationId
            ? { ...item, readAt: new Date().toISOString() }
            : item,
        ),
      );
    }
  };

  const handleExportCsv = async () => {
    setNotice(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (filter !== 'ALL') qs.set('status', filter);
      if (priorityFilter !== 'ALL') qs.set('priority', priorityFilter);
      const res = await fetch(`/api/task-centre/reports/export.csv?${qs.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setNotice({ type: 'err', text: json.error || 'Failed to export tasks CSV.' });
        return;
      }
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `hitech-task-centre-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setNotice({ type: 'err', text: 'Failed to download CSV export.' });
    }
  };

  const handleSavePreferences = async () => {
    if (!prefs) return;
    const res = await fetch('/api/task-centre/preferences', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prefs),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setPrefs(json.data);
      setNotice({ type: 'ok', text: 'Task notification preferences saved.' });
    }
  };

  const subtasksByParent = tasks.reduce<Record<string, ApiTaskItem[]>>((acc, item) => {
    if (item.parentTaskId) {
      if (!acc[item.parentTaskId]) acc[item.parentTaskId] = [];
      acc[item.parentTaskId].push(item);
    }
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Task Centre & Workflow Queue"
        description={`Permission-scoped operational and academic follow-up tasks for ${user.roleTitle} (${tasks.length} shown).`}
        breadcrumb="Task Centre"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StaffButton
              variant="secondary"
              onClick={() => setShowPerformancePanel((prev) => !prev)}
            >
              <BarChart3 size={14} />{' '}
              {showPerformancePanel ? 'Hide Task Performance' : 'Task Performance'}
            </StaffButton>
            <StaffButton variant="secondary" onClick={handleEscalateOverdue}>
              Escalate Overdue
            </StaffButton>
            <StaffButton variant="secondary" onClick={handleRunReminders}>
              <Bell size={14} /> Run Due Reminders
            </StaffButton>
            <StaffButton variant="secondary" onClick={handleExportCsv}>
              <Download size={14} /> Export CSV
            </StaffButton>
            <StaffButton variant="secondary" onClick={() => setShowOpsPanel((prev) => !prev)}>
              <Settings size={14} /> {showOpsPanel ? 'Hide Alerts & Settings' : 'Alerts & Settings'}
            </StaffButton>
          </div>
        }
      />

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center justify-between ${
            notice.type === 'err'
              ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200'
              : 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Assigned to Me</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white">
              {Number(summary.assignedToMe ?? 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Queue</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1769AA] dark:text-blue-400">
              {Number(summary.open ?? 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Awaiting Review</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {Number(summary.submitted ?? 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
              {Number(summary.overdue ?? 0)}
            </p>
          </div>
        </div>
      )}

      {showPerformancePanel && (
        <TaskPerformanceDashboard
          data={workload}
          loading={workloadLoading}
          error={workloadError}
          onRetry={loadPerformanceReport}
          onCreateFirstTask={() => titleInputRef.current?.focus()}
        />
      )}

      {showOpsPanel && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <Bell size={16} className="text-[#1769AA]" /> Task Notification Preferences
            </h2>
            {prefs ? (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5 text-slate-700 dark:text-slate-200">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={prefs.inAppEnabled}
                      onChange={(e) => setPrefs({ ...prefs, inAppEnabled: e.target.checked })}
                    />
                    In-App Alerts
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={prefs.emailEnabled}
                      onChange={(e) => setPrefs({ ...prefs, emailEnabled: e.target.checked })}
                    />
                    Email Digest
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={prefs.smsEnabled}
                      onChange={(e) => setPrefs({ ...prefs, smsEnabled: e.target.checked })}
                    />
                    SMS Alerts
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={prefs.overdueAlertEnabled}
                      onChange={(e) =>
                        setPrefs({ ...prefs, overdueAlertEnabled: e.target.checked })
                      }
                    />
                    Overdue Escalations
                  </label>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <span>Due Reminder Window (hours)</span>
                    <input
                      type="number"
                      min={1}
                      max={168}
                      value={prefs.dueReminderHours}
                      onChange={(e) =>
                        setPrefs({
                          ...prefs,
                          dueReminderHours: Math.max(1, Number(e.target.value) || 24),
                        })
                      }
                      className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-mono tabular-nums"
                    />
                  </label>
                  <StaffButton onClick={handleSavePreferences}>Save Preferences</StaffButton>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Loading notification settings...
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <FileText size={16} className="text-[#1769AA]" /> Workload &amp; SLA Summary
            </h2>
            {workload ? (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
                    <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 block">
                      Avg Turnaround
                    </span>
                    <strong className="text-sm text-[#102D50] dark:text-white">
                      {workload.averageCompletionHours} hrs
                    </strong>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
                    <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 block">
                      Referral-Linked
                    </span>
                    <strong className="text-sm text-[#1769AA] dark:text-blue-400">
                      {workload.referralLinkedCount}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
                    <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 block">
                      Overdue Total
                    </span>
                    <strong className="text-sm text-red-700 dark:text-red-400">
                      {workload.overdueCount}
                    </strong>
                  </div>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-36 overflow-y-auto">
                  {workload.byAssignee.slice(0, 5).map((row) => (
                    <div
                      key={row.assigneeId}
                      className="py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {row.assigneeName}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                        {row.open} open · {row.completed} done · {row.overdue} overdue
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Loading workload metrics...
              </p>
            )}
          </section>

          <section className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <Bell size={16} className="text-[#1769AA]" /> Task Reminders &amp; Escalation Alerts
              </h2>
              <span className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {taskAlerts.filter((a) => !a.readAt).length} unread
              </span>
            </div>
            {taskAlerts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No recent task reminders or department escalation alerts.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
                {taskAlerts.slice(0, 12).map((alert) => (
                  <div
                    key={alert.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {alert.title}
                        </span>
                        <span className="rounded-md border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                          {alert.channels.join(' · ')}
                        </span>
                        {alert.eventType === 'TASK_CRITICAL_ESCALATED' && (
                          <span className="rounded-md border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-1.5 py-0.5 text-[10px] font-mono font-bold text-red-700 dark:text-red-300">
                            CRITICAL HOD ALERT
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{alert.message}</p>
                    </div>
                    {!alert.readAt && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAlertRead(alert.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <StaffSearchToolbar
            search={search}
            onSearch={setSearch}
            placeholder="Search tasks, student reg no, assignee..."
            filterOptions={[
              'ALL',
              'PENDING',
              'IN_PROGRESS',
              'SUBMITTED',
              'UNDER_REVIEW',
              'URGENT',
              'COMPLETED',
              'REJECTED',
            ]}
            activeFilter={filter}
            onFilterChange={setFilter}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <option value="ALL">All Priorities</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="NORMAL">Normal</option>
                  <option value="LOW">Low</option>
                </select>
                <select
                  aria-label="Filter by task ownership"
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value as 'ALL' | 'MINE' | 'CREATED')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <option value="ALL">All Scoped Tasks</option>
                  <option value="MINE">Assigned to Me</option>
                  <option value="CREATED">Created by Me</option>
                </select>
              </div>
            }
          />

          {loading && tasks.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading tasks...
            </div>
          ) : tasks.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching tasks found for this scope.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map((task) => {
                const evidenceCount = task.completionEvidence?.length ?? 0;
                const commentCount = task.comments?.length ?? 0;
                const childSubtasks = subtasksByParent[task.id] || [];
                const canDelete = task.status === 'PENDING' || task.status === 'CANCELLED';

                return (
                  <div key={task.id} className="py-4 space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {task.title}
                          </p>
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-mono font-bold whitespace-nowrap ${priorityTextTone(
                              task.priority,
                            )}`}
                          >
                            {task.priority || 'NORMAL'}
                          </span>
                          {task.sourceReferralId && (
                            <span className="inline-flex items-center rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 text-[10px] font-mono font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                              Referral Linked
                            </span>
                          )}
                          {task.parentTaskId && (
                            <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              Subtask
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {task.description}
                        </p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {task.assignedToName && <span>Assignee: {task.assignedToName}</span>}
                          {task.assignedToRegistrationNumber && (
                            <span>Reg: {task.assignedToRegistrationNumber}</span>
                          )}
                          {task.dueAt && <span>Due: {task.dueAt.slice(0, 10)}</span>}
                          {task.recurrence && task.recurrence !== 'NONE' && (
                            <span>Repeats: {task.recurrence}</span>
                          )}
                          {evidenceCount > 0 && <span>{evidenceCount} evidence file(s)</span>}
                          {childSubtasks.length > 0 && (
                            <span>{childSubtasks.length} subtask(s)</span>
                          )}
                        </div>
                        {task.reviewComment && (
                          <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-1.5">
                            Reviewer note: {task.reviewComment}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <StaffStatusTag status={task.status} />

                        {(task.status === 'PENDING' || task.status === 'URGENT') && (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(task.id, 'IN_PROGRESS')}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            Start
                          </button>
                        )}

                        {(task.status === 'IN_PROGRESS' || task.status === 'REJECTED') && (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(task.id, 'SUBMITTED')}
                            className="rounded-lg bg-[#1769AA] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#12568E] whitespace-nowrap shrink-0"
                          >
                            Submit
                          </button>
                        )}

                        {task.status === 'SUBMITTED' && (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(task.id, 'UNDER_REVIEW')}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            Start Review
                          </button>
                        )}

                        {task.status === 'UNDER_REVIEW' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleStatusChange(
                                  task.id,
                                  'COMPLETED',
                                  'Approved after review.',
                                )
                              }
                              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveRejectId(activeRejectId === task.id ? null : task.id);
                                setRejectReason('');
                              }}
                              className="rounded-lg border border-red-200 dark:border-red-800 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            aria-label={`Delete task ${task.title}`}
                            onClick={() => void handleDeleteTask(task.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    {activeRejectId === task.id && (
                      <div className="flex flex-col sm:flex-row gap-2 rounded-xl border border-red-200 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 p-3">
                        <input
                          type="text"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Enter rejection reason (min 5 characters)..."
                          className="flex-1 rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void handleStatusChange(task.id, 'REJECTED', rejectReason)
                            }
                            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                          >
                            Confirm Return
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveRejectId(null);
                              setRejectReason('');
                            }}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveEvidenceId(activeEvidenceId === task.id ? null : task.id);
                          setEvidenceDocId('');
                        }}
                        className="hover:text-[#1769AA] dark:hover:text-blue-400 whitespace-nowrap"
                      >
                        Evidence ({evidenceCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSubtaskId(activeSubtaskId === task.id ? null : task.id);
                          setSubtaskTitle('');
                        }}
                        className="hover:text-[#1769AA] dark:hover:text-blue-400 whitespace-nowrap"
                      >
                        + Subtask ({childSubtasks.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCommentId(activeCommentId === task.id ? null : task.id);
                          setCommentText('');
                        }}
                        className="hover:text-[#1769AA] dark:hover:text-blue-400 whitespace-nowrap"
                      >
                        Comments ({commentCount})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId(expandedHistoryId === task.id ? null : task.id)
                        }
                        className="hover:text-[#1769AA] dark:hover:text-blue-400 whitespace-nowrap"
                      >
                        Audit Trail ({task.history?.length ?? 0})
                      </button>
                    </div>

                    {activeEvidenceId === task.id && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2">
                        {evidenceCount > 0 && (
                          <div className="space-y-1 text-xs">
                            {task.completionEvidence!.map((docId) => (
                              <div
                                key={docId}
                                className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200"
                              >
                                <span className="font-mono text-[11px] font-medium">
                                  DMS Document: {docId}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={evidenceDocId}
                            onChange={(e) => setEvidenceDocId(e.target.value)}
                            placeholder="Enter DMS document ID (e.g. doc-seed-001)"
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono"
                          />
                          <StaffButton onClick={() => void handleAttachEvidence(task.id)}>
                            Attach DMS Evidence
                          </StaffButton>
                        </div>
                      </div>
                    )}

                    {activeSubtaskId === task.id && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={subtaskTitle}
                            onChange={(e) => setSubtaskTitle(e.target.value)}
                            placeholder="Subtask title..."
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                          />
                          <input
                            type="date"
                            value={subtaskDue}
                            onChange={(e) => setSubtaskDue(e.target.value)}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
                          />
                          <StaffButton onClick={() => void handleCreateSubtask(task.id)}>
                            Add Subtask
                          </StaffButton>
                        </div>
                      </div>
                    )}

                    {activeCommentId === task.id && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2">
                        {(task.comments ?? []).map((c) => (
                          <div key={c.id} className="text-xs text-slate-700 dark:text-slate-200">
                            <span className="font-semibold">{c.authorName}</span>: {c.body}
                          </div>
                        ))}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Add progress comment..."
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                          />
                          <StaffButton onClick={() => void handleAddComment(task.id)}>
                            Post
                          </StaffButton>
                        </div>
                      </div>
                    )}

                    {expandedHistoryId === task.id && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1.5 text-[11px]">
                        {(task.history ?? []).map((entry) => (
                          <div
                            key={entry.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300"
                          >
                            <span>
                              <strong className="text-slate-800 dark:text-slate-100">
                                {entry.action}
                              </strong>{' '}
                              by {entry.actorName}
                              {entry.fromStatus && entry.toStatus
                                ? ` (${entry.fromStatus} → ${entry.toStatus})`
                                : ''}
                              {entry.note ? ` · ${entry.note}` : ''}
                            </span>
                            <span className="font-mono tabular-nums text-slate-400">
                              {new Date(entry.createdAt).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Plus size={17} /> Create &amp; Assign Task
          </h2>

          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Task Title
            <input
              ref={titleInputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Verify trimester registration forms"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
            />
          </label>

          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Description
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Operational steps or reference code..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
            />
          </label>

          <TaskAssigneeAutocomplete
            selectedAssignee={selectedAssignee}
            onSelect={(item) => {
              setSelectedAssignee(item);
              if (item?.registrationNumber) {
                setStudentRegNo(item.registrationNumber);
              } else {
                setStudentRegNo('');
              }
            }}
          />

          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Student Registration No (optional direct assignment)
            <input
              type="text"
              value={studentRegNo}
              onChange={(e) => setStudentRegNo(e.target.value)}
              placeholder="e.g. HCA/STU/2026/001"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Due Date
              <input
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Priority
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="LOW">Low</option>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Visibility Scope
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as TaskVisibility)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="ASSIGNEE">Assignee &amp; Creator</option>
                <option value="DEPARTMENT">Department Scope</option>
                <option value="CAMPUS">Campus Scope</option>
                <option value="PRIVATE">Private</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Recurrence
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="NONE">One-Time</option>
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="TERMLY">Termly</option>
              </select>
            </label>
          </div>

          <StaffButton onClick={handleCreateTask}>Create Task</StaffButton>
        </section>
      </div>
    </div>
  );
}

export function StaffMessagesPage({ user }: { user: StaffUserAccount }) {
  const [messages, setMessages] = useState<ServerStaffMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [toRole, setToRole] = useState<StaffRole>('REGISTRAR');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/staff/messages', { credentials: 'include' });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data?.items)) {
        setMessages(json.data.items);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Internal Staff Messages"
        description="Role-to-role college correspondence and handover notes."
        breadcrumb="Messages"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Mail size={17} /> Inbox &amp; Sent Threads
          </h2>
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading staff correspondence...
            </p>
          ) : messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No messages for {user.roleTitle} yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {messages.map((m) => (
                <div key={m.id} className="py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {m.subject}
                    </span>
                    <StaffStatusTag
                      status={
                        m.fromRole === user.role
                          ? 'SENT'
                          : m.read
                          ? 'READ'
                          : 'UNREAD'
                      }
                    />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    From: {m.fromName} · To: {STAFF_ACCOUNTS[m.toRole]?.roleTitle ?? m.toRole}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{m.body}</p>
                  {!m.read && m.toRole === user.role && (
                    <button
                      type="button"
                      onClick={() => {
                        void fetch(`/api/staff/messages/${encodeURIComponent(m.id)}/read`, {
                          method: 'PATCH',
                          credentials: 'include',
                        })
                          .then((res) => res.json())
                          .then((json) => {
                            if (json?.success) {
                              setMessages((prev) =>
                                prev.map((item) =>
                                  item.id === m.id ? { ...item, read: true } : item
                                )
                              );
                            }
                          });
                      }}
                      className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Send size={16} /> Compose Staff Memo
          </h2>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Recipient Office / Role
            <select
              value={toRole}
              onChange={(e) => setToRole(e.target.value as StaffRole)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              {ALL_STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {STAFF_ACCOUNTS[r].roleTitle} ({r.replaceAll('_', ' ')})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Subject
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Memo subject..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Message
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Enter official office communication..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <StaffButton
            disabled={sending}
            onClick={async () => {
              setSending(true);
              setFeedback(null);
              try {
                const res = await fetch('/api/staff/messages', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ toRole, subject, body }),
                });
                const json = await res.json().catch(() => null);
                if (res.ok && json?.success) {
                  setSubject('');
                  setBody('');
                  setFeedback('Internal memo dispatched.');
                  await loadMessages();
                } else {
                  setFeedback(json?.error ?? 'Unable to send message.');
                }
              } catch {
                setFeedback('Network error while dispatching internal memo.');
              } finally {
                setSending(false);
              }
            }}
          >
            <Send size={14} /> {sending ? 'Sending...' : 'Send Memo'}
          </StaffButton>
        </section>
      </div>
    </div>
  );
}

export function StaffNotificationsPage() {
  const [items, setItems] = useState<ServerNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications?archived=false', { credentials: 'include' });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data?.items)) {
        setItems(json.data.items);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Notifications"
        description="Institutional notices, security alerts, and workflow reminders."
        breadcrumb="Notifications"
        actions={
          <StaffButton
            variant="secondary"
            disabled={items.every((n) => Boolean(n.readAt))}
            onClick={async () => {
              const res = await fetch('/api/notifications/read-all', {
                method: 'POST',
                credentials: 'include',
              });
              if (res.ok) {
                const nowIso = new Date().toISOString();
                setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? nowIso })));
              }
            }}
          >
            Mark All Read
          </StaffButton>
        }
      />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading notifications...
          </p>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No notifications found for your account.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((n) => {
              const isRead = Boolean(n.readAt);
              return (
                <div
                  key={n.id}
                  className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-[#eef4fd] dark:bg-slate-800 p-2 text-[#1769AA] dark:text-blue-400">
                      <Bell size={16} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{n.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {String(n.createdAt ?? '').slice(0, 10)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {n.message}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StaffStatusTag status={isRead ? 'READ' : 'UNREAD'} />
                    {!isRead && (
                      <StaffButton
                        variant="secondary"
                        onClick={async () => {
                          const res = await fetch(
                            `/api/notifications/${encodeURIComponent(n.id)}/read`,
                            {
                              method: 'POST',
                              credentials: 'include',
                            }
                          );
                          if (res.ok) {
                            setItems((prev) =>
                              prev.map((item) =>
                                item.id === n.id
                                  ? { ...item, readAt: new Date().toISOString() }
                                  : item
                              )
                            );
                          }
                        }}
                      >
                        Mark read
                      </StaffButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function StaffDocumentsPage({ user }: { user: StaffUserAccount }) {
  const [search, setSearch] = useState('');
  const [docs, setDocs] = useState<ServerDocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/documents?pageSize=50', { credentials: 'include' })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json?.success && Array.isArray(json.data?.items)) {
          setDocs(json.data.items);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  const visibleDocs = docs.filter((d) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const ref = (d.referenceNumber || d.documentNumber || d.id).toLowerCase();
    return d.title.toLowerCase().includes(q) || ref.includes(q);
  });

  const exportCsv = () => {
    const csv = buildSafeCsv(
      ['Reference', 'Title', 'Category', 'Confidentiality', 'Status', 'Campus'],
      visibleDocs.map((d) => [
        d.referenceNumber || d.documentNumber || d.id,
        d.title,
        d.category,
        d.confidentiality,
        d.status,
        d.campusName || 'Institution-wide',
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hitech-staff-documents-${user.role.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadNotice(`Exported ${visibleDocs.length} authorized document records to CSV.`);
  };

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="College Documents"
        description="Permission-filtered institutional policies, accreditation forms, and departmental manuals."
        breadcrumb="Documents"
        actions={
          <StaffButton variant="secondary" onClick={exportCsv}>
            <Download size={15} /> Export Authorized List (CSV)
          </StaffButton>
        }
      />

      {downloadNotice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {downloadNotice}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <StaffSearchToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Search document reference or title..."
        />

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading authorized documents...
          </p>
        ) : visibleDocs.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No matching documents available for your role scope.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 pr-4">Reference</th>
                  <th className="py-3 pr-4">Title</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4">Confidentiality</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleDocs.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#1769AA] dark:text-blue-400">
                      {d.referenceNumber || d.documentNumber || d.id}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                        <FileText size={15} className="text-slate-400 shrink-0" />
                        <span>{d.title}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                      {d.category}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {d.confidentiality}
                    </td>
                    <td className="py-3">
                      <StaffStatusTag status={d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function StaffSupportPage({ user }: { user: StaffUserAccount }) {
  void user;
  const [tickets, setTickets] = useState<GeneralSupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [category, setCategory] = useState<SupportTicketCategory>('PORTAL_TECH');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/support/state', { credentials: 'include' });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data?.tickets)) {
        setTickets(json.data.tickets);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Staff Help & Support Centre"
        description="Submit ICT/portal tickets and view requester-visible updates (internal support notes remain restricted to IT Support)."
        breadcrumb="Support Centre"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <LifeBuoy size={17} /> Active Support Tickets
          </h2>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading support tickets...
            </p>
          ) : tickets.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No active support tickets in your queue.
            </p>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#1769AA] dark:text-blue-400 mr-2">
                        {t.ticketRef}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {t.subject}
                      </span>
                    </div>
                    <StaffStatusTag status={t.status} />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{t.description}</p>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Requester: {t.requesterName} · Priority: {t.priority} · Visible replies:{' '}
                    {t.messages.length}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white">
            Open New Support Ticket
          </h2>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="PORTAL_TECH">Portal &amp; Network Technical</option>
              <option value="ACCOUNT_ACCESS">Account Access &amp; MFA</option>
              <option value="EXAMS_RESULTS">Examinations &amp; CBT</option>
              <option value="FEES_INVOICING">Fees &amp; Billing</option>
              <option value="HOSTEL_GENERAL">Facilities &amp; Campus</option>
              <option value="DOCUMENTS">Documents &amp; Records</option>
              <option value="LIBRARY_ELEARNING">Library &amp; E-Learning</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Subject
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief issue summary..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Description
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe steps or workstation location..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <StaffButton
            disabled={submitting}
            onClick={async () => {
              if (!subject.trim() || !description.trim()) {
                setFeedback('Provide a ticket subject and description.');
                return;
              }
              setSubmitting(true);
              setFeedback(null);
              try {
                const res = await fetch('/api/support/tickets', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ category, subject, description }),
                });
                const json = await res.json().catch(() => null);
                if (res.ok && json?.success) {
                  setSubject('');
                  setDescription('');
                  setFeedback(
                    `Ticket ${json.data?.ticketRef ?? ''} logged with system-assigned priority.`
                  );
                  await loadTickets();
                } else {
                  setFeedback(json?.error ?? 'Unable to create support ticket.');
                }
              } catch {
                setFeedback('Network error while submitting support ticket.');
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {submitting ? 'Submitting...' : 'Submit Support Ticket'}
          </StaffButton>
        </section>
      </div>
    </div>
  );
}

const WIDGET_LABELS: Record<DashboardWidgetId, string> = {
  stats: 'KPI Statistics Cards',
  workflow_indicators: 'Live Pending Workflow Indicators',
  performance_chart: 'Workspace Performance Bar Chart',
  tasks: 'Pending Tasks & Deadlines',
  activity: 'Recent Audit & Account Activity',
  calendar: 'Upcoming Calendar & Exam Deadlines',
  approvals: 'Pending Approvals Summary',
  documents: 'Quick Actions & Recent Documents',
  quick_actions: 'Permitted Role Quick Actions',
};

export function StaffSettingsPage({
  user,
  preferences,
  permittedItems = [],
  onSavePreferences,
}: {
  user: StaffUserAccount;
  preferences?: UserUiPreferences;
  permittedItems?: NavNode[];
  onSavePreferences?: (patch: Partial<UserUiPreferences>) => Promise<void>;
}) {
  const { theme, toggleTheme } = useTheme();
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const density = preferences?.density ?? 'comfortable';
  const sidebarWidth = preferences?.sidebarWidth ?? 'standard';
  const sidebarCollapsed = preferences?.sidebarCollapsed ?? false;
  const language = preferences?.language ?? 'en';
  const defaultLandingPath = preferences?.defaultLandingPath ?? '/staff/dashboard';
  const hiddenWidgets = preferences?.hiddenWidgets ?? [];
  const widgetOrder = preferences?.widgetOrder?.length
    ? preferences.widgetOrder
    : DEFAULT_WIDGET_ORDER;
  const favorites = preferences?.favorites ?? [];

  async function applyPref(patch: Partial<UserUiPreferences>, message: string) {
    if (!onSavePreferences) return;
    setSaving(true);
    try {
      await onSavePreferences(patch);
      setNotice(message);
    } finally {
      setSaving(false);
    }
  }

  function moveWidget(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= widgetOrder.length) return;
    const copy = [...widgetOrder];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    void applyPref({ widgetOrder: copy }, 'Dashboard widget order saved.');
  }

  function toggleWidget(id: DashboardWidgetId) {
    const nextHidden = hiddenWidgets.includes(id)
      ? hiddenWidgets.filter((w) => w !== id)
      : [...hiddenWidgets, id];
    void applyPref({ hiddenWidgets: nextHidden }, 'Dashboard widget visibility updated.');
  }

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Workspace Personalization & Settings"
        description="Configure sidebar geometry, theme, layout density, language, default landing workspace, and dashboard widgets."
        breadcrumb="Account Settings / Workspace Personalization"
      />

      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 size={15} /> <span>{notice}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Settings size={17} /> Interface &amp; Navigation Preferences
          </h2>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Color Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Currently using {theme === 'dark' ? 'Dark' : 'Light'} mode across all portals.
              </p>
            </div>
            <StaffButton
              variant="secondary"
              onClick={() => {
                toggleTheme();
                void applyPref(
                  { themeMode: theme === 'dark' ? 'light' : 'dark' },
                  `Switched portal theme to ${theme === 'dark' ? 'Light' : 'Dark'} mode.`
                );
              }}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'}</span>
            </StaffButton>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Layout Density
              <select
                disabled={saving || !onSavePreferences}
                value={density}
                onChange={(e) =>
                  void applyPref(
                    { density: e.target.value as 'comfortable' | 'compact' },
                    'Layout density saved.'
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="comfortable">Comfortable (Recommended)</option>
                <option value="compact">Compact High-Density</option>
              </select>
            </label>

            <label className="block rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sidebar Width
              <select
                disabled={saving || !onSavePreferences}
                value={sidebarWidth}
                onChange={(e) =>
                  void applyPref(
                    { sidebarWidth: e.target.value as 'standard' | 'wide' },
                    'Sidebar width updated.'
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="standard">Standard (288px)</option>
                <option value="wide">Wide (320px)</option>
              </select>
            </label>

            <label className="block rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Interface Language
              <select
                disabled={saving || !onSavePreferences}
                value={language}
                onChange={(e) =>
                  void applyPref(
                    { language: e.target.value as 'en' | 'sw' },
                    'Language preference updated.'
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="en">English (EN)</option>
                <option value="sw">Kiswahili (SW)</option>
              </select>
            </label>

            <label className="block rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Default Landing Workspace
              <select
                disabled={saving || !onSavePreferences}
                value={defaultLandingPath}
                onChange={(e) =>
                  void applyPref(
                    { defaultLandingPath: e.target.value },
                    'Default landing page saved.'
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="/staff/dashboard">Dashboard Home</option>
                {permittedItems
                  .filter((i) => i.path !== '/staff/dashboard')
                  .map((item) => (
                    <option key={item.path} value={item.path}>
                      {item.label}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Start with Collapsed Icon Sidebar
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Maximize screen space for large academic or financial registers.
              </p>
            </div>
            <input
              type="checkbox"
              disabled={saving || !onSavePreferences}
              checked={sidebarCollapsed}
              onChange={(e) =>
                void applyPref(
                  { sidebarCollapsed: e.target.checked },
                  'Default sidebar state updated.'
                )
              }
              className="h-4 w-4 accent-[#1769AA]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Workflow Email Digest
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Receive morning summary of pending approvals in your role queue.
              </p>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="h-4 w-4 accent-[#1769AA]"
            />
          </label>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <LayoutGrid size={17} /> Dashboard Widgets &amp; Order
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Show, hide, or reorder sections on your Dashboard Home overview.
          </p>

          <div className="space-y-2">
            {widgetOrder.map((widgetId, idx) => {
              const isVisible = !hiddenWidgets.includes(widgetId);
              return (
                <div
                  key={widgetId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs"
                >
                  <label className="flex items-center gap-2.5 font-semibold text-slate-800 dark:text-slate-100 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={saving || !onSavePreferences}
                      checked={isVisible}
                      onChange={() => toggleWidget(widgetId)}
                      className="h-4 w-4 accent-[#1769AA]"
                    />
                    <span>{WIDGET_LABELS[widgetId] ?? widgetId}</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0 || saving || !onSavePreferences}
                      onClick={() => moveWidget(idx, -1)}
                      aria-label={`Move ${WIDGET_LABELS[widgetId]} up`}
                      className="rounded-md border border-slate-200 dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === widgetOrder.length - 1 || saving || !onSavePreferences}
                      onClick={() => moveWidget(idx, 1)}
                      aria-label={`Move ${WIDGET_LABELS[widgetId]} down`}
                      className="rounded-md border border-slate-200 dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="text-xs font-bold text-[#102D50] dark:text-white flex items-center gap-1.5">
              <Star size={14} className="text-amber-500" /> Pinned Sidebar Favorites ({favorites.length})
            </div>
            {favorites.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click the star beside any sidebar link to pin it here.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {favorites.map((favPath) => (
                  <button
                    key={favPath}
                    type="button"
                    disabled={saving || !onSavePreferences}
                    onClick={() =>
                      void applyPref(
                        { favorites: favorites.filter((f) => f !== favPath) },
                        'Removed pinned favorite.'
                      )
                    }
                    className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100"
                    title="Click to unpin"
                  >
                    {favPath} ×
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
          <Lock size={17} /> Active Role Permissions
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Explicit permission scopes bound to {user.roleTitle} ({user.employeeNumber}):
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {user.permissions.map((perm) => (
            <div
              key={perm}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 font-mono text-xs text-slate-700 dark:text-slate-200"
            >
              {perm}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
