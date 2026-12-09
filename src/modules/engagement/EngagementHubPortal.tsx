import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  Bell,
  Users,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  Send,
  ShieldCheck,
  Mail,
  Calendar,
  XCircle,
} from 'lucide-react';
import { AuthContext } from '../../auth/AuthProvider';
import { useSyncedPortalTab } from '../../context/PortalShellContext';
import { portalApiJson } from '../../lib/portalApi';
import { getNairobiTodayDate } from '../../lib/date';

type TabId = 'notifications' | 'guardians' | 'careers';

interface ServerNotificationItem {
  id: string;
  category: string;
  priority: string;
  title: string;
  message: string;
  senderName?: string | null;
  readAt?: string | null;
  createdAt: string;
}

interface NotificationPreferenceItem {
  category: string;
  mandatory?: boolean;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
}

interface BroadcastCampaignItem {
  id: string;
  title: string;
  category: string;
  targetAudience: string;
  channels: string[];
  recipientCount: number;
  sentByName?: string | null;
  createdAt: string;
}

interface SisGuardianItem {
  id: string;
  fullName: string;
  relationship: string;
  phoneNumber: string;
  email: string;
  portalAccess: boolean;
  consentRecordedAt?: string | null;
  consentPref?: {
    portalAccess: boolean;
    canViewAttendance: boolean;
    canViewFees: boolean;
    canViewResults: boolean;
    canReceiveNotices: boolean;
  } | null;
}

interface ParentLinkItem {
  id: string;
  guardianName: string;
  studentRegNo: string;
  studentName: string;
  programme: string;
  campus: string;
  relationship: string;
  consentStatus: 'GRANTED' | 'PENDING_STUDENT_CONSENT' | 'REVOKED';
  consentGrantedAt: string | null;
  canViewAttendance?: boolean;
  canViewFees?: boolean;
  canViewResults?: boolean;
  attendanceSummaryPct: number | null;
  feeBalanceKes: number | null;
  academicStanding: string | null;
}

interface CareerPlacementItem {
  id: string;
  companyName: string;
  roleTitle: string;
  departmentScope: string;
  campusScope: string;
  slotsOpen: number;
  sharedApplicantsCount: number;
  stipendMonthlyKes: number;
  status: 'ACTIVE' | 'CLOSED';
}

interface CareerApplicationItem {
  id: string;
  placementId: string;
  companyName: string;
  roleTitle: string;
  studentName: string;
  studentRegNo: string;
  status: 'SUBMITTED' | 'SHORTLISTED' | 'ACCEPTED' | 'REJECTED';
}

interface CampusServiceSummary {
  id: string;
  name: string;
  campus: string;
  availableSlots: string[];
}

interface CampusAppointmentSummary {
  id: string;
  bookingRef: string;
  serviceName: string;
  studentName: string;
  studentRegNo: string;
  date: string;
  timeSlot: string;
  status: string;
}

const BROADCAST_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
  'COMMUNICATIONS_OFFICER',
  'STUDENT_AFFAIRS',
  'IT_SUPPORT',
]);

const CAREER_REVIEW_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
  'STUDENT_AFFAIRS',
  'COMMUNICATIONS_OFFICER',
  'EMPLOYER',
]);

export default function EngagementHubPortal() {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const primaryRole = String(user?.primaryRole ?? '').toUpperCase();
  const isStaff = user?.portalType === 'staff';
  const canBroadcast = isStaff && BROADCAST_ROLES.has(primaryRole);
  const canReviewCareers = CAREER_REVIEW_ROLES.has(primaryRole) || isStaff;
  const isStudent = primaryRole === 'STUDENT';
  const isParent = primaryRole === 'PARENT';

  const [activeTab, setActiveTab] = useSyncedPortalTab<TabId>('engagement', 'notifications');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Notifications & Preferences state
  const [notifications, setNotifications] = useState<ServerNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preferences, setPreferences] = useState<NotificationPreferenceItem[]>([]);
  const [campaigns, setCampaigns] = useState<BroadcastCampaignItem[]>([]);
  const [bcCategory, setBcCategory] = useState('ACADEMIC');
  const [bcTitle, setBcTitle] = useState('');
  const [bcMsg, setBcMsg] = useState('');

  // Guardian state
  const [studentProfileId, setStudentProfileId] = useState<string | null>(null);
  const [studentGuardians, setStudentGuardians] = useState<SisGuardianItem[]>([]);
  const [parentLinks, setParentLinks] = useState<ParentLinkItem[]>([]);
  const [consentNotice, setConsentNotice] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelationship, setGuardianRelationship] = useState('Parent / Guardian');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [linkStudentRegNo, setLinkStudentRegNo] = useState('');
  const [linkRelationship, setLinkRelationship] = useState('Parent / Guardian');

  // Consultation appointments
  const [services, setServices] = useState<CampusServiceSummary[]>([]);
  const [appointments, setAppointments] = useState<CampusAppointmentSummary[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [mtgDate, setMtgDate] = useState(() => getNairobiTodayDate());
  const [mtgSlot, setMtgSlot] = useState('');

  // Careers
  const [placements, setPlacements] = useState<CareerPlacementItem[]>([]);
  const [careerApps, setCareerApps] = useState<CareerApplicationItem[]>([]);
  const [coverLetters, setCoverLetters] = useState<Record<string, string>>({});

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    try {
      const [notifRes, prefRes, careersRes, campusRes] = await Promise.all([
        portalApiJson<{ items: ServerNotificationItem[]; unreadCount: number }>(
          '/api/notifications?archived=false'
        ),
        portalApiJson<NotificationPreferenceItem[]>('/api/notifications/preferences'),
        portalApiJson<{
          placements: CareerPlacementItem[];
          applications: CareerApplicationItem[];
        }>('/api/portal/stakeholder/careers'),
        portalApiJson<{
          services: CampusServiceSummary[];
          appointments: CampusAppointmentSummary[];
        }>('/api/campus-services/state'),
      ]);

      if (notifRes.ok && notifRes.data) {
        setNotifications(notifRes.data.items ?? []);
        setUnreadCount(notifRes.data.unreadCount ?? 0);
      }
      if (prefRes.ok && prefRes.data) {
        setPreferences(prefRes.data);
      }
      if (careersRes.ok && careersRes.data) {
        setPlacements(careersRes.data.placements ?? []);
        setCareerApps(careersRes.data.applications ?? []);
      }
      if (campusRes.ok && campusRes.data) {
        const svcList = campusRes.data.services ?? [];
        setServices(svcList);
        setAppointments(campusRes.data.appointments ?? []);
        if (svcList[0]) {
          setSelectedServiceId((prev) => prev || svcList[0].id);
          setMtgSlot((prev) => prev || svcList[0].availableSlots[0] || '09:00 EAT');
        }
      }

      if (canBroadcast) {
        const cmpRes = await portalApiJson<BroadcastCampaignItem[]>(
          '/api/notifications/admin/campaigns'
        );
        if (cmpRes.ok && cmpRes.data) {
          setCampaigns(cmpRes.data);
        }
      }

      if (isStudent) {
        const meRes = await portalApiJson<{
          profile?: { id: string };
          guardians?: SisGuardianItem[];
        }>('/api/sis/students/me');
        if (meRes.ok && meRes.data) {
          setStudentProfileId(meRes.data.profile?.id ?? null);
          setStudentGuardians(meRes.data.guardians ?? []);
        }
      } else if (isParent || isStaff) {
        const parentRes = await portalApiJson<{
          consentPolicyNotice?: string;
          links?: ParentLinkItem[];
        }>('/api/portal/stakeholder/workspace?role=PARENT');
        if (parentRes.ok && parentRes.data) {
          setConsentNotice(parentRes.data.consentPolicyNotice ?? '');
          setParentLinks(parentRes.data.links ?? []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [canBroadcast, isParent, isStaff, isStudent]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleMarkAllRead = async () => {
    const res = await portalApiJson('/api/notifications/read-all', { method: 'POST' });
    if (res.ok) {
      setFeedback({ type: 'ok', text: 'All notifications marked as read.' });
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to update notifications.' });
    }
  };

  const handleMarkRead = async (id: string) => {
    const res = await portalApiJson(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
    if (res.ok) {
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to mark notification as read.' });
    }
  };

  const handleTogglePreference = async (
    pref: NotificationPreferenceItem,
    field: 'inAppEnabled' | 'emailEnabled' | 'smsEnabled',
    checked: boolean
  ) => {
    const updated = preferences.map((item) =>
      item.category === pref.category ? { ...item, [field]: checked } : item
    );
    setPreferences(updated);
    const res = await portalApiJson('/api/notifications/preferences', {
      method: 'PUT',
      body: { preferences: updated },
    });
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Failed to save notification preference.' });
      await loadWorkspaceData();
    }
  };

  const handleBroadcast = async () => {
    if (!bcTitle.trim() || !bcMsg.trim()) {
      setFeedback({ type: 'err', text: 'Broadcast title and message are required.' });
      return;
    }
    const res = await portalApiJson<{ dispatchedCount: number }>(
      '/api/notifications/admin/broadcast',
      {
        method: 'POST',
        body: {
          category: bcCategory,
          title: bcTitle.trim(),
          message: bcMsg.trim(),
          targetAudience: 'ALL_USERS',
          channels: ['IN_APP'],
        },
      }
    );
    if (res.ok) {
      setBcTitle('');
      setBcMsg('');
      setFeedback({
        type: 'ok',
        text: `Broadcast dispatched to ${res.data?.dispatchedCount ?? 0} active account(s).`,
      });
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to dispatch broadcast.' });
    }
  };

  const handleToggleGuardianConsent = async (guardian: SisGuardianItem) => {
    if (!studentProfileId) return;
    const nextPortalAccess = !guardian.portalAccess;
    const res = await portalApiJson(
      `/api/sis/students/${encodeURIComponent(studentProfileId)}/guardians/${encodeURIComponent(guardian.id)}/consent`,
      {
        method: 'PATCH',
        body: {
          portalAccess: nextPortalAccess,
          canViewAttendance: nextPortalAccess,
          canViewFees: nextPortalAccess,
          canViewResults: nextPortalAccess,
          canReceiveNotices: nextPortalAccess,
        },
      }
    );
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: nextPortalAccess
          ? `Portal sharing enabled for ${guardian.fullName}.`
          : `Portal access revoked for ${guardian.fullName}.`,
      });
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to update guardian consent.' });
    }
  };

  const handleAddGuardian = async () => {
    if (!studentProfileId || !guardianName.trim() || !guardianPhone.trim()) {
      setFeedback({ type: 'err', text: 'Guardian full name and phone number are required.' });
      return;
    }
    const res = await portalApiJson(
      `/api/sis/students/${encodeURIComponent(studentProfileId)}/guardians`,
      {
        method: 'POST',
        body: {
          fullName: guardianName.trim(),
          relationship: guardianRelationship.trim() || 'Guardian',
          phoneNumber: guardianPhone.trim(),
          email: guardianEmail.trim(),
          portalAccess: true,
        },
      }
    );
    if (res.ok) {
      setGuardianName('');
      setGuardianPhone('');
      setGuardianEmail('');
      setFeedback({ type: 'ok', text: 'Guardian contact added with portal access consent.' });
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to add guardian.' });
    }
  };

  const handleRequestStudentLink = async () => {
    if (!linkStudentRegNo.trim()) {
      setFeedback({ type: 'err', text: 'Enter the student registration number.' });
      return;
    }
    const res = await portalApiJson('/api/portal/stakeholder/parent/link-request', {
      method: 'POST',
      body: {
        studentRegNo: linkStudentRegNo.trim(),
        relationship: linkRelationship.trim() || 'Parent / Guardian',
      },
    });
    if (res.ok) {
      setLinkStudentRegNo('');
      setFeedback({
        type: 'ok',
        text: 'Link request submitted. Academic & fee summaries stay hidden until the student grants consent.',
      });
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to submit link request.' });
    }
  };

  const handleBookConsultation = async () => {
    if (!selectedServiceId || !mtgDate || !mtgSlot) {
      setFeedback({ type: 'err', text: 'Select a service office, date, and time slot.' });
      return;
    }
    const res = await portalApiJson('/api/campus-services/appointments', {
      method: 'POST',
      body: {
        serviceId: selectedServiceId,
        date: mtgDate,
        timeSlot: mtgSlot,
        studentName: user?.fullName || 'Stakeholder',
        studentRegNo: user?.registrationNumber || undefined,
      },
    });
    if (res.ok) {
      setFeedback({ type: 'ok', text: 'Consultation appointment scheduled.' });
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to book consultation slot.' });
    }
  };

  const handleApplyPlacement = async (placementId: string) => {
    const coverLetter = (coverLetters[placementId] || '').trim();
    if (coverLetter.length < 10) {
      setFeedback({
        type: 'err',
        text: 'Please enter a short cover note or technical summary (minimum 10 characters).',
      });
      return;
    }
    const res = await portalApiJson(
      `/api/portal/stakeholder/careers/${encodeURIComponent(placementId)}/apply`,
      {
        method: 'POST',
        body: { coverLetter },
      }
    );
    if (res.ok) {
      setCoverLetters((prev) => ({ ...prev, [placementId]: '' }));
      setFeedback({ type: 'ok', text: 'Career application submitted successfully.' });
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to submit application.' });
    }
  };

  const handleUpdateCareerAppStatus = async (
    appId: string,
    status: 'SHORTLISTED' | 'ACCEPTED' | 'REJECTED'
  ) => {
    const res = await portalApiJson(
      `/api/portal/stakeholder/careers/applications/${encodeURIComponent(appId)}/status`,
      {
        method: 'PATCH',
        body: { status },
      }
    );
    if (res.ok) {
      setFeedback({ type: 'ok', text: `Application marked ${status}.` });
      await loadWorkspaceData();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Unable to update application status.' });
    }
  };

  const selectedService = services.find((s) => s.id === selectedServiceId) ?? services[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#092c60] via-[#153b70] to-[#0f274a] rounded-2xl p-6 text-white shadow-lg border border-blue-800/50">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
              <Bell className="w-4 h-4" />
              <span>Stakeholder Communications &amp; Pathways</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight mt-1">
              Notifications, Guardian Consent &amp; Careers Hub
            </h1>
            <p className="text-xs text-blue-100 mt-1 max-w-2xl">
              Live notification inbox &amp; channel preferences, student-consented guardian access,
              and industrial attachment placements.
            </p>
          </div>

          <div className="bg-black/25 border border-white/15 rounded-xl p-3 text-xs">
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-200 mb-1">
              Signed-In Account
            </div>
            <div className="font-extrabold text-white">{user?.fullName || 'Active Session'}</div>
            <div className="text-[11px] text-amber-300 font-semibold">
              {user?.roleTitle || primaryRole || 'Authenticated User'}
              {user?.registrationNumber ? ` · ${user.registrationNumber}` : ''}
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('notifications')}
          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'notifications'
              ? 'bg-[#153b70] text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Notifications &amp; Broadcasts ({unreadCount} Unread)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('guardians')}
          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'guardians'
              ? 'bg-[#153b70] text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Guardian Consent Portal</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('careers')}
          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'careers'
              ? 'bg-[#153b70] text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Careers &amp; Industrial Attachments ({placements.length})</span>
        </button>
      </div>

      {/* TAB 1: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#153b70]">In-App Notification Inbox</h2>
                <button
                  type="button"
                  onClick={() => void handleMarkAllRead()}
                  className="text-xs font-bold text-[#153b70] hover:underline"
                >
                  Mark All Read
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  {loading ? 'Loading notifications...' : 'No active notifications in your inbox.'}
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                      n.readAt ? 'bg-slate-50 border-slate-200' : 'bg-blue-50/70 border-blue-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#153b70] text-white text-[10px] font-bold">
                          {n.category}
                        </span>
                        <span className="font-extrabold text-slate-900">{n.title}</span>
                      </div>
                      <p className="text-slate-600 mt-1">{n.message}</p>
                      <div className="text-[10px] text-slate-400 mt-1 font-mono tabular-nums">
                        {new Date(n.createdAt).toLocaleString()}
                        {n.senderName ? ` • ${n.senderName}` : ''}
                      </div>
                    </div>
                    {!n.readAt && (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(n.id)}
                        className="px-2.5 py-1 rounded bg-white border border-slate-300 font-bold text-[#153b70] shrink-0"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {canBroadcast && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-extrabold text-[#153b70] flex items-center gap-1.5">
                  <Mail className="w-4 h-4" />
                  <span>Dispatched Broadcast Campaigns ({campaigns.length})</span>
                </h3>
                {campaigns.length === 0 ? (
                  <p className="text-xs text-slate-500">No broadcast campaigns sent yet.</p>
                ) : (
                  campaigns.map((cmp) => (
                    <div
                      key={cmp.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#153b70] mr-2">
                          [{cmp.category}]
                        </span>
                        <span className="font-bold text-slate-900">{cmp.title}</span>
                        <div className="text-[11px] text-slate-500">
                          Audience: {cmp.targetAudience} • Recipients: {cmp.recipientCount}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] shrink-0">
                        DELIVERED
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-extrabold text-[#153b70]">
                Channel Preferences (Email/SMS Opt-In)
              </h3>
              <div className="space-y-2 text-xs">
                {preferences.length === 0 ? (
                  <p className="text-slate-500">Sign in to manage channel preferences.</p>
                ) : (
                  preferences.map((p) => (
                    <div
                      key={p.category}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div className="font-extrabold text-slate-800 mb-1.5">{p.category}</div>
                      <div className="flex items-center gap-3 text-[11px]">
                        <label className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={p.inAppEnabled}
                            disabled={p.category === 'SECURITY'}
                            onChange={(e) =>
                              void handleTogglePreference(p, 'inAppEnabled', e.target.checked)
                            }
                          />
                          <span>In-App {p.category === 'SECURITY' && '(Locked)'}</span>
                        </label>
                        <label className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={p.emailEnabled}
                            disabled={p.category === 'SECURITY'}
                            onChange={(e) =>
                              void handleTogglePreference(p, 'emailEnabled', e.target.checked)
                            }
                          />
                          <span>Email</span>
                        </label>
                        <label className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={p.smsEnabled}
                            onChange={(e) =>
                              void handleTogglePreference(p, 'smsEnabled', e.target.checked)
                            }
                          />
                          <span>SMS</span>
                        </label>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {canBroadcast && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-extrabold text-[#153b70] flex items-center gap-1.5">
                  <Send className="w-4 h-4" />
                  <span>Broadcast Notification</span>
                </h3>
                <select
                  value={bcCategory}
                  onChange={(e) => setBcCategory(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
                >
                  <option value="ACADEMIC">ACADEMIC</option>
                  <option value="FINANCE">FINANCE</option>
                  <option value="ADMISSIONS">ADMISSIONS</option>
                  <option value="DOCUMENT">DOCUMENT</option>
                  <option value="GENERAL">GENERAL</option>
                </select>
                <input
                  type="text"
                  placeholder="Notification Title"
                  value={bcTitle}
                  onChange={(e) => setBcTitle(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
                />
                <textarea
                  placeholder="Message body..."
                  value={bcMsg}
                  onChange={(e) => setBcMsg(e.target.value)}
                  rows={2}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleBroadcast()}
                  className="w-full bg-[#153b70] text-white py-2 rounded-lg text-xs font-extrabold"
                >
                  Dispatch Broadcast
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GUARDIANS */}
      {activeTab === 'guardians' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs">
              <div className="font-extrabold text-[#153b70] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Optional Student-Controlled Guardian Sharing</span>
              </div>
              <p className="text-slate-600 mt-0.5">
                {consentNotice ||
                  'Guardian links are optional and never expose passwords or private counselling notes. Students may grant or revoke access anytime.'}
              </p>
            </div>

            {isStudent ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h2 className="text-base font-extrabold text-[#153b70]">
                  My Registered Guardians &amp; Consent Controls
                </h2>
                {studentGuardians.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No guardian contacts registered on your SIS profile yet.
                  </p>
                ) : (
                  studentGuardians.map((g) => (
                    <div
                      key={g.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-extrabold text-sm text-slate-900">
                          {g.fullName}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            ({g.relationship})
                          </span>
                        </div>
                        <div className="text-slate-600 mt-0.5">
                          {g.phoneNumber}
                          {g.email ? ` • ${g.email}` : ''}
                        </div>
                        {g.consentRecordedAt && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Consent recorded: {new Date(g.consentRecordedAt).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleGuardianConsent(g)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold text-xs ${
                          g.portalAccess
                            ? 'bg-red-600 text-white'
                            : 'bg-emerald-700 text-white'
                        }`}
                      >
                        {g.portalAccess && <XCircle className="w-3.5 h-3.5" />}
                        <span>{g.portalAccess ? 'Revoke Access' : 'Grant Portal Access'}</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h2 className="text-base font-extrabold text-[#153b70]">
                  Guardian Access Relationships
                </h2>
                {parentLinks.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No active guardian-student links found for this account.
                  </p>
                ) : (
                  parentLinks.map((lnk) => (
                    <div
                      key={lnk.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-extrabold text-sm text-slate-900">
                            {lnk.studentName}
                          </span>{' '}
                          <span className="font-mono text-slate-500">({lnk.studentRegNo})</span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                            lnk.consentStatus === 'GRANTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : lnk.consentStatus === 'REVOKED'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {lnk.consentStatus}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        {lnk.programme} • {lnk.campus} • {lnk.relationship}
                      </div>
                      {lnk.consentStatus === 'GRANTED' && (
                        <div className="mt-2 p-3 rounded-xl bg-white border border-blue-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <div className="text-[10px] font-bold text-slate-500">
                              ACADEMIC STANDING
                            </div>
                            <div className="font-extrabold text-[#153b70]">
                              {lnk.academicStanding || 'Restricted by student'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold text-slate-500">ATTENDANCE</div>
                            <div className="font-extrabold text-emerald-700 font-mono tabular-nums">
                              {lnk.attendanceSummaryPct !== null
                                ? `${lnk.attendanceSummaryPct}%`
                                : 'Restricted'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold text-slate-500">FEE BALANCE</div>
                            <div className="font-extrabold text-[#d92332] font-mono tabular-nums">
                              {lnk.feeBalanceKes !== null
                                ? `KES ${lnk.feeBalanceKes.toLocaleString()}`
                                : 'Restricted'}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {isStudent ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-extrabold text-[#153b70]">
                  Add Parent / Guardian Contact
                </h3>
                <input
                  type="text"
                  placeholder="Guardian Full Name"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Relationship (e.g. Parent)"
                  value={guardianRelationship}
                  onChange={(e) => setGuardianRelationship(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Phone Number"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="email"
                  placeholder="Guardian Email (optional)"
                  value={guardianEmail}
                  onChange={(e) => setGuardianEmail(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleAddGuardian()}
                  className="w-full bg-[#153b70] text-white py-2 rounded-lg text-xs font-extrabold"
                >
                  Save &amp; Grant Portal Consent
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-extrabold text-[#153b70]">
                  Request Student Portal Link
                </h3>
                <input
                  type="text"
                  placeholder="Student Reg No (e.g. HCA/STU/...)"
                  value={linkStudentRegNo}
                  onChange={(e) => setLinkStudentRegNo(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono uppercase"
                />
                <input
                  type="text"
                  placeholder="Relationship"
                  value={linkRelationship}
                  onChange={(e) => setLinkRelationship(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleRequestStudentLink()}
                  className="w-full bg-[#153b70] text-white py-2 rounded-lg text-xs font-extrabold"
                >
                  Submit Link Request
                </button>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-extrabold text-[#153b70] flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                <span>Office Consultation Appointments</span>
              </h3>
              {services.length > 0 && (
                <div className="space-y-2 pb-2 border-b border-slate-200">
                  <select
                    value={selectedServiceId}
                    onChange={(e) => {
                      setSelectedServiceId(e.target.value);
                      const svc = services.find((s) => s.id === e.target.value);
                      if (svc?.availableSlots[0]) setMtgSlot(svc.availableSlots[0]);
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.campus})
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={mtgDate}
                    onChange={(e) => setMtgDate(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
                  />
                  <select
                    value={mtgSlot}
                    onChange={(e) => setMtgSlot(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
                  >
                    {(selectedService?.availableSlots ?? []).map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleBookConsultation()}
                    className="w-full bg-[#153b70] text-white py-2 rounded-lg text-xs font-extrabold"
                  >
                    Book Consultation Slot
                  </button>
                </div>
              )}
              {appointments.length === 0 ? (
                <p className="text-xs text-slate-500">No consultation appointments scheduled.</p>
              ) : (
                appointments.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="font-bold text-slate-900">
                      <span className="font-mono text-[#153b70] mr-1.5">{m.bookingRef}</span>
                      {m.serviceName}
                    </div>
                    <div className="text-slate-500 font-mono tabular-nums">
                      {m.date} • {m.timeSlot} • {m.status}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CAREERS */}
      {activeTab === 'careers' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-[#153b70]">
                Open Career &amp; Industrial Attachment Opportunities
              </h2>
              {placements.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No verified industrial attachment opportunities published yet.
                </p>
              ) : (
                placements.map((opp) => (
                  <div
                    key={opp.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-[#153b70] font-bold text-[10px] mr-2">
                          {opp.departmentScope}
                        </span>
                        <span className="font-extrabold text-sm text-slate-900">
                          {opp.roleTitle}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        {opp.status}
                      </span>
                    </div>
                    <div className="text-slate-600">
                      Employer: <strong>{opp.companyName}</strong> • {opp.campusScope} • Slots:{' '}
                      <strong className="font-mono tabular-nums">{opp.slotsOpen}</strong> • Monthly
                      Stipend:{' '}
                      <strong className="font-mono tabular-nums">
                        KES {opp.stipendMonthlyKes.toLocaleString()}
                      </strong>
                    </div>

                    {opp.status === 'ACTIVE' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          placeholder="Short cover letter / technical stack summary..."
                          value={coverLetters[opp.id] || ''}
                          onChange={(e) =>
                            setCoverLetters((prev) => ({ ...prev, [opp.id]: e.target.value }))
                          }
                          className="flex-1 min-w-[200px] border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => void handleApplyPlacement(opp.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#153b70] text-white font-bold whitespace-nowrap shrink-0"
                        >
                          Apply In-Platform
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-extrabold text-[#153b70]">
                Submitted Career Applications ({careerApps.length})
              </h3>
              {careerApps.length === 0 ? (
                <p className="text-xs text-slate-500">No in-platform applications submitted yet.</p>
              ) : (
                careerApps.map((app) => (
                  <div
                    key={app.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5"
                  >
                    <div className="font-extrabold text-slate-900">{app.roleTitle}</div>
                    <div className="text-slate-600">
                      {app.companyName} • {app.studentName}{' '}
                      <span className="font-mono">({app.studentRegNo})</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-[#153b70] font-bold text-[10px]">
                        {app.status}
                      </span>
                      {canReviewCareers && app.status === 'SUBMITTED' && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateCareerAppStatus(app.id, 'SHORTLISTED')}
                          className="px-2.5 py-1 rounded bg-emerald-700 text-white font-bold text-[11px]"
                        >
                          Shortlist
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
