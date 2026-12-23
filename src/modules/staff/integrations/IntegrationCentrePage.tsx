import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Mail,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import type {
  AnyIntegrationProvider,
  IntegrationAuditEvent,
  IntegrationDomain,
  IntegrationRegistryConfig,
  ProviderStatusView,
} from '../../../../shared/integrations';

interface DomainSummary {
  domain: IntegrationDomain;
  primary: string;
  primaryConfigured: boolean;
  configuredCount: number;
  enabledCount: number;
}

interface IntegrationSnapshot {
  config: IntegrationRegistryConfig;
  providers: ProviderStatusView[];
  domains: Record<IntegrationDomain, DomainSummary>;
  logs: IntegrationAuditEvent[];
}

const DOMAIN_META: Array<{
  key: IntegrationDomain;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    key: 'payments',
    title: 'Payments',
    subtitle: 'Daraja, IntaSend, and Pesapal (single-provider initiation only)',
    icon: CreditCard,
  },
  {
    key: 'email',
    title: 'Email',
    subtitle: 'Transactional delivery with definite-rejection failover',
    icon: Mail,
  },
  {
    key: 'sms',
    title: 'SMS',
    subtitle: "Infobip, Twilio, and Africa's Talking messaging",
    icon: MessageSquare,
  },
  {
    key: 'security',
    title: 'File Security',
    subtitle: 'Fail-closed static inspection, ClamAV, and optional OPSWAT',
    icon: ShieldCheck,
  },
];

export default function IntegrationCentrePage() {
  const [snapshot, setSnapshot] = useState<IntegrationSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [activeDomain, setActiveDomain] = useState<IntegrationDomain>('payments');

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/integrations/status', { credentials: 'include' });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: IntegrationSnapshot;
        error?: string;
      } | null;
      if (!res.ok || !json?.success || !json.data) {
        setNotice({ tone: 'err', text: json?.error || 'Could not load integration status.' });
        return;
      }
      setSnapshot(json.data);
    } catch {
      setNotice({ tone: 'err', text: 'Network error while loading integrations.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const patchConfig = async (patch: Partial<IntegrationRegistryConfig>) => {
    try {
      setSaving(true);
      setNotice(null);
      const res = await fetch('/api/integrations/config', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.success) {
        setNotice({ tone: 'err', text: json?.error || 'Failed to update integration settings.' });
        return;
      }
      setNotice({ tone: 'ok', text: 'Integration registry updated.' });
      await loadStatus();
    } catch {
      setNotice({ tone: 'err', text: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  const runTest = async (domain: IntegrationDomain, provider: AnyIntegrationProvider) => {
    const key = `${domain}:${provider}`;
    try {
      setTestingKey(key);
      setNotice(null);
      const res = await fetch(
        `/api/integrations/test/${encodeURIComponent(domain)}/${encodeURIComponent(provider)}`,
        {
          method: 'POST',
          credentials: 'include',
        }
      );
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: { ok: boolean; status: 'OK' | 'WARN' | 'FAILED'; message: string };
        error?: string;
      } | null;
      if (!res.ok || !json?.success || !json.data) {
        setNotice({ tone: 'err', text: json?.error || 'Provider check failed.' });
        return;
      }
      setNotice({
        tone: json.data.status === 'OK' ? 'ok' : json.data.status === 'WARN' ? 'warn' : 'err',
        text: `${provider}: ${json.data.message}`,
      });
      await loadStatus();
    } catch {
      setNotice({ tone: 'err', text: 'Network error while testing provider.' });
    } finally {
      setTestingKey(null);
    }
  };

  if (loading && !snapshot) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading integration centre...
      </div>
    );
  }

  const config = snapshot?.config;
  const domainProviders = (snapshot?.providers ?? []).filter((p) => p.domain === activeDomain);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#102D50] p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              Platform Administration · External Services
            </p>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
              <SlidersHorizontal size={22} />
              HI-TECH Integration Centre
            </h1>
            <p className="max-w-2xl text-sm text-slate-200">
              Choose primary and failover providers across payments, email, SMS, and file security.
              API keys and credentials are managed exclusively through server environment variables.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadStatus()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw size={15} />
            Refresh status
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : notice.tone === 'warn'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {notice.tone === 'ok' ? (
            <CheckCircle2 size={16} />
          ) : notice.tone === 'warn' ? (
            <AlertTriangle size={16} />
          ) : (
            <XCircle size={16} />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {snapshot && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {DOMAIN_META.map(({ key, title, icon: Icon }) => {
            const summary = snapshot.domains[key];
            const selected = activeDomain === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveDomain(key)}
                className={`rounded-2xl border p-4 text-left transition ${
                  selected
                    ? 'border-[#1769aa] bg-sky-50/60 ring-1 ring-[#1769aa]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[#102D50]">
                    <Icon size={17} className="text-[#1769aa]" />
                    {title}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      summary.primaryConfigured
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {summary.primaryConfigured ? 'Ready' : 'Env needed'}
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-slate-700">
                  Primary: <span className="text-[#102D50]">{summary.primary}</span>
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {summary.configuredCount} configured · {summary.enabledCount} enabled
                </p>
              </button>
            );
          })}
        </div>
      )}

      {config && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#102D50]">
                {DOMAIN_META.find((d) => d.key === activeDomain)?.title} Providers
              </h2>
              <p className="text-xs text-slate-500">
                {DOMAIN_META.find((d) => d.key === activeDomain)?.subtitle}
              </p>
            </div>

            {activeDomain === 'payments' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                Automatic payment failover is locked off to prevent duplicate charges.
              </div>
            )}

            {(activeDomain === 'email' || activeDomain === 'sms') && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#102D50]">
                <input
                  type="checkbox"
                  checked={config[activeDomain].automaticFailover}
                  disabled={saving}
                  onChange={(e) =>
                    void patchConfig({
                      [activeDomain]: {
                        ...config[activeDomain],
                        automaticFailover: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#1769aa]"
                />
                Fail over on definite rejection
              </label>
            )}

            {activeDomain === 'security' && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#102D50]">
                <input
                  type="checkbox"
                  checked={config.security.requireMultipleScans}
                  disabled={saving}
                  onChange={(e) =>
                    void patchConfig({
                      security: {
                        ...config.security,
                        requireMultipleScans: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#1769aa]"
                />
                Require multiple engines when available
              </label>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {domainProviders.map((provider) => {
              const isTesting = testingKey === `${provider.domain}:${provider.id}`;
              const toggleEnabled = () => {
                const current = config[activeDomain].enabled as string[];
                if (provider.isPrimary && provider.enabled) return;
                const next = provider.enabled
                  ? current.filter((id) => id !== provider.id)
                  : [...current, provider.id];
                void patchConfig({
                  [activeDomain]: {
                    ...config[activeDomain],
                    enabled: next,
                  },
                });
              };
              const setPrimary = () => {
                const current = config[activeDomain].enabled as string[];
                const nextEnabled = current.includes(provider.id)
                  ? current
                  : [provider.id, ...current];
                void patchConfig({
                  [activeDomain]: {
                    ...config[activeDomain],
                    primary: provider.id,
                    enabled: nextEnabled,
                  },
                });
              };

              return (
                <div
                  key={provider.id}
                  className={`rounded-xl border p-4 ${
                    provider.isPrimary ? 'border-[#1769aa] bg-sky-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-[#102D50]">{provider.label}</h3>
                        {provider.isPrimary && (
                          <span className="rounded bg-[#102D50] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                            Primary
                          </span>
                        )}
                        {!provider.implemented && (
                          <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                            Catalog only
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{provider.summary}</p>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        provider.configured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {provider.configured ? 'Configured' : 'Awaiting env'}
                    </span>
                  </div>

                  {provider.privacyNote && (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">
                      {provider.privacyNote}
                    </p>
                  )}

                  {provider.requiredEnvVars.length > 0 && (
                    <div className="mt-3 text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-700">Server variables: </span>
                      {provider.requiredEnvVars.map((envName, idx) => {
                        const missing = provider.missingEnvVars.includes(envName);
                        return (
                          <span key={envName}>
                            <code
                              className={`rounded px-1.5 py-0.5 font-mono ${
                                missing
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {envName}
                            </code>
                            {idx < provider.requiredEnvVars.length - 1 ? ' ' : ''}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={saving || provider.isPrimary}
                      onClick={setPrimary}
                      className="rounded-lg bg-[#102D50] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#173e6e] disabled:opacity-50"
                    >
                      {provider.isPrimary ? 'Active primary' : 'Set as primary'}
                    </button>
                    <button
                      type="button"
                      disabled={saving || provider.isPrimary}
                      onClick={toggleEnabled}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#102D50] transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      {provider.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      disabled={isTesting}
                      onClick={() => void runTest(provider.domain, provider.id)}
                      className="rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#1769aa] transition hover:bg-sky-100 disabled:opacity-50"
                    >
                      {isTesting ? 'Checking...' : 'Check status'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-extrabold text-[#102D50]">Recent Integration Activity</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Changes to provider selection and server readiness checks are recorded here without storing secret keys.
        </p>
        {snapshot && snapshot.logs.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 pr-3 font-semibold">Area</th>
                  <th className="py-2 pr-3 font-semibold">Provider</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Summary</th>
                  <th className="py-2 font-semibold">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {snapshot.logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold capitalize text-[#102D50]">
                      {log.domain}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-700">
                      {log.provider}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          log.status === 'OK'
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.status === 'WARN'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{log.summary}</td>
                    <td className="whitespace-nowrap py-2.5 text-slate-500">{log.actorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
            No integration changes or provider checks recorded yet.
          </p>
        )}
      </div>
    </div>
  );
}
