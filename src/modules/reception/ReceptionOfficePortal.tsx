import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  LogOut,
  Plus,
  Printer,
  QrCode,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { StaffUserAccount } from '../../config/staff-navigation';
import { COLLEGE_INFO } from '../../data/college';
import type {
  ReceptionAppointmentRecord,
  ReceptionBlacklistRecord,
  ReceptionBlacklistSeverity,
  ReceptionDepartment,
  ReceptionEnquirerType,
  ReceptionEnquiryCategory,
  ReceptionEnquiryChannel,
  ReceptionEnquiryRecord,
  ReceptionEnquiryStatus,
  ReceptionVisitorRecord,
} from '../../../server/modules/reception/reception.types';
import {
  StaffButton,
  StaffPageHeader,
  StaffStatCard,
  StaffStatusTag,
} from '../staff/components/StaffDashboardUI';

type ReceptionTab = 'overview' | 'visitors' | 'enquiries' | 'appointments' | 'security';

interface ReceptionOverviewData {
  kpis: {
    todaysVisitorsCount: number;
    currentlyInBuildingCount: number;
    expectedAppointmentsCount: number;
    pendingAppointmentsCount: number;
    pendingEnquiriesCount: number;
    urgentEnquiriesCount: number;
    activeBlacklistCount: number;
  };
  visitors: ReceptionVisitorRecord[];
  enquiries: ReceptionEnquiryRecord[];
  appointments: ReceptionAppointmentRecord[];
  blacklist: ReceptionBlacklistRecord[];
  auditLogs: Array<{
    id: string;
    actorName: string;
    actorRole: string;
    action: string;
    detail: string;
    createdAt: string;
  }>;
}

interface BlacklistAlertState {
  match: ReceptionBlacklistRecord;
  message: string;
  source: 'visitor' | 'appointment';
  appointmentId?: string;
}

const DEPARTMENT_LABELS: Record<ReceptionDepartment, string> = {
  ADMISSIONS: 'Admissions Office',
  REGISTRAR: 'Academic Registrar',
  FINANCE: 'Finance & Accounts',
  HR: 'Human Resources',
  STUDENT_AFFAIRS: 'Student Affairs',
  PRINCIPALS_OFFICE: "Principal's Office",
  GENERAL: 'General Front Desk',
};

const ENQUIRER_TYPE_LABELS: Record<ReceptionEnquirerType, string> = {
  PROSPECTIVE_STUDENT: 'Prospective Student',
  CURRENT_STUDENT: 'Current Student',
  PARENT: 'Parent / Guardian',
  ALUMNI: 'Alumni',
  STAFF: 'College Staff',
  SUPPLIER: 'Supplier / Vendor',
  GOVERNMENT: 'Government Agency',
  GENERAL_PUBLIC: 'General Public',
};

const ENQUIRY_CATEGORY_LABELS: Record<ReceptionEnquiryCategory, string> = {
  ADMISSIONS: 'Admissions',
  COURSES: 'Course Information',
  FEES_FINANCE: 'Fees & Finance',
  EXAMS: 'Examinations',
  REGISTRAR: 'Transcripts & Registrar',
  HR: 'Human Resources',
  HOSTELS: 'Hostels & Welfare',
  GENERAL: 'General Enquiry',
};

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-KE', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function ReceptionOfficePortal({
  user,
  activeCampus,
  onNavigate,
}: {
  user?: StaffUserAccount;
  activeCampus?: string;
  onNavigate?: (path: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<ReceptionTab>('overview');
  const [overview, setOverview] = useState<ReceptionOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [bannerMessage, setBannerMessage] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters & search
  const [visitorQuery, setVisitorQuery] = useState('');
  const [visitorStatusFilter, setVisitorStatusFilter] = useState<'ALL' | 'CHECKED_IN' | 'CHECKED_OUT'>('ALL');
  const [enquiryQuery, setEnquiryQuery] = useState('');
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState<'ALL' | ReceptionEnquiryStatus>('ALL');
  const [enquiryDeptFilter, setEnquiryDeptFilter] = useState<'ALL' | ReceptionDepartment>('ALL');
  const [appointmentQuery, setAppointmentQuery] = useState('');

  // Form visibility toggles
  const [showVisitorForm, setShowVisitorForm] = useState(false);
  const [showEnquiryForm, setShowEnquiryForm] = useState(false);
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);

  // Visitor check-in form state
  const [visitorForm, setVisitorForm] = useState({
    visitorName: '',
    phone: '',
    idNumber: '',
    organization: '',
    purpose: '',
    hostName: '',
    hostDepartment: 'ADMISSIONS' as ReceptionDepartment,
  });
  const [submittingVisitor, setSubmittingVisitor] = useState(false);
  const [blacklistAlert, setBlacklistAlert] = useState<BlacklistAlertState | null>(null);
  const [overrideConfirmed, setOverrideConfirmed] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');

  // Enquiry form state
  const [enquiryForm, setEnquiryForm] = useState({
    enquirerName: '',
    enquirerType: 'PROSPECTIVE_STUDENT' as ReceptionEnquirerType,
    phone: '',
    email: '',
    channel: 'WALK_IN' as ReceptionEnquiryChannel,
    category: 'ADMISSIONS' as ReceptionEnquiryCategory,
    routedDepartment: 'ADMISSIONS' as ReceptionDepartment,
    priority: 'NORMAL' as 'NORMAL' | 'URGENT',
    subject: '',
    details: '',
    forwardNow: true,
  });
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});

  // Appointment form state
  const [appointmentForm, setAppointmentForm] = useState({
    visitorName: '',
    phone: '',
    organization: '',
    purpose: '',
    hostName: '',
    hostDepartment: 'PRINCIPALS_OFFICE' as ReceptionDepartment,
    scheduledLocal: `${todayDateInput()}T11:00`,
  });
  const [submittingAppointment, setSubmittingAppointment] = useState(false);

  // Watchlist form state
  const [blacklistForm, setBlacklistForm] = useState({
    fullName: '',
    phone: '',
    idNumber: '',
    severity: 'RESTRICTED' as ReceptionBlacklistSeverity,
    reason: '',
  });
  const [submittingBlacklist, setSubmittingBlacklist] = useState(false);
  const [reportDate, setReportDate] = useState(todayDateInput());

  // Badge & QR Modal state
  const [badgeVisitor, setBadgeVisitor] = useState<ReceptionVisitorRecord | null>(null);
  const [badgeQrUrl, setBadgeQrUrl] = useState<string>('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/reception/overview', { credentials: 'include' });
      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: ReceptionOverviewData;
        error?: string;
      } | null;
      if (!res.ok || !payload?.success || !payload.data) {
        setLoadError(payload?.error || `Unable to load Reception Office records (${res.status}).`);
        return;
      }
      setOverview(payload.data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Network error loading Front Office desk.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!badgeVisitor) {
      setBadgeQrUrl('');
      return;
    }
    let cancelled = false;
    const verificationPayload = JSON.stringify({
      college: 'HCA',
      badgeNumber: badgeVisitor.badgeNumber,
      qrToken: badgeVisitor.qrToken,
      visitorName: badgeVisitor.visitorName,
      hostDepartment: badgeVisitor.hostDepartment,
    });
    QRCode.toDataURL(verificationPayload, { width: 220, margin: 1 })
      .then((url) => {
        if (!cancelled) setBadgeQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setBadgeQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [badgeVisitor]);

  const handleOpenVisitorForm = () => {
    setActiveTab('visitors');
    setShowVisitorForm(true);
  };

  const handleOpenEnquiryForm = () => {
    setActiveTab('enquiries');
    setShowEnquiryForm(true);
  };

  const handleOpenAppointmentForm = () => {
    setActiveTab('appointments');
    setShowAppointmentForm(true);
  };

  const handleSubmitVisitor = async (e: FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);
    setSubmittingVisitor(true);
    try {
      const res = await fetch('/api/reception/visitors', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...visitorForm,
          campus: activeCampus || user?.campus || 'Nairobi Main Campus',
          overrideConfirmed,
          overrideReason,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        code?: string;
        error?: string;
        blacklistMatch?: ReceptionBlacklistRecord;
        data?: ReceptionVisitorRecord;
      } | null;

      if (res.status === 409 && payload?.code === 'BLACKLIST_ALERT' && payload.blacklistMatch) {
        setBlacklistAlert({
          match: payload.blacklistMatch,
          message: payload.error || 'Restricted visitor watchlist alert triggered.',
          source: 'visitor',
        });
        return;
      }

      if (!res.ok || !payload?.success || !payload.data) {
        setBannerMessage({
          tone: 'error',
          text: payload?.error || 'Could not complete visitor registration.',
        });
        return;
      }

      const created = payload.data;
      setVisitorForm({
        visitorName: '',
        phone: '',
        idNumber: '',
        organization: '',
        purpose: '',
        hostName: '',
        hostDepartment: 'ADMISSIONS',
      });
      setBlacklistAlert(null);
      setOverrideConfirmed(false);
      setOverrideReason('');
      setShowVisitorForm(false);
      setBadgeVisitor(created);
      setBannerMessage({
        tone: 'success',
        text: `Checked in ${created.visitorName} (${created.badgeNumber}) and notified ${created.hostName}.`,
      });
      await loadOverview();
    } finally {
      setSubmittingVisitor(false);
    }
  };

  const handleCheckoutVisitor = async (visitor: ReceptionVisitorRecord) => {
    setBannerMessage(null);
    const res = await fetch(`/api/reception/visitors/${encodeURIComponent(visitor.id)}/checkout`, {
      method: 'PATCH',
      credentials: 'include',
    });
    const payload = (await res.json().catch(() => null)) as {
      success?: boolean;
      error?: string;
    } | null;
    if (!res.ok || !payload?.success) {
      setBannerMessage({ tone: 'error', text: payload?.error || 'Failed to check out visitor.' });
      return;
    }
    setBannerMessage({
      tone: 'success',
      text: `${visitor.visitorName} (${visitor.badgeNumber}) checked out cleanly.`,
    });
    await loadOverview();
  };

  const handleNotifyHost = async (visitor: ReceptionVisitorRecord) => {
    setBannerMessage(null);
    const res = await fetch(`/api/reception/visitors/${encodeURIComponent(visitor.id)}/notify-host`, {
      method: 'POST',
      credentials: 'include',
    });
    if (res.ok) {
      setBannerMessage({
        tone: 'success',
        text: `Host notification dispatched to ${visitor.hostName} (${DEPARTMENT_LABELS[visitor.hostDepartment]}).`,
      });
      await loadOverview();
    }
  };

  const handleSubmitEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);
    setSubmittingEnquiry(true);
    try {
      const res = await fetch('/api/reception/enquiries', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enquiryForm),
      });
      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: ReceptionEnquiryRecord;
        error?: string;
      } | null;

      if (!res.ok || !payload?.success || !payload.data) {
        setBannerMessage({
          tone: 'error',
          text: payload?.error || 'Could not log enquiry.',
        });
        return;
      }

      setEnquiryForm({
        enquirerName: '',
        enquirerType: 'PROSPECTIVE_STUDENT',
        phone: '',
        email: '',
        channel: 'WALK_IN',
        category: 'ADMISSIONS',
        routedDepartment: 'ADMISSIONS',
        priority: 'NORMAL',
        subject: '',
        details: '',
        forwardNow: true,
      });
      setShowEnquiryForm(false);
      setBannerMessage({
        tone: 'success',
        text: `Logged ${payload.data.reference} and routed to ${DEPARTMENT_LABELS[payload.data.routedDepartment]}.`,
      });
      await loadOverview();
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const handleUpdateEnquiry = async (
    enquiryId: string,
    updates: {
      status?: ReceptionEnquiryStatus;
      routedDepartment?: ReceptionDepartment;
      resolutionNote?: string;
    }
  ) => {
    setBannerMessage(null);
    const res = await fetch(`/api/reception/enquiries/${encodeURIComponent(enquiryId)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    const payload = (await res.json().catch(() => null)) as {
      success?: boolean;
      error?: string;
    } | null;
    if (!res.ok || !payload?.success) {
      setBannerMessage({ tone: 'error', text: payload?.error || 'Failed to update enquiry.' });
      return;
    }
    setBannerMessage({ tone: 'success', text: 'Enquiry status updated.' });
    await loadOverview();
  };

  const handleSubmitAppointment = async (e: FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);
    setSubmittingAppointment(true);
    try {
      const scheduledIso = appointmentForm.scheduledLocal
        ? new Date(appointmentForm.scheduledLocal).toISOString()
        : new Date().toISOString();
      const res = await fetch('/api/reception/appointments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorName: appointmentForm.visitorName,
          phone: appointmentForm.phone,
          organization: appointmentForm.organization,
          purpose: appointmentForm.purpose,
          hostName: appointmentForm.hostName,
          hostDepartment: appointmentForm.hostDepartment,
          scheduledForIso: scheduledIso,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: ReceptionAppointmentRecord;
        error?: string;
      } | null;
      if (!res.ok || !payload?.success || !payload.data) {
        setBannerMessage({
          tone: 'error',
          text: payload?.error || 'Could not schedule appointment.',
        });
        return;
      }
      setAppointmentForm({
        visitorName: '',
        phone: '',
        organization: '',
        purpose: '',
        hostName: '',
        hostDepartment: 'PRINCIPALS_OFFICE',
        scheduledLocal: `${todayDateInput()}T11:00`,
      });
      setShowAppointmentForm(false);
      setBannerMessage({
        tone: 'success',
        text: `Appointment ${payload.data.reference} created with verification code ${payload.data.verificationCode}.`,
      });
      await loadOverview();
    } finally {
      setSubmittingAppointment(false);
    }
  };

  const handleVerifyAppointmentCheckIn = async (
    appointment: ReceptionAppointmentRecord,
    withOverride = false
  ) => {
    setBannerMessage(null);
    const res = await fetch(
      `/api/reception/appointments/${encodeURIComponent(appointment.id)}/check-in`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campus: activeCampus || user?.campus || 'Nairobi Main Campus',
          overrideConfirmed: withOverride,
          overrideReason: withOverride ? overrideReason : undefined,
        }),
      }
    );
    const payload = (await res.json().catch(() => null)) as {
      success?: boolean;
      code?: string;
      error?: string;
      blacklistMatch?: ReceptionBlacklistRecord;
      data?: { appointment: ReceptionAppointmentRecord; visitor: ReceptionVisitorRecord };
    } | null;

    if (res.status === 409 && payload?.code === 'BLACKLIST_ALERT' && payload.blacklistMatch) {
      setBlacklistAlert({
        match: payload.blacklistMatch,
        message: payload.error || 'Restricted visitor alert triggered during appointment check-in.',
        source: 'appointment',
        appointmentId: appointment.id,
      });
      return;
    }

    if (!res.ok || !payload?.success || !payload.data) {
      setBannerMessage({
        tone: 'error',
        text: payload?.error || 'Could not verify and check in appointment.',
      });
      return;
    }

    setBlacklistAlert(null);
    setOverrideConfirmed(false);
    setOverrideReason('');
    setBadgeVisitor(payload.data.visitor);
    setBannerMessage({
      tone: 'success',
      text: `Verified ${appointment.verificationCode} and issued visitor badge ${payload.data.visitor.badgeNumber}.`,
    });
    await loadOverview();
  };

  const handleUpdateAppointmentStatus = async (
    appointmentId: string,
    status: 'CANCELLED' | 'NO_SHOW'
  ) => {
    setBannerMessage(null);
    const res = await fetch(
      `/api/reception/appointments/${encodeURIComponent(appointmentId)}/status`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }
    );
    if (res.ok) {
      setBannerMessage({ tone: 'success', text: `Appointment marked ${status.replace('_', ' ')}.` });
      await loadOverview();
    }
  };

  const handleAddBlacklist = async (e: FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);
    setSubmittingBlacklist(true);
    try {
      const res = await fetch('/api/reception/blacklist', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(blacklistForm),
      });
      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !payload?.success) {
        setBannerMessage({
          tone: 'error',
          text: payload?.error || 'Unable to add restricted visitor alert.',
        });
        return;
      }
      setBlacklistForm({ fullName: '', phone: '', idNumber: '', severity: 'RESTRICTED', reason: '' });
      setBannerMessage({
        tone: 'success',
        text: 'Restricted visitor security alert added to Front Office watchlist.',
      });
      await loadOverview();
    } finally {
      setSubmittingBlacklist(false);
    }
  };

  const handleRemoveBlacklist = async (entry: ReceptionBlacklistRecord) => {
    setBannerMessage(null);
    const res = await fetch(`/api/reception/blacklist/${encodeURIComponent(entry.id)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setBannerMessage({
        tone: 'success',
        text: `Cleared security alert for ${entry.fullName}.`,
      });
      await loadOverview();
    }
  };

  const handleDownloadCsv = async (filterDate?: string) => {
    setBannerMessage(null);
    const query = filterDate ? `?date=${encodeURIComponent(filterDate)}` : '';
    const res = await fetch(`/api/reception/reports/daily.csv${query}`, {
      credentials: 'include',
    });
    if (!res.ok) {
      setBannerMessage({
        tone: 'error',
        text: `Failed to export daily visitor report (${res.status}).`,
      });
      return;
    }
    const csvText = await res.text();
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filterDate
      ? `hitech-reception-visitors-${filterDate}.csv`
      : 'hitech-reception-visitors-all.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadBadgePdf = (visitor: ReceptionVisitorRecord) => {
    const doc = new jsPDF({ unit: 'pt', format: [360, 520] });
    doc.setFillColor(16, 45, 80);
    doc.rect(0, 0, 360, 88, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text(COLLEGE_INFO.shortName, 24, 34);
    doc.setFontSize(10);
    doc.text('OFFICIAL CAMPUS VISITOR PASS', 24, 54);
    doc.setFontSize(11);
    doc.text(visitor.badgeNumber, 24, 72);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(15);
    doc.text(visitor.visitorName, 24, 124);
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(`Organization: ${visitor.organization}`, 24, 146);
    doc.text(`ID / Passport: ${visitor.idNumber}`, 24, 164);
    doc.text(`Phone: ${visitor.phone}`, 24, 182);
    doc.text(`Host: ${visitor.hostName}`, 24, 206);
    doc.text(`Department: ${DEPARTMENT_LABELS[visitor.hostDepartment]}`, 24, 224);
    doc.text(`Campus: ${visitor.campus}`, 24, 242);
    doc.text(`Checked In: ${formatDateTime(visitor.checkedInAt)}`, 24, 260);

    const wrappedPurpose = doc.splitTextToSize(`Purpose: ${visitor.purpose}`, 312);
    doc.text(wrappedPurpose, 24, 282);

    if (badgeQrUrl) {
      doc.addImage(badgeQrUrl, 'PNG', 110, 330, 140, 140);
    }
    doc.setFontSize(8);
    doc.text(`Token: ${visitor.qrToken}`, 180, 488, { align: 'center' });
    doc.text('Display visibly on campus · Return at Reception on exit', 180, 502, {
      align: 'center',
    });
    doc.save(`${visitor.badgeNumber.replace(/[^A-Za-z0-9-_]/g, '_')}.pdf`);
  };

  const filteredVisitors = useMemo(() => {
    const list = overview?.visitors ?? [];
    const q = visitorQuery.trim().toLowerCase();
    return list.filter((v) => {
      if (visitorStatusFilter !== 'ALL' && v.status !== visitorStatusFilter) return false;
      if (!q) return true;
      return (
        v.visitorName.toLowerCase().includes(q) ||
        v.badgeNumber.toLowerCase().includes(q) ||
        v.organization.toLowerCase().includes(q) ||
        v.hostName.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q)
      );
    });
  }, [overview, visitorQuery, visitorStatusFilter]);

  const filteredEnquiries = useMemo(() => {
    const list = overview?.enquiries ?? [];
    const q = enquiryQuery.trim().toLowerCase();
    return list.filter((item) => {
      if (enquiryStatusFilter !== 'ALL' && item.status !== enquiryStatusFilter) return false;
      if (enquiryDeptFilter !== 'ALL' && item.routedDepartment !== enquiryDeptFilter) return false;
      if (!q) return true;
      return (
        item.enquirerName.toLowerCase().includes(q) ||
        item.reference.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q)
      );
    });
  }, [overview, enquiryQuery, enquiryStatusFilter, enquiryDeptFilter]);

  const filteredAppointments = useMemo(() => {
    const list = overview?.appointments ?? [];
    const q = appointmentQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (a) =>
        a.visitorName.toLowerCase().includes(q) ||
        a.reference.toLowerCase().includes(q) ||
        a.verificationCode.toLowerCase().includes(q) ||
        a.hostName.toLowerCase().includes(q)
    );
  }, [overview, appointmentQuery]);

  const kpis = overview?.kpis;

  const tabs: Array<{ id: ReceptionTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'visitors', label: 'Visitors & Badges' },
    { id: 'enquiries', label: 'Enquiries & Routing' },
    { id: 'appointments', label: 'Appointments' },
    { id: 'security', label: 'Security & Reports' },
  ];

  return (
    <div className="space-y-6">
      <StaffPageHeader
        breadcrumb="Front Office & Reception"
        title="Reception Office & Administration"
        description={`Central front-desk operations for ${activeCampus || user?.campus || 'Nairobi Main Campus'} · Visitor passes, enquiries routing, appointments, and security alerts.`}
        actions={
          <>
            <StaffButton variant="secondary" onClick={() => void handleDownloadCsv(todayDateInput())}>
              <Download size={15} /> Daily CSV Report
            </StaffButton>
            <StaffButton variant="primary" onClick={handleOpenVisitorForm}>
              <Plus size={15} /> Register Visitor
            </StaffButton>
          </>
        }
      />

      {bannerMessage && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            bannerMessage.tone === 'success'
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
          }`}
        >
          <span className="font-medium">{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaffStatCard
          label="Today's Visitors"
          value={kpis?.todaysVisitorsCount ?? 0}
          description={`${kpis?.currentlyInBuildingCount ?? 0} currently inside campus`}
          icon={Users}
          onClick={() => setActiveTab('visitors')}
        />
        <StaffStatCard
          label="Expected Visitors"
          value={kpis?.expectedAppointmentsCount ?? 0}
          description="Pre-booked arrivals pending check-in"
          icon={UserCheck}
          onClick={() => setActiveTab('appointments')}
        />
        <StaffStatCard
          label="Pending Enquiries"
          value={kpis?.pendingEnquiriesCount ?? 0}
          description={`${kpis?.urgentEnquiriesCount ?? 0} marked urgent across departments`}
          icon={ClipboardList}
          onClick={() => setActiveTab('enquiries')}
        />
        <StaffStatCard
          label="Active Watchlist Alerts"
          value={kpis?.activeBlacklistCount ?? 0}
          description="Automatic security screening active"
          icon={ShieldAlert}
          onClick={() => setActiveTab('security')}
        />
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Reception Office sections"
        className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-1.5"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-10 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-[#102D50] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading && !overview ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-10 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-10 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-6 space-y-3">
          <p className="text-sm font-semibold text-red-700 dark:text-red-300">{loadError}</p>
          <StaffButton variant="secondary" onClick={() => void loadOverview()}>
            Retry Loading Reception Desk
          </StaffButton>
        </div>
      ) : (
        <>
          {/* Security Watchlist Alert Banner (shown whenever triggered during check-in) */}
          {blacklistAlert && (
            <section
              role="alert"
              className="rounded-2xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 text-red-600 dark:text-red-400 shrink-0" size={20} />
                  <div>
                    <h2 className="text-base font-bold text-red-900 dark:text-red-200">
                      Security Watchlist Alert · {blacklistAlert.match.severity}
                    </h2>
                    <p className="mt-1 text-sm text-red-800 dark:text-red-300">
                      {blacklistAlert.message}
                    </p>
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                      Reason: {blacklistAlert.match.reason} · Logged by {blacklistAlert.match.addedByName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBlacklistAlert(null);
                    setOverrideConfirmed(false);
                    setOverrideReason('');
                  }}
                  aria-label="Close security alert"
                  className="rounded-lg p-1 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-red-900 dark:text-red-200">
                  <input
                    type="checkbox"
                    checked={overrideConfirmed}
                    onChange={(e) => setOverrideConfirmed(e.target.checked)}
                    className="h-4 w-4 rounded border-red-400"
                  />
                  Security Officer / Principal override authorized
                </label>
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Enter mandatory override authorization reason..."
                  aria-label="Security override reason"
                  className="w-full rounded-xl border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {blacklistAlert.source === 'appointment' && blacklistAlert.appointmentId ? (
                  <StaffButton
                    variant="danger"
                    disabled={!overrideConfirmed || !overrideReason.trim()}
                    onClick={() => {
                      const apt = overview?.appointments.find(
                        (a) => a.id === blacklistAlert.appointmentId
                      );
                      if (apt) void handleVerifyAppointmentCheckIn(apt, true);
                    }}
                  >
                    Authorize &amp; Complete Check-In
                  </StaffButton>
                ) : (
                  <span className="text-xs font-medium text-red-800 dark:text-red-300">
                    Check the box and submit the visitor form below to log the security override.
                  </span>
                )}
              </div>
            </section>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && overview && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Front Office Quick Actions
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Connected directly with Admissions, Registrar, Finance, HR, Student Affairs, and Principal&apos;s Office.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StaffButton variant="primary" onClick={handleOpenVisitorForm}>
                      <Plus size={15} /> Register Visitor
                    </StaffButton>
                    <StaffButton variant="secondary" onClick={handleOpenEnquiryForm}>
                      <ClipboardList size={15} /> Log Enquiry
                    </StaffButton>
                    <StaffButton variant="secondary" onClick={handleOpenAppointmentForm}>
                      <CalendarDays size={15} /> Book Appointment
                    </StaffButton>
                    {onNavigate && (
                      <StaffButton
                        variant="secondary"
                        onClick={() => onNavigate('/staff/module/admissions')}
                      >
                        <ExternalLink size={15} /> Admissions Intake
                      </StaffButton>
                    )}
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Currently Checked-In Visitors */}
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Visitors Currently Inside Campus
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Active passes issued at Reception
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('visitors')}
                      className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      Open Visitor Desk
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.visitors.filter((v) => v.status === 'CHECKED_IN').length === 0 ? (
                      <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
                        No active visitors signed in right now.
                      </p>
                    ) : (
                      overview.visitors
                        .filter((v) => v.status === 'CHECKED_IN')
                        .slice(0, 5)
                        .map((v) => (
                          <div
                            key={v.id}
                            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {v.visitorName}
                              </p>
                              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                                <span className="font-mono tabular-nums">{v.badgeNumber}</span>
                                <span aria-hidden="true"> · </span>
                                {DEPARTMENT_LABELS[v.hostDepartment]}
                                <span aria-hidden="true"> · </span>
                                Host: {v.hostName}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <StaffButton variant="secondary" onClick={() => setBadgeVisitor(v)}>
                                <QrCode size={14} /> Badge
                              </StaffButton>
                              <StaffButton variant="secondary" onClick={() => void handleCheckoutVisitor(v)}>
                                <LogOut size={14} /> Check Out
                              </StaffButton>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </section>

                {/* Pending Enquiries & Department Queue */}
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Open Enquiries &amp; Department Escalations
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Prospective students, parents, suppliers &amp; alumni requests
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('enquiries')}
                      className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      Manage Queue
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.enquiries.filter((e) => e.status !== 'RESOLVED').length === 0 ? (
                      <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
                        All customer enquiries have been resolved.
                      </p>
                    ) : (
                      overview.enquiries
                        .filter((e) => e.status !== 'RESOLVED')
                        .slice(0, 5)
                        .map((item) => (
                          <div key={item.id} className="py-3 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {item.subject}
                              </p>
                              <StaffStatusTag status={item.priority === 'URGENT' ? 'URGENT' : item.status} />
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              <span className="font-mono tabular-nums">{item.reference}</span>
                              <span aria-hidden="true"> · </span>
                              {item.enquirerName} ({ENQUIRER_TYPE_LABELS[item.enquirerType]})
                              <span aria-hidden="true"> · </span>
                              Routed: {DEPARTMENT_LABELS[item.routedDepartment]}
                            </p>
                          </div>
                        ))
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB 2: VISITORS & BADGES */}
          {activeTab === 'visitors' && overview && (
            <div className="space-y-6">
              {showVisitorForm && (
                <form
                  onSubmit={(e) => void handleSubmitVisitor(e)}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Register Visitor &amp; Issue QR Pass
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowVisitorForm(false)}
                      className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Visitor Full Name *
                      <input
                        required
                        type="text"
                        value={visitorForm.visitorName}
                        onChange={(e) =>
                          setVisitorForm((f) => ({ ...f, visitorName: e.target.value }))
                        }
                        placeholder="e.g. Jane Wanjiku"
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Phone Number *
                      <input
                        required
                        type="text"
                        value={visitorForm.phone}
                        onChange={(e) => setVisitorForm((f) => ({ ...f, phone: e.target.value }))}
                        placeholder="+2547..."
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      National ID / Passport
                      <input
                        type="text"
                        value={visitorForm.idNumber}
                        onChange={(e) =>
                          setVisitorForm((f) => ({ ...f, idNumber: e.target.value }))
                        }
                        placeholder="e.g. 34567890"
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Organization / Relationship
                      <input
                        type="text"
                        value={visitorForm.organization}
                        onChange={(e) =>
                          setVisitorForm((f) => ({ ...f, organization: e.target.value }))
                        }
                        placeholder="e.g. Parent, Supplier, KNEC"
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Host Person *
                      <input
                        required
                        type="text"
                        value={visitorForm.hostName}
                        onChange={(e) =>
                          setVisitorForm((f) => ({ ...f, hostName: e.target.value }))
                        }
                        placeholder="e.g. H. Oduor"
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Department Visited *
                      <select
                        value={visitorForm.hostDepartment}
                        onChange={(e) =>
                          setVisitorForm((f) => ({
                            ...f,
                            hostDepartment: e.target.value as ReceptionDepartment,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(DEPARTMENT_LABELS).map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Purpose of Visit *
                    <input
                      required
                      type="text"
                      value={visitorForm.purpose}
                      onChange={(e) =>
                        setVisitorForm((f) => ({ ...f, purpose: e.target.value }))
                      }
                      placeholder="Brief purpose of campus visit..."
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <StaffButton type="submit" variant="primary" disabled={submittingVisitor}>
                      {submittingVisitor ? 'Checking Watchlist & Issuing Pass...' : 'Check In & Issue QR Badge'}
                    </StaffButton>
                  </div>
                </form>
              )}

              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="relative block">
                      <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        value={visitorQuery}
                        onChange={(e) => setVisitorQuery(e.target.value)}
                        placeholder="Search visitors, badge, host..."
                        aria-label="Search visitors"
                        className="w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                      {(['ALL', 'CHECKED_IN', 'CHECKED_OUT'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setVisitorStatusFilter(st)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                            visitorStatusFilter === st
                              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {st === 'ALL' ? 'All' : st.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <StaffButton variant="primary" onClick={() => setShowVisitorForm((s) => !s)}>
                    <Plus size={15} /> {showVisitorForm ? 'Hide Check-In Form' : 'New Visitor Check-In'}
                  </StaffButton>
                </div>

                {filteredVisitors.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No visitor records match the current filter.
                    </p>
                    <StaffButton variant="secondary" onClick={handleOpenVisitorForm}>
                      Register First Visitor
                    </StaffButton>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 pr-4">Badge &amp; Visitor</th>
                          <th className="py-2.5 pr-4">Organization &amp; Purpose</th>
                          <th className="py-2.5 pr-4">Host &amp; Department</th>
                          <th className="py-2.5 pr-4">Time Log</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredVisitors.map((v) => (
                          <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-3 pr-4 align-top">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {v.visitorName}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                                {v.badgeNumber} · {v.phone}
                              </div>
                            </td>
                            <td className="py-3 pr-4 align-top max-w-xs">
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {v.organization}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                                {v.purpose}
                              </div>
                              {v.blacklistAlertTriggered && (
                                <div className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                  Security override: {v.overrideReason}
                                </div>
                              )}
                            </td>
                            <td className="py-3 pr-4 align-top">
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {v.hostName}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                                {DEPARTMENT_LABELS[v.hostDepartment]}
                              </div>
                            </td>
                            <td className="py-3 pr-4 align-top text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                              <div>In: {formatDateTime(v.checkedInAt)}</div>
                              {v.checkedOutAt && <div>Out: {formatDateTime(v.checkedOutAt)}</div>}
                            </td>
                            <td className="py-3 pr-4 align-top">
                              <StaffStatusTag
                                status={v.status === 'CHECKED_IN' ? 'ACTIVE' : 'COMPLETED'}
                              />
                            </td>
                            <td className="py-3 text-right align-top">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                <StaffButton
                                  variant="secondary"
                                  onClick={() => setBadgeVisitor(v)}
                                >
                                  <QrCode size={14} /> Badge &amp; QR
                                </StaffButton>
                                {v.status === 'CHECKED_IN' && (
                                  <>
                                    <StaffButton
                                      variant="secondary"
                                      onClick={() => void handleNotifyHost(v)}
                                    >
                                      <Bell size={14} /> Notify
                                    </StaffButton>
                                    <StaffButton
                                      variant="primary"
                                      onClick={() => void handleCheckoutVisitor(v)}
                                    >
                                      <LogOut size={14} /> Check Out
                                    </StaffButton>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: ENQUIRIES & ESCALATIONS */}
          {activeTab === 'enquiries' && overview && (
            <div className="space-y-6">
              {showEnquiryForm && (
                <form
                  onSubmit={(e) => void handleSubmitEnquiry(e)}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Log Customer Service Enquiry &amp; Route to Department
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowEnquiryForm(false)}
                      className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Enquirer Full Name *
                      <input
                        required
                        type="text"
                        value={enquiryForm.enquirerName}
                        onChange={(e) =>
                          setEnquiryForm((f) => ({ ...f, enquirerName: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Stakeholder Group *
                      <select
                        value={enquiryForm.enquirerType}
                        onChange={(e) =>
                          setEnquiryForm((f) => ({
                            ...f,
                            enquirerType: e.target.value as ReceptionEnquirerType,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(ENQUIRER_TYPE_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Phone Number *
                      <input
                        required
                        type="text"
                        value={enquiryForm.phone}
                        onChange={(e) => setEnquiryForm((f) => ({ ...f, phone: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Channel
                      <select
                        value={enquiryForm.channel}
                        onChange={(e) =>
                          setEnquiryForm((f) => ({
                            ...f,
                            channel: e.target.value as ReceptionEnquiryChannel,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="WALK_IN">Walk-In</option>
                        <option value="PHONE">Phone Call</option>
                        <option value="EMAIL">Email</option>
                        <option value="WEBSITE">Website Portal</option>
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Category
                      <select
                        value={enquiryForm.category}
                        onChange={(e) =>
                          setEnquiryForm((f) => ({
                            ...f,
                            category: e.target.value as ReceptionEnquiryCategory,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(ENQUIRY_CATEGORY_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Route To Department
                      <select
                        value={enquiryForm.routedDepartment}
                        onChange={(e) =>
                          setEnquiryForm((f) => ({
                            ...f,
                            routedDepartment: e.target.value as ReceptionDepartment,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(DEPARTMENT_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <label className="block sm:col-span-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Subject *
                      <input
                        required
                        type="text"
                        value={enquiryForm.subject}
                        onChange={(e) =>
                          setEnquiryForm((f) => ({ ...f, subject: e.target.value }))
                        }
                        placeholder="Short summary of the enquiry..."
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Priority
                      <select
                        value={enquiryForm.priority}
                        onChange={(e) =>
                          setEnquiryForm((f) => ({
                            ...f,
                            priority: e.target.value as 'NORMAL' | 'URGENT',
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="NORMAL">Normal</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Detailed Notes *
                    <textarea
                      required
                      rows={3}
                      value={enquiryForm.details}
                      onChange={(e) => setEnquiryForm((f) => ({ ...f, details: e.target.value }))}
                      placeholder="Full notes for the receiving department..."
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <div className="flex items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={enquiryForm.forwardNow}
                        onChange={(e) =>
                          setEnquiryForm((f) => ({ ...f, forwardNow: e.target.checked }))
                        }
                        className="h-4 w-4 rounded"
                      />
                      Immediately mark as Forwarded to selected department
                    </label>
                    <StaffButton type="submit" variant="primary" disabled={submittingEnquiry}>
                      {submittingEnquiry ? 'Saving...' : 'Save & Route Enquiry'}
                    </StaffButton>
                  </div>
                </form>
              )}

              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="relative block">
                      <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        value={enquiryQuery}
                        onChange={(e) => setEnquiryQuery(e.target.value)}
                        placeholder="Search enquiries, reference..."
                        aria-label="Search enquiries"
                        className="w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <select
                      aria-label="Filter enquiries by status"
                      value={enquiryStatusFilter}
                      onChange={(e) =>
                        setEnquiryStatusFilter(e.target.value as 'ALL' | ReceptionEnquiryStatus)
                      }
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="FORWARDED">Forwarded</option>
                      <option value="RESOLVED">Resolved</option>
                    </select>
                    <select
                      aria-label="Filter enquiries by department"
                      value={enquiryDeptFilter}
                      onChange={(e) =>
                        setEnquiryDeptFilter(e.target.value as 'ALL' | ReceptionDepartment)
                      }
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="ALL">All Departments</option>
                      {Object.entries(DEPARTMENT_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <StaffButton variant="primary" onClick={() => setShowEnquiryForm((s) => !s)}>
                    <Plus size={15} /> {showEnquiryForm ? 'Hide Enquiry Form' : 'Log New Enquiry'}
                  </StaffButton>
                </div>

                {filteredEnquiries.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No enquiries match the selected filters.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredEnquiries.map((enq) => (
                      <article key={enq.id} className="py-4 space-y-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                                {enq.reference}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{ENQUIRER_TYPE_LABELS[enq.enquirerType]}</span>
                              <span aria-hidden="true">·</span>
                              <span>{ENQUIRY_CATEGORY_LABELS[enq.category]}</span>
                              <span aria-hidden="true">·</span>
                              <span>{enq.channel.replace('_', ' ')}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {formatDateTime(enq.createdAt)}
                              </span>
                            </div>
                            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                              {enq.subject}
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                              {enq.enquirerName} ({enq.phone}) — {enq.details}
                            </p>
                            {enq.resolutionNote && (
                              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                                Resolution: {enq.resolutionNote}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {enq.priority === 'URGENT' && <StaffStatusTag status="URGENT" />}
                            <StaffStatusTag
                              status={enq.status === 'RESOLVED' ? 'COMPLETED' : enq.status}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Route enquiry ${enq.reference}`}
                            value={enq.routedDepartment}
                            onChange={(e) =>
                              void handleUpdateEnquiry(enq.id, {
                                routedDepartment: e.target.value as ReceptionDepartment,
                                status: 'FORWARDED',
                              })
                            }
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                          >
                            {Object.entries(DEPARTMENT_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>
                                Routed: {label}
                              </option>
                            ))}
                          </select>

                          {enq.status !== 'RESOLVED' && (
                            <>
                              <input
                                type="text"
                                value={resolutionDrafts[enq.id] ?? ''}
                                onChange={(e) =>
                                  setResolutionDrafts((d) => ({ ...d, [enq.id]: e.target.value }))
                                }
                                placeholder="Optional action / resolution note..."
                                aria-label={`Resolution note for ${enq.reference}`}
                                className="flex-1 min-w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                              />
                              <StaffButton
                                variant="secondary"
                                onClick={() =>
                                  void handleUpdateEnquiry(enq.id, {
                                    status: 'IN_PROGRESS',
                                    resolutionNote: resolutionDrafts[enq.id],
                                  })
                                }
                              >
                                In Progress
                              </StaffButton>
                              <StaffButton
                                variant="success"
                                onClick={() =>
                                  void handleUpdateEnquiry(enq.id, {
                                    status: 'RESOLVED',
                                    resolutionNote: resolutionDrafts[enq.id] || 'Resolved at Front Office desk',
                                  })
                                }
                              >
                                <CheckCircle2 size={14} /> Mark Resolved
                              </StaffButton>
                            </>
                          )}

                          {enq.category === 'ADMISSIONS' && onNavigate && (
                            <StaffButton
                              variant="secondary"
                              onClick={() => onNavigate('/staff/module/admissions')}
                            >
                              <ExternalLink size={14} /> Open Admissions
                            </StaffButton>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 4: APPOINTMENTS */}
          {activeTab === 'appointments' && overview && (
            <div className="space-y-6">
              {showAppointmentForm && (
                <form
                  onSubmit={(e) => void handleSubmitAppointment(e)}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Book Expected Visitor Appointment
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowAppointmentForm(false)}
                      className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Visitor Name *
                      <input
                        required
                        type="text"
                        value={appointmentForm.visitorName}
                        onChange={(e) =>
                          setAppointmentForm((f) => ({ ...f, visitorName: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Phone Number *
                      <input
                        required
                        type="text"
                        value={appointmentForm.phone}
                        onChange={(e) =>
                          setAppointmentForm((f) => ({ ...f, phone: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Organization
                      <input
                        type="text"
                        value={appointmentForm.organization}
                        onChange={(e) =>
                          setAppointmentForm((f) => ({ ...f, organization: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Host Person *
                      <input
                        required
                        type="text"
                        value={appointmentForm.hostName}
                        onChange={(e) =>
                          setAppointmentForm((f) => ({ ...f, hostName: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Host Department
                      <select
                        value={appointmentForm.hostDepartment}
                        onChange={(e) =>
                          setAppointmentForm((f) => ({
                            ...f,
                            hostDepartment: e.target.value as ReceptionDepartment,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(DEPARTMENT_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Scheduled Date &amp; Time *
                      <input
                        required
                        type="datetime-local"
                        value={appointmentForm.scheduledLocal}
                        onChange={(e) =>
                          setAppointmentForm((f) => ({ ...f, scheduledLocal: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Purpose *
                    <input
                      required
                      type="text"
                      value={appointmentForm.purpose}
                      onChange={(e) =>
                        setAppointmentForm((f) => ({ ...f, purpose: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <div className="flex justify-end">
                    <StaffButton type="submit" variant="primary" disabled={submittingAppointment}>
                      {submittingAppointment ? 'Booking...' : 'Confirm Expected Appointment'}
                    </StaffButton>
                  </div>
                </form>
              )}

              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="relative block">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="text"
                      value={appointmentQuery}
                      onChange={(e) => setAppointmentQuery(e.target.value)}
                      placeholder="Search code (APT-...), name, host..."
                      aria-label="Search appointments"
                      className="w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <StaffButton variant="primary" onClick={() => setShowAppointmentForm((s) => !s)}>
                    <Plus size={15} /> {showAppointmentForm ? 'Hide Form' : 'Schedule Appointment'}
                  </StaffButton>
                </div>

                {filteredAppointments.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No scheduled appointments match your search.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 pr-4">Verification Code</th>
                          <th className="py-2.5 pr-4">Expected Visitor</th>
                          <th className="py-2.5 pr-4">Host &amp; Purpose</th>
                          <th className="py-2.5 pr-4">Scheduled Time</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredAppointments.map((apt) => (
                          <tr key={apt.id}>
                            <td className="py-3 pr-4 align-top font-mono tabular-nums font-bold text-[#102D50] dark:text-blue-300">
                              <div>{apt.verificationCode}</div>
                              <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                {apt.reference}
                              </div>
                            </td>
                            <td className="py-3 pr-4 align-top">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {apt.visitorName}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400">
                                {apt.organization || 'Individual'} · {apt.phone}
                              </div>
                            </td>
                            <td className="py-3 pr-4 align-top max-w-xs">
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {apt.hostName} · {DEPARTMENT_LABELS[apt.hostDepartment]}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400">
                                {apt.purpose}
                              </div>
                            </td>
                            <td className="py-3 pr-4 align-top font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                              {formatDateTime(apt.scheduledForIso)}
                            </td>
                            <td className="py-3 pr-4 align-top">
                              <StaffStatusTag
                                status={
                                  apt.status === 'CHECKED_IN'
                                    ? 'ACTIVE'
                                    : apt.status === 'EXPECTED'
                                      ? 'PENDING'
                                      : 'CANCELLED'
                                }
                              />
                            </td>
                            <td className="py-3 text-right align-top">
                              {apt.status === 'EXPECTED' ? (
                                <div className="inline-flex flex-wrap justify-end gap-1.5">
                                  <StaffButton
                                    variant="primary"
                                    onClick={() => void handleVerifyAppointmentCheckIn(apt)}
                                  >
                                    <UserCheck size={14} /> Verify &amp; Check In
                                  </StaffButton>
                                  <StaffButton
                                    variant="secondary"
                                    onClick={() => void handleUpdateAppointmentStatus(apt.id, 'NO_SHOW')}
                                  >
                                    No Show
                                  </StaffButton>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  Processed
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 5: SECURITY ALERTS & REPORTS */}
          {activeTab === 'security' && overview && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Daily Visitor Register &amp; Export
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Download audit-safe CSV registers for Security, Administration, or ISO verification.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={reportDate}
                      onChange={(e) => setReportDate(e.target.value)}
                      aria-label="Report date"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                    />
                    <StaffButton variant="primary" onClick={() => void handleDownloadCsv(reportDate)}>
                      <Download size={14} /> Export Selected Date
                    </StaffButton>
                    <StaffButton variant="secondary" onClick={() => void handleDownloadCsv()}>
                      <Download size={14} /> Export Full Log
                    </StaffButton>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Watchlist / Blacklist Manager */}
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Restricted &amp; Blacklisted Visitor Watchlist
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Front Office automatically blocks check-in and alerts security when a match is found.
                    </p>
                  </div>

                  <form onSubmit={(e) => void handleAddBlacklist(e)} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        required
                        type="text"
                        value={blacklistForm.fullName}
                        onChange={(e) =>
                          setBlacklistForm((f) => ({ ...f, fullName: e.target.value }))
                        }
                        placeholder="Full name *"
                        aria-label="Watchlist full name"
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      />
                      <select
                        value={blacklistForm.severity}
                        onChange={(e) =>
                          setBlacklistForm((f) => ({
                            ...f,
                            severity: e.target.value as ReceptionBlacklistSeverity,
                          }))
                        }
                        aria-label="Watchlist severity"
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="RESTRICTED">Restricted (Escort Required)</option>
                        <option value="BLACKLISTED">Blacklisted (Entry Prohibited)</option>
                      </select>
                      <input
                        type="text"
                        value={blacklistForm.phone}
                        onChange={(e) =>
                          setBlacklistForm((f) => ({ ...f, phone: e.target.value }))
                        }
                        placeholder="Phone number (optional)"
                        aria-label="Watchlist phone"
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        value={blacklistForm.idNumber}
                        onChange={(e) =>
                          setBlacklistForm((f) => ({ ...f, idNumber: e.target.value }))
                        }
                        placeholder="ID / Passport (optional)"
                        aria-label="Watchlist ID number"
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <input
                      required
                      type="text"
                      value={blacklistForm.reason}
                      onChange={(e) =>
                        setBlacklistForm((f) => ({ ...f, reason: e.target.value }))
                      }
                      placeholder="Security notice / restriction reason *"
                      aria-label="Restriction reason"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex justify-end">
                      <StaffButton type="submit" variant="danger" disabled={submittingBlacklist}>
                        <ShieldAlert size={14} /> Add Watchlist Alert
                      </StaffButton>
                    </div>
                  </form>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.blacklist.length === 0 ? (
                      <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                        No active watchlist entries.
                      </p>
                    ) : (
                      overview.blacklist.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900 dark:text-white">
                                {entry.fullName}
                              </span>
                              <StaffStatusTag status="URGENT" />
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                              {entry.severity}
                              {entry.idNumber ? ` · ID ${entry.idNumber}` : ''}
                              {entry.phone ? ` · ${entry.phone}` : ''}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                              {entry.reason}
                            </p>
                          </div>
                          <StaffButton
                            variant="secondary"
                            onClick={() => void handleRemoveBlacklist(entry)}
                          >
                            Clear Alert
                          </StaffButton>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Front Office Audit Log */}
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Reception Electronic Audit Trail
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Chronological record of badges issued, escalations, overrides, and check-outs.
                    </p>
                  </div>
                  <div className="max-h-96 divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto pr-1">
                    {overview.auditLogs.map((log) => (
                      <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {log.action.replaceAll('_', ' ')}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{log.detail}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Actor: {log.actorName} ({log.actorRole})
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}
        </>
      )}

      {/* Printable Visitor Badge & QR Verification Modal */}
      {badgeVisitor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Printable Visitor Badge"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#1769AA] dark:text-blue-400">
                  {COLLEGE_INFO.shortName} · VISITOR PASS
                </p>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                  {badgeVisitor.badgeNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBadgeVisitor(null)}
                aria-label="Close visitor badge modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {badgeVisitor.visitorName}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {badgeVisitor.organization}
                  </p>
                </div>
                <StaffStatusTag
                  status={badgeVisitor.status === 'CHECKED_IN' ? 'ACTIVE' : 'COMPLETED'}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Host:</span>{' '}
                  <strong className="font-semibold">{badgeVisitor.hostName}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Dept:</span>{' '}
                  <strong className="font-semibold">
                    {DEPARTMENT_LABELS[badgeVisitor.hostDepartment]}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">ID:</span>{' '}
                  <span className="font-mono tabular-nums">{badgeVisitor.idNumber}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">In:</span>{' '}
                  <span className="font-mono tabular-nums">
                    {formatDateTime(badgeVisitor.checkedInAt)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center pt-2">
                {badgeQrUrl ? (
                  <img
                    src={badgeQrUrl}
                    alt={`QR verification pass for ${badgeVisitor.badgeNumber}`}
                    referrerPolicy="no-referrer"
                    className="h-36 w-36 rounded-lg border border-slate-200 bg-white p-1.5"
                  />
                ) : (
                  <div className="flex h-36 w-36 flex-col items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-500">
                    <QrCode size={28} />
                    <span className="mt-1">Generating QR...</span>
                  </div>
                )}
                <p className="mt-2 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {badgeVisitor.qrToken}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <StaffButton variant="secondary" onClick={() => window.print()}>
                <Printer size={14} /> Print Pass
              </StaffButton>
              <StaffButton variant="primary" onClick={() => handleDownloadBadgePdf(badgeVisitor)}>
                <Download size={14} /> Download Badge PDF
              </StaffButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
