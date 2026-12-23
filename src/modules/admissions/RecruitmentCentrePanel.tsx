import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  Megaphone,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';

type LeadStatus = 'NEW' | 'CONTACTED' | 'INTERESTED' | 'FOLLOW_UP' | 'APPLIED' | 'ADMITTED' | 'ENROLLED' | 'NOT_INTERESTED' | 'LOST';

type LeadRecord = {
  id: string;
  leadNumber: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  preferredCourse: string | null;
  preferredIntake: string | null;
  source: string;
  referralCode: string | null;
  assignedTo: string | null;
  assignedOfficerName?: string | null;
  status: LeadStatus;
  createdAt: string;
};

type FollowUpRecord = {
  id: string;
  leadId: string;
  leadNumber?: string | null;
  leadName?: string | null;
  leadPhone?: string | null;
  assignedOfficerName?: string | null;
  dueAt: string;
  title: string;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
};

type CampaignRecord = {
  id: string;
  name: string;
  campaignCode: string;
  description: string | null;
  source: string;
  status: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  leadCount?: number;
  admittedCount?: number;
  enrolledCount?: number;
};

type StaffOption = { id: string; fullName: string; role: string };

type DashboardData = {
  totalLeads: number;
  newThisMonth: number;
  unassigned: number;
  overdueFollowUps: number;
  pendingFollowUps: number;
  conversionRates: { enquiryToApplicationPct: number; enquiryToAdmissionPct: number; enquiryToEnrolmentPct: number };
  byStatus: Array<{ status: LeadStatus; count: number }>;
  officers: StaffOption[];
};

const LEAD_STATUS_OPTIONS: LeadStatus[] = ['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'APPLIED', 'ADMITTED', 'ENROLLED', 'NOT_INTERESTED', 'LOST'];
const SOURCE_OPTIONS = ['WEBSITE', 'REFERRAL', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'OPEN_DAY', 'SCHOOL_VISIT', 'WALK_IN', 'PHONE', 'EVENT', 'OTHER'];

export default function RecruitmentCentrePanel() {
  const [subTab, setSubTab] = useState<'overview' | 'leads' | 'followups' | 'campaigns'>('overview');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [leadTotal, setLeadTotal] = useState(0);
  const [leadPage, setLeadPage] = useState(1);
  const [leadTotalPages, setLeadTotalPages] = useState(1);
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const [interactionLead, setInteractionLead] = useState<LeadRecord | null>(null);
  const [interactionType, setInteractionType] = useState('CALL');
  const [interactionSubject, setInteractionSubject] = useState('');
  const [interactionDesc, setInteractionDesc] = useState('');

  const [followUpLead, setFollowUpLead] = useState<LeadRecord | null>(null);
  const [followUpTitle, setFollowUpTitle] = useState('');
  const [followUpDue, setFollowUpDue] = useState('');
  const [followUpAssignee, setFollowUpAssignee] = useState('');

  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [campName, setCampName] = useState('');
  const [campCode, setCampCode] = useState('');
  const [campSource, setCampSource] = useState('WHATSAPP');
  const [campDesc, setCampDesc] = useState('');

  const loadDashboard = useCallback(async () => {
    const res = await fetch('/api/recruitment/dashboard', { credentials: 'include' });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to load recruitment overview.');
    setDashboard(json.data);
  }, []);

  const loadLeads = useCallback(async () => {
    const params = new URLSearchParams({ page: String(leadPage), limit: '20' });
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter) params.set('status', statusFilter);
    if (sourceFilter) params.set('source', sourceFilter);
    const res = await fetch(`/api/recruitment/leads?${params.toString()}`, { credentials: 'include' });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to load prospective students.');
    setLeads(json.data.leads ?? []);
    setLeadTotal(Number(json.data.total ?? 0));
    setLeadTotalPages(Number(json.data.totalPages ?? 1));
  }, [leadPage, search, statusFilter, sourceFilter]);

  const loadFollowUps = useCallback(async () => {
    const res = await fetch('/api/recruitment/followups', { credentials: 'include' });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to load follow-ups.');
    setFollowUps(json.data ?? []);
  }, []);

  const loadCampaigns = useCallback(async () => {
    const res = await fetch('/api/recruitment/campaigns', { credentials: 'include' });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to load campaigns.');
    setCampaigns(json.data ?? []);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      await Promise.all([loadDashboard(), loadLeads(), loadFollowUps(), loadCampaigns()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Recruitment Centre.');
    } finally {
      setLoading(false);
    }
  }, [loadDashboard, loadLeads, loadFollowUps, loadCampaigns]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleStatusChange = async (leadId: string, status: LeadStatus) => {
    try {
      setError('');
      setNotice('');
      const res = await fetch(`/api/recruitment/leads/${encodeURIComponent(leadId)}/status`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Status update failed.');
      setNotice(`Lead updated to ${status.replace('_', ' ')}.`);
      await Promise.all([loadLeads(), loadDashboard()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleAssign = async (leadId: string, assignedTo: string) => {
    try {
      setError('');
      setNotice('');
      const res = await fetch(`/api/recruitment/leads/${encodeURIComponent(leadId)}/assign`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assignedTo: assignedTo || null }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Assignment failed.');
      setNotice('Lead assignment updated.');
      await Promise.all([loadLeads(), loadDashboard()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign officer.');
    }
  };

  const handleSubmitInteraction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interactionLead) return;
    try {
      setError('');
      setNotice('');
      const res = await fetch(`/api/recruitment/leads/${encodeURIComponent(interactionLead.id)}/interactions`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interactionType, direction: 'OUTBOUND', subject: interactionSubject, description: interactionDesc }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Failed to log interaction.');
      setNotice(`Interaction recorded for ${interactionLead.leadNumber}.`);
      setInteractionLead(null);
      setInteractionSubject('');
      setInteractionDesc('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log interaction.');
    }
  };

  const handleSubmitFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpLead) return;
    try {
      setError('');
      setNotice('');
      const res = await fetch('/api/recruitment/followups', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: followUpLead.id, title: followUpTitle, dueAt: new Date(followUpDue).toISOString(), assignedTo: followUpAssignee || undefined }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Failed to schedule follow-up.');
      setNotice(`Follow-up scheduled for ${followUpLead.leadNumber}.`);
      setFollowUpLead(null);
      setFollowUpTitle('');
      setFollowUpDue('');
      setFollowUpAssignee('');
      await Promise.all([loadFollowUps(), loadDashboard()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule follow-up.');
    }
  };

  const handleCompleteFollowUp = async (id: string) => {
    try {
      setError('');
      setNotice('');
      const res = await fetch(`/api/recruitment/followups/${encodeURIComponent(id)}/complete`, { method: 'PATCH', credentials: 'include' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to complete follow-up.');
      setNotice('Follow-up marked as completed.');
      await Promise.all([loadFollowUps(), loadDashboard()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete follow-up.');
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      setNotice('');
      const res = await fetch('/api/recruitment/campaigns', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: campName, campaignCode: campCode, source: campSource, description: campDesc || undefined, status: 'ACTIVE' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to create campaign.');
      setNotice(`Campaign "${campName}" created.`);
      setShowCampaignForm(false);
      setCampName('');
      setCampCode('');
      setCampDesc('');
      await loadCampaigns();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create campaign.');
    }
  };

  const handleCampaignStatus = async (id: string, status: CampaignRecord['status']) => {
    try {
      setError('');
      setNotice('');
      const res = await fetch(`/api/recruitment/campaigns/${encodeURIComponent(id)}/status`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to update campaign.');
      setNotice(`Campaign status updated to ${status}.`);
      await loadCampaigns();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update campaign status.');
    }
  };

  const officers = dashboard?.officers ?? [];
  const totalLeadsSafe = Math.max(1, dashboard?.totalLeads ?? 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-slate-900">Recruitment Centre · Prospective Student CRM</h2>
          <p className="text-xs text-slate-500">Manage enquiries, follow-up tasks, digital campaigns, and real conversion metrics from enquiry to enrolment.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/recruitment/leads/export.csv" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <Download size={14} /> Export Leads CSV
          </a>
          <button type="button" onClick={() => void refreshAll()} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {([
          { id: 'overview', label: 'Overview' },
          { id: 'leads', label: `Prospective Students (${leadTotal})` },
          { id: 'followups', label: `Follow-ups (${dashboard?.pendingFollowUps ?? 0})` },
          { id: 'campaigns', label: `Campaigns (${campaigns.length})` },
        ] as const).map((tab) => (
          <button key={tab.id} type="button" onClick={() => setSubTab(tab.id)} className={`rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer ${subTab === tab.id ? 'bg-[#102D50] text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"><ShieldAlert size={15} className="shrink-0" />{error}</div>}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800"><CheckCircle2 size={15} className="shrink-0" />{notice}</div>}

      {subTab === 'overview' && dashboard && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Total Enquiries', value: dashboard.totalLeads },
              { label: 'New This Month', value: dashboard.newThisMonth },
              { label: 'Unassigned Leads', value: dashboard.unassigned },
              { label: 'Overdue Follow-ups', value: dashboard.overdueFollowUps },
            ].map((card) => (
              <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-semibold text-slate-500">{card.label}</div>
                <div className="mt-1 text-2xl font-black tabular-nums text-[#102D50]">{card.value}</div>
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Conversion Funnel</h3>
              {[
                { label: 'Enquiry → Applied', pct: dashboard.conversionRates.enquiryToApplicationPct, variant: 'ht-progress--primary' },
                { label: 'Enquiry → Admitted', pct: dashboard.conversionRates.enquiryToAdmissionPct, variant: 'ht-progress--warning' },
                { label: 'Enquiry → Enrolled', pct: dashboard.conversionRates.enquiryToEnrolmentPct, variant: 'ht-progress--success' },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-700"><span>{row.label}</span><span className="tabular-nums">{row.pct}%</span></div>
                  <progress value={row.pct} max={100} className={`ht-progress ${row.variant} w-full`} />
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">Enquiries by Pipeline Stage</h3>
              {dashboard.byStatus.map((row) => (
                <div key={row.status} className="space-y-1">
                  <div className="flex justify-between text-xs"><span className="font-semibold text-slate-700">{row.status.replace('_', ' ')}</span><span className="tabular-nums font-bold text-[#102D50]">{row.count}</span></div>
                  <progress value={Math.round((row.count / totalLeadsSafe) * 100)} max={100} className="ht-progress ht-progress--primary w-full" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'leads' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input type="search" value={search} onChange={(e) => { setLeadPage(1); setSearch(e.target.value); }} placeholder="Search lead #, name, phone, course, or referral code..." className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs" />
            </div>
            <select value={statusFilter} onChange={(e) => { setLeadPage(1); setStatusFilter(e.target.value); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
              <option value="">All Statuses</option>
              {LEAD_STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </select>
            <select value={sourceFilter} onChange={(e) => { setLeadPage(1); setSourceFilter(e.target.value); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
              <option value="">All Sources</option>
              {SOURCE_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-bold">Lead</th>
                  <th className="px-4 py-3 font-bold">Contact</th>
                  <th className="px-4 py-3 font-bold">Programme &amp; Intake</th>
                  <th className="px-4 py-3 font-bold">Source</th>
                  <th className="px-4 py-3 font-bold">Officer</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3"><div className="font-bold text-slate-900">{lead.firstName} {lead.lastName}</div><div className="font-mono text-[11px] text-slate-500">{lead.leadNumber}</div></td>
                    <td className="px-4 py-3"><div className="text-slate-800">{lead.phone}</div>{lead.email && <div className="text-[11px] text-slate-500">{lead.email}</div>}</td>
                    <td className="px-4 py-3"><div className="font-semibold text-slate-800">{lead.preferredCourse || 'Undecided'}</div><div className="text-[11px] text-slate-500">{lead.preferredIntake || '—'}</div></td>
                    <td className="px-4 py-3"><div className="font-semibold text-slate-700">{lead.source.replace('_', ' ')}</div>{lead.referralCode && <div className="font-mono text-[11px] text-[#1769AA]">Ref: {lead.referralCode}</div>}</td>
                    <td className="px-4 py-3">
                      <select value={lead.assignedTo ?? ''} onChange={(e) => void handleAssign(lead.id, e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px]">
                        <option value="">Unassigned</option>
                        {officers.map((off) => <option key={off.id} value={off.id}>{off.fullName}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select value={lead.status} onChange={(e) => void handleStatusChange(lead.id, e.target.value as LeadStatus)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-bold text-[#102D50]">
                        {LEAD_STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st.replace('_', ' ')}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setInteractionLead(lead)} className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"><MessageSquarePlus size={12} />Log</button>
                        <button type="button" onClick={() => setFollowUpLead(lead)} className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"><CalendarClock size={12} />Follow-up</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {leads.length === 0 && <div className="p-8 text-center text-sm text-slate-500"><Users className="mx-auto mb-2 h-6 w-6 text-slate-400" />No prospective student enquiries found yet. Share <span className="font-mono font-bold">/enquire</span> to start capturing leads.</div>}
          </div>

          {leadTotalPages > 1 && (
            <div className="flex items-center justify-end gap-2 text-xs">
              <button type="button" disabled={leadPage <= 1} onClick={() => setLeadPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold disabled:opacity-50 cursor-pointer">Previous</button>
              <span className="font-semibold text-slate-600">Page {leadPage} of {leadTotalPages}</span>
              <button type="button" disabled={leadPage >= leadTotalPages} onClick={() => setLeadPage((p) => Math.min(leadTotalPages, p + 1))} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold disabled:opacity-50 cursor-pointer">Next</button>
            </div>
          )}
        </div>
      )}

      {subTab === 'followups' && (
        <div className="space-y-3">
          {followUps.map((fu) => {
            const isOverdue = fu.status === 'PENDING' && new Date(fu.dueAt).getTime() < Date.now();
            return (
              <div key={fu.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{fu.title}</span>
                    {isOverdue && <span className="rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">Overdue</span>}
                    {fu.status === 'COMPLETED' && <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">Completed</span>}
                  </div>
                  <div className="text-xs text-slate-600">{fu.leadName || fu.leadId} {fu.leadNumber ? `(${fu.leadNumber})` : ''} {fu.leadPhone ? `· ${fu.leadPhone}` : ''}</div>
                  <div className="text-[11px] text-slate-500">Due: {new Date(fu.dueAt).toLocaleString()} {fu.assignedOfficerName ? `· Assigned to ${fu.assignedOfficerName}` : ''}</div>
                </div>
                {fu.status === 'PENDING' && (
                  <button type="button" onClick={() => void handleCompleteFollowUp(fu.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer">
                    <CheckCircle2 size={14} /> Mark Completed
                  </button>
                )}
              </div>
            );
          })}
          {followUps.length === 0 && <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500"><CalendarClock className="mx-auto mb-2 h-6 w-6 text-slate-400" />No follow-up tasks scheduled yet.</div>}
        </div>
      )}

      {subTab === 'campaigns' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setShowCampaignForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#173d6c] cursor-pointer"><Plus size={14} /> New Campaign</button>
          </div>
          {showCampaignForm && (
            <form onSubmit={handleCreateCampaign} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Create Recruitment Campaign</h3>
              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <label className="space-y-1 font-semibold text-slate-700"><span>Campaign Name *</span><input type="text" required value={campName} onChange={(e) => setCampName(e.target.value)} placeholder="Jan 2027 WhatsApp Drive" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
                <label className="space-y-1 font-semibold text-slate-700"><span>Campaign Code *</span><input type="text" required value={campCode} onChange={(e) => setCampCode(e.target.value.toUpperCase())} placeholder="JAN2027-WA" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-slate-900" /></label>
                <label className="space-y-1 font-semibold text-slate-700"><span>Primary Source</span><select value={campSource} onChange={(e) => setCampSource(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900">{SOURCE_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select></label>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Description (optional)</span><input type="text" value={campDesc} onChange={(e) => setCampDesc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
              <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowCampaignForm(false)} className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 cursor-pointer">Cancel</button><button type="submit" className="rounded-lg bg-[#102D50] px-4 py-2 text-xs font-bold text-white hover:bg-[#173d6c] cursor-pointer">Save Campaign</button></div>
            </form>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {campaigns.map((camp) => (
              <div key={camp.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div><h4 className="text-sm font-bold text-slate-900">{camp.name}</h4><div className="mt-0.5 font-mono text-[11px] text-slate-500">/enquire?campaign={camp.campaignCode}</div></div>
                  <select value={camp.status} onChange={(e) => void handleCampaignStatus(camp.id, e.target.value as CampaignRecord['status'])} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-[#102D50]">
                    {(['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED'] as const).map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                {camp.description && <p className="text-xs text-slate-600">{camp.description}</p>}
                <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center text-xs">
                  <div><div className="text-[11px] text-slate-500">Leads</div><div className="font-black tabular-nums text-[#102D50]">{camp.leadCount ?? 0}</div></div>
                  <div><div className="text-[11px] text-slate-500">Admitted</div><div className="font-black tabular-nums text-amber-700">{camp.admittedCount ?? 0}</div></div>
                  <div><div className="text-[11px] text-slate-500">Enrolled</div><div className="font-black tabular-nums text-emerald-700">{camp.enrolledCount ?? 0}</div></div>
                </div>
              </div>
            ))}
          </div>
          {campaigns.length === 0 && <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500"><Megaphone className="mx-auto mb-2 h-6 w-6 text-slate-400" />No recruitment campaigns created yet.</div>}
        </div>
      )}

      {interactionLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSubmitInteraction} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[#102D50]">Log Interaction · {interactionLead.leadNumber}</h3>
            <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Channel</span><select value={interactionType} onChange={(e) => setInteractionType(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900">{(['CALL', 'WHATSAPP', 'SMS', 'EMAIL', 'MEETING', 'CAMPUS_VISIT', 'NOTE'] as const).map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}</select></label>
            <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Subject</span><input type="text" value={interactionSubject} onChange={(e) => setInteractionSubject(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
            <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Notes *</span><textarea rows={3} required value={interactionDesc} onChange={(e) => setInteractionDesc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setInteractionLead(null)} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 cursor-pointer">Cancel</button><button type="submit" className="rounded-lg bg-[#102D50] px-4 py-2 text-xs font-bold text-white cursor-pointer">Save Log</button></div>
          </form>
        </div>
      )}

      {followUpLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSubmitFollowUp} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[#102D50]">Schedule Follow-up · {followUpLead.leadNumber}</h3>
            <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Task Title *</span><input type="text" required value={followUpTitle} onChange={(e) => setFollowUpTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
            <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Due Date &amp; Time *</span><input type="datetime-local" required value={followUpDue} onChange={(e) => setFollowUpDue(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
            <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Assign To (optional)</span><select value={followUpAssignee} onChange={(e) => setFollowUpAssignee(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"><option value="">Myself</option>{officers.map((off) => <option key={off.id} value={off.id}>{off.fullName}</option>)}</select></label>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setFollowUpLead(null)} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 cursor-pointer">Cancel</button><button type="submit" className="rounded-lg bg-[#102D50] px-4 py-2 text-xs font-bold text-white cursor-pointer">Schedule Task</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
