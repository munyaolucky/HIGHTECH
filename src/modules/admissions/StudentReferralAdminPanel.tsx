import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, RefreshCw, Save, Search, Settings2, ShieldAlert, Users } from 'lucide-react';

type Ambassador = {
  code: string;
  referrerName: string;
  registrationNumber: string;
  role: string;
  active: boolean;
  visits: number;
  applications: number;
  admitted: number;
  enrolled: number;
  tier?: { code: 'STARTER' | 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM'; label: string };
};

type CampaignConfig = {
  enabled: boolean;
  analyticsEnabled: boolean;
  allowStaffAmbassadors: boolean;
  title: string;
  campusLabel: string;
  welcomeMessage: string;
};

type Summary = {
  campaign?: CampaignConfig;
  totals: { ambassadors: number; activeAmbassadors: number; visits: number; applications: number; admitted: number; enrolled: number };
  ambassadors: Ambassador[];
};

export default function StudentReferralAdminPanel() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyCode, setBusyCode] = useState('');
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [showCampaignSettings, setShowCampaignSettings] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [campaignDraft, setCampaignDraft] = useState<CampaignConfig>({
    enabled: true,
    analyticsEnabled: true,
    allowStaffAmbassadors: true,
    title: 'Refer & Grow',
    campusLabel: 'Kitengela Campus',
    welcomeMessage: 'Share the opportunity to learn, innovate and succeed at HIGHTECH INTERNATIONAL COLLEGE, Kitengela Campus.',
  });

  const load = useCallback(async () => {
    try {
      setError('');
      const res = await fetch('/api/referrals/admin/summary', { credentials: 'include' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to load referral performance.');
      setData(json.data);
      if (json.data?.campaign) setCampaignDraft(json.data.campaign);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Referral report unavailable.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleAmbassador = async (row: Ambassador) => {
    try {
      setBusyCode(row.code);
      setError('');
      setNotice('');
      const res = await fetch(`/api/referrals/admin/${encodeURIComponent(row.code)}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !row.active }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to update ambassador code.');
      setNotice(`Referral code ${row.code} ${!row.active ? 'activated' : 'suspended'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update code.');
    } finally {
      setBusyCode('');
    }
  };

  const saveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingCampaign(true);
      setError('');
      setNotice('');
      const res = await fetch('/api/referrals/admin/campaign', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(campaignDraft),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Unable to save campaign settings.');
      setNotice('Refer & Grow campaign settings saved.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save campaign settings.');
    } finally {
      setSavingCampaign(false);
    }
  };

  const filteredAmbassadors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.ambassadors ?? []).filter((row) => {
      if (statusFilter === 'ACTIVE' && !row.active) return false;
      if (statusFilter === 'SUSPENDED' && row.active) return false;
      if (!q) return true;
      return row.referrerName.toLowerCase().includes(q) || row.registrationNumber.toLowerCase().includes(q) || row.code.toLowerCase().includes(q);
    });
  }, [data?.ambassadors, search, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-slate-900">Refer &amp; Grow · Ambassador Performance</h2>
          <p className="text-xs text-slate-500">Monitor invitations, recognition tiers (verified enrolments), applications, admissions, and enrolled students.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setShowCampaignSettings((v) => !v)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Settings2 size={14} /> Campaign Settings
          </button>
          <a href="/api/referrals/admin/export.csv" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <Download size={14} /> Export CSV
          </a>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"><ShieldAlert size={15} className="shrink-0" />{error}</div>}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800"><CheckCircle2 size={15} className="shrink-0" />{notice}</div>}

      {showCampaignSettings && (
        <form onSubmit={saveCampaign} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Campaign Configuration</h3>
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <label className="space-y-1 font-semibold text-slate-700"><span>Campaign Title</span><input type="text" value={campaignDraft.title} onChange={(e) => setCampaignDraft((c) => ({ ...c, title: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" required /></label>
            <label className="space-y-1 font-semibold text-slate-700"><span>Campus Label</span><input type="text" value={campaignDraft.campusLabel} onChange={(e) => setCampaignDraft((c) => ({ ...c, campusLabel: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" required /></label>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Public Welcome Message</span><textarea rows={2} value={campaignDraft.welcomeMessage} onChange={(e) => setCampaignDraft((c) => ({ ...c, welcomeMessage: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" required /></label>
          <div className="flex flex-wrap gap-5 text-xs font-semibold text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={campaignDraft.enabled} onChange={(e) => setCampaignDraft((c) => ({ ...c, enabled: e.target.checked }))} /> Campaign active</label>
            <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={campaignDraft.analyticsEnabled} onChange={(e) => setCampaignDraft((c) => ({ ...c, analyticsEnabled: e.target.checked }))} /> Record consented visits</label>
            <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={campaignDraft.allowStaffAmbassadors} onChange={(e) => setCampaignDraft((c) => ({ ...c, allowStaffAmbassadors: e.target.checked }))} /> Allow eligible staff ambassadors</label>
          </div>
          <div className="flex justify-end"><button type="submit" disabled={savingCampaign} className="inline-flex items-center gap-2 rounded-lg bg-[#102D50] px-4 py-2 text-xs font-bold text-white hover:bg-[#173d6c] disabled:opacity-60 cursor-pointer"><Save size={14} />{savingCampaign ? 'Saving…' : 'Save Campaign Settings'}</button></div>
        </form>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {[
              { label: 'Ambassadors', value: data.totals.ambassadors },
              { label: 'Active', value: data.totals.activeAmbassadors },
              { label: 'Visits', value: data.totals.visits },
              { label: 'Applications', value: data.totals.applications },
              { label: 'Admitted', value: data.totals.admitted },
              { label: 'Enrolled', value: data.totals.enrolled },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-semibold text-slate-500">{item.label}</div>
                <div className="mt-1 text-2xl font-black tabular-nums text-[#102D50]">{item.value}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ambassador, reg no., or code…" className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs" />
            </div>
            <div className="flex gap-1.5 text-xs">
              {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((status) => (
                <button key={status} type="button" onClick={() => setStatusFilter(status)} className={`rounded-lg px-3 py-1.5 font-bold transition cursor-pointer ${statusFilter === status ? 'bg-[#102D50] text-white' : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}>
                  {status === 'ALL' ? 'All' : status === 'ACTIVE' ? 'Active' : 'Suspended'}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {['#', 'Ambassador', 'Tier', 'Role', 'Registration', 'Code', 'Visits', 'Applications', 'Admitted', 'Enrolled', 'Status'].map((head) => (
                    <th key={head} className="px-4 py-3 font-bold">{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredAmbassadors.map((row, idx) => (
                  <tr key={row.code} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{row.referrerName}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        row.tier?.code === 'PLATINUM' ? 'bg-indigo-100 text-indigo-800'
                          : row.tier?.code === 'GOLD' ? 'bg-amber-100 text-amber-900'
                            : row.tier?.code === 'SILVER' ? 'bg-slate-200 text-slate-800'
                              : row.tier?.code === 'BRONZE' ? 'bg-orange-100 text-orange-800'
                                : 'bg-slate-100 text-slate-600'
                      }`}>
                        {row.tier?.code || 'STARTER'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.role}</td>
                    <td className="px-4 py-3 font-mono text-slate-700">{row.registrationNumber}</td>
                    <td className="px-4 py-3 font-mono font-bold text-[#102D50]">{row.code}</td>
                    <td className="px-4 py-3 tabular-nums">{row.visits}</td>
                    <td className="px-4 py-3 tabular-nums">{row.applications}</td>
                    <td className="px-4 py-3 tabular-nums">{row.admitted}</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-emerald-700">{row.enrolled}</td>
                    <td className="px-4 py-3">
                      <button type="button" disabled={busyCode === row.code} onClick={() => void toggleAmbassador(row)} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition cursor-pointer disabled:opacity-60 ${row.active ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-red-100 text-red-800 hover:bg-red-200'}`}>
                        {busyCode === row.code ? 'Saving…' : row.active ? 'Active · Suspend' : 'Suspended · Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredAmbassadors.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                <Users className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                {data.ambassadors.length === 0 ? 'No student ambassadors yet.' : 'No ambassadors match your current search or filter.'}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
