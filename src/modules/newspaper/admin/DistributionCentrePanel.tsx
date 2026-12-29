import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Send, ShieldAlert } from 'lucide-react';
import { portalApiJson } from '../../../lib/portalApi';

interface ChannelReadiness {
  channel: string;
  label: string;
  providerName: string;
  configured: boolean;
  statusNote: string;
  requiredEnvHint: string;
}

interface DistributionCampaignDTO {
  id: string;
  title: string;
  publicationId?: string;
  channels: string[];
  audiences: string[];
  subject: string;
  messageBody: string;
  status: string;
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  notConfiguredCount: number;
  approvedBy?: string;
  sentAt?: string;
  createdAt: string;
}

interface DeliveryLogDTO {
  id: string;
  campaignId: string;
  channel: string;
  recipientLabel: string;
  recipientTarget: string;
  status: string;
  provider: string;
  error?: string;
  attemptedAt: string;
}

interface OverviewPayload {
  channels: ChannelReadiness[];
  audienceCounts: Record<string, number>;
  templates: Array<{ id: string; name: string; channel: string; subject: string; body: string }>;
  campaigns: DistributionCampaignDTO[];
  logs: DeliveryLogDTO[];
  distributablePublications: Array<{ id: string; title: string; visibility: string; status: string; category: string }>;
  summary: {
    totalCampaigns: number;
    connectedChannels: number;
    totalRecipientsTargeted: number;
    totalDelivered: number;
  };
}

interface DistributionCentrePanelProps {
  preselectedPublicationId?: string;
  preselectedTitle?: string;
}

const AUDIENCE_LABELS: Record<string, string> = {
  STUDENTS: 'All Students',
  PARENTS: 'Parents & Guardians',
  LECTURERS: 'Lecturers',
  STAFF: 'Staff',
  ALUMNI: 'Alumni',
  APPLICANTS: 'Applicants',
  PUBLIC_SUBSCRIBERS: 'Public Subscribers',
};

export default function DistributionCentrePanel({
  preselectedPublicationId,
  preselectedTitle,
}: DistributionCentrePanelProps) {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: preselectedTitle ? `Distribute: ${preselectedTitle}` : '',
    publicationId: preselectedPublicationId || '',
    channels: ['EMAIL'] as string[],
    audiences: ['PUBLIC_SUBSCRIBERS'] as string[],
    subject: preselectedTitle ? `New Edition: ${preselectedTitle} — HIGHTECH TIMES` : 'New Publication from HIGHTECH INTERNATIONAL COLLEGE',
    messageBody:
      'Dear {{recipient}},\n\n{{title}} is now available to read and download securely.\n\nOpen publication: {{link}}\n\nEditorial Office\nHIGHTECH INTERNATIONAL COLLEGE',
    includeSecureLink: true,
    includePdfAttachment: false,
  });

  useEffect(() => {
    if (preselectedPublicationId) {
      setForm((prev) => ({
        ...prev,
        publicationId: preselectedPublicationId,
        title: preselectedTitle ? `Distribute: ${preselectedTitle}` : prev.title,
        subject: preselectedTitle ? `New Edition: ${preselectedTitle} — HIGHTECH TIMES` : prev.subject,
      }));
    }
  }, [preselectedPublicationId, preselectedTitle]);

  const flash = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 5000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    const res = await portalApiJson<OverviewPayload>('/api/newspaper/admin/distribution/overview');
    if (res.ok && res.data) {
      setData(res.data);
    } else {
      flash('err', res.error || 'Could not load Communication & Distribution Centre.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleItem = (list: string[], value: string) =>
    list.includes(value) ? list.filter((i) => i !== value) : [...list, value];

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await portalApiJson('/api/newspaper/admin/distribution/campaigns', {
      method: 'POST',
      body: form,
    });
    if (res.ok) {
      flash('ok', 'Distribution campaign created and queued for Chief Editor approval.');
      await load();
    } else {
      flash('err', res.error || 'Campaign blocked or invalid.');
    }
  };

  const handleApprove = async (id: string) => {
    const res = await portalApiJson(`/api/newspaper/admin/distribution/campaigns/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
    });
    if (res.ok) {
      flash('ok', 'Campaign approved. Ready to dispatch through live provider adapters.');
      await load();
    } else {
      flash('err', res.error || 'Approval failed.');
    }
  };

  const handleDispatch = async (id: string) => {
    setSendingId(id);
    const res = await portalApiJson<{ campaign: DistributionCampaignDTO }>(
      `/api/newspaper/admin/distribution/campaigns/${encodeURIComponent(id)}/send`,
      { method: 'POST' },
    );
    setSendingId(null);
    if (res.ok && res.data) {
      const c = res.data.campaign;
      flash(
        c.failedCount > 0 || c.notConfiguredCount > 0 ? 'err' : 'ok',
        `Dispatch finished: ${c.deliveredCount} sent/queued, ${c.failedCount} failed, ${c.notConfiguredCount} awaiting provider configuration.`,
      );
      await load();
    } else {
      flash('err', res.error || 'Dispatch failed.');
    }
  };

  if (loading && !data) {
    return <div className="p-6 text-sm text-slate-500">Loading Communication &amp; Distribution Centre...</div>;
  }
  if (!data) return null;

  const selectedPub = data.distributablePublications.find((p) => p.id === form.publicationId);

  return (
    <div className="space-y-6">
      {notice && (
        <div className={`ht-alert ${notice.type === 'ok' ? 'ht-alert--success' : 'ht-alert--warning'}`}>
          <span className="text-sm font-medium">{notice.text}</span>
        </div>
      )}

      {/* KPI Summary (Real Live Numbers Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryTile label="Campaigns Created" value={data.summary.totalCampaigns} />
        <SummaryTile label="Connected Channels" value={`${data.summary.connectedChannels} / ${data.channels.length}`} />
        <SummaryTile label="Targeted Recipients" value={data.summary.totalRecipientsTargeted} />
        <SummaryTile label="Actually Sent / Queued" value={data.summary.totalDelivered} />
      </div>

      {/* Live Channel Readiness */}
      <div className="ht-card">
        <div className="ht-card__header">
          <div>
            <h2 className="ht-card__title">Distribution Channels</h2>
            <p className="ht-card__subtitle">Live server-side provider readiness — unconfigured providers never fake delivery success</p>
          </div>
          <button type="button" onClick={() => void load()} className="ht-button ht-button--secondary ht-button--sm">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
          </button>
        </div>
        <div className="ht-card__body grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.channels.map((ch) => (
            <div key={ch.channel} className="border border-[var(--ht-border)] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-[#102d50] dark:text-white">{ch.label}</h3>
                <span className={`text-[11px] font-mono font-semibold ${ch.configured ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                  {ch.configured ? 'CONFIGURED' : 'SETUP REQUIRED'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{ch.providerName}</p>
              <p className="text-xs text-slate-500">{ch.statusNote}</p>
              {!ch.configured && (
                <p className="text-[10px] font-mono text-slate-500 pt-1">Env: {ch.requiredEnvHint}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Campaign Builder */}
      <form onSubmit={handleCreateCampaign} className="ht-card">
        <div className="ht-card__header">
          <div>
            <h2 className="ht-card__title">Create Distribution Campaign</h2>
            <p className="ht-card__subtitle">Internal documents are automatically blocked from public audiences and social media</p>
          </div>
        </div>
        <div className="ht-card__body space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="ht-field">
              <label className="ht-field__label">Campaign Title *</label>
              <input required className="ht-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="January 2027 Newspaper Release" />
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Approved Publication (Optional)</label>
              <select className="ht-input" value={form.publicationId} onChange={(e) => setForm({ ...form, publicationId: e.target.value })}>
                <option value="">General Announcement (No attachment)</option>
                {data.distributablePublications.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} [{p.visibility} · {p.status}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedPub && selectedPub.visibility !== 'PUBLIC' && (
            <div className="ht-alert ht-alert--warning text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Restricted document ({selectedPub.visibility}): Public Subscribers, Applicants, Telegram, Facebook, and Instagram are blocked.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">Channels</div>
              <div className="flex flex-wrap gap-2">
                {data.channels.map((ch) => (
                  <label key={ch.channel} className="inline-flex items-center gap-1.5 text-xs border border-[var(--ht-border)] px-3 py-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.channels.includes(ch.channel)}
                      onChange={() => setForm({ ...form, channels: toggleItem(form.channels, ch.channel) })}
                    />
                    {ch.label}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">Target Audiences (Live Counts)</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(AUDIENCE_LABELS).map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-1.5 text-xs border border-[var(--ht-border)] px-3 py-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.audiences.includes(key)}
                      onChange={() => setForm({ ...form, audiences: toggleItem(form.audiences, key) })}
                    />
                    {label} <span className="font-mono text-slate-500">({data.audienceCounts[key] ?? 0})</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="ht-field md:col-span-2">
              <label className="ht-field__label">Subject Line *</label>
              <input required className="ht-input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </div>
            <div className="ht-field">
              <label className="ht-field__label">Load Template</label>
              <select
                className="ht-input"
                defaultValue=""
                onChange={(e) => {
                  const tpl = data.templates.find((t) => t.id === e.target.value);
                  if (tpl) {
                    setForm({ ...form, subject: tpl.subject, messageBody: tpl.body });
                  }
                }}
              >
                <option value="">Choose a template...</option>
                {data.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>

          <div className="ht-field">
            <label className="ht-field__label">Message Body (supports {'{{recipient}}'}, {'{{title}}'}, {'{{summary}}'}, {'{{link}}'})</label>
            <textarea rows={4} required className="ht-input py-2" value={form.messageBody} onChange={(e) => setForm({ ...form, messageBody: e.target.value })} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={form.includeSecureLink}
                onChange={(e) => setForm({ ...form, includeSecureLink: e.target.checked })}
              />
              Attach short-lived signed download link (recommended)
            </label>
            <button type="submit" className="ht-button ht-button--primary ht-button--md">
              Submit Campaign for Approval
            </button>
          </div>
        </div>
      </form>

      {/* Campaigns Queue */}
      <div className="ht-card">
        <div className="ht-card__header"><h2 className="ht-card__title">Campaign Queue ({data.campaigns.length})</h2></div>
        <div className="ht-table-wrap border-0 rounded-none">
          <table className="ht-table">
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Channels</th>
                <th>Recipients</th>
                <th>Status</th>
                <th>Results</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.campaigns.length === 0 && (
                <tr><td colSpan={6} className="text-center py-6 text-slate-500">No distribution campaigns yet.</td></tr>
              )}
              {data.campaigns.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="font-semibold text-[#102d50] dark:text-white">{c.title}</div>
                    <div className="text-xs text-slate-500">{c.audiences.join(', ')}</div>
                  </td>
                  <td className="text-xs font-mono">{c.channels.join(', ')}</td>
                  <td className="font-mono text-xs">{c.recipientCount}</td>
                  <td className="font-mono text-xs">{c.status}</td>
                  <td className="font-mono text-xs">
                    {c.deliveredCount} sent · {c.failedCount} fail · {c.notConfiguredCount} unconfigured
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      {c.status === 'PENDING_APPROVAL' && (
                        <button type="button" onClick={() => void handleApprove(c.id)} className="ht-button ht-button--secondary ht-button--sm">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                      )}
                      {(c.status === 'APPROVED' || c.status === 'PARTIAL_FAILURE' || c.status === 'FAILED') && (
                        <button type="button" disabled={sendingId === c.id} onClick={() => void handleDispatch(c.id)} className="ht-button ht-button--primary ht-button--sm">
                          <Send className="w-3.5 h-3.5" /> {sendingId === c.id ? 'Sending...' : 'Dispatch'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Honest Delivery Logs */}
      {data.logs.length > 0 && (
        <div className="ht-card">
          <div className="ht-card__header"><h2 className="ht-card__title">Delivery Log ({data.logs.length})</h2></div>
          <div className="ht-table-wrap border-0 rounded-none">
            <table className="ht-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Channel</th>
                  <th>Recipient</th>
                  <th>Provider</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.slice(0, 30).map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono text-xs whitespace-nowrap">{log.attemptedAt.slice(0, 16).replace('T', ' ')}</td>
                    <td className="font-mono text-xs">{log.channel}</td>
                    <td className="text-xs">{log.recipientLabel} ({log.recipientTarget})</td>
                    <td className="text-xs">{log.provider}</td>
                    <td className="font-mono text-xs">{log.status}</td>
                    <td className="text-xs text-slate-500">{log.error || 'Accepted by provider'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="ht-stat-card">
      <div>
        <div className="ht-stat-card__label">{label}</div>
        <div className="ht-stat-card__value">{value}</div>
      </div>
    </div>
  );
}
