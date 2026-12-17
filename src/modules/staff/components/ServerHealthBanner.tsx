import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Database, RefreshCw, Server } from 'lucide-react';

interface ServerHealthPayload {
  success?: boolean;
  status?: string;
  service?: string;
  uptimeSeconds?: number;
  startedAt?: string;
  timestamp?: string;
  storage?: 'postgres' | 'local' | string;
  databaseConfigured?: boolean;
}

function formatUptime(totalSeconds?: number): string {
  if (typeof totalSeconds !== 'number' || !Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '—';
  }
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return days > 0 ? `${days}d ${pad(hours)}h ${pad(mins)}m` : `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export default function ServerHealthBanner() {
  const [health, setHealth] = useState<ServerHealthPayload | null>(null);
  const [state, setState] = useState<'checking' | 'operational' | 'degraded'>('checking');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const checkHealth = useCallback(async () => {
    if (typeof fetch !== 'function') return;
    setRefreshing(true);
    const started = Date.now();
    try {
      const res = await fetch('/api/health', { credentials: 'include' });
      const elapsed = Date.now() - started;
      setLatencyMs(elapsed);
      const data = (await res.json().catch(() => null)) as ServerHealthPayload | null;
      if (!res.ok || !data?.success || data.status !== 'ok') {
        setState('degraded');
        setHealth(data);
        return;
      }
      setHealth(data);
      setState('operational');
    } catch {
      setState('degraded');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
    if (typeof window === 'undefined') return;
    const interval = window.setInterval(() => {
      void checkHealth();
    }, 30000);
    return () => window.clearInterval(interval);
  }, [checkHealth]);

  const isOperational = state === 'operational';
  const isDegraded = state === 'degraded';
  const checkedAtLabel = health?.timestamp
    ? new Date(health.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';
  const storageLabel =
    health?.storage === 'postgres' || health?.databaseConfigured
      ? 'PostgreSQL'
      : health?.storage === 'local'
      ? 'Local Store'
      : 'Detecting...';

  return (
    <section
      aria-label="Operational uptime and server health status"
      className={`rounded-xl border px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs transition-colors ${
        isDegraded
          ? 'border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 text-red-950 dark:text-red-100'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
            isDegraded
              ? 'border-red-200 dark:border-red-800 bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
              : isOperational
              ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[#1769AA] dark:text-blue-400'
          }`}
        >
          {isDegraded ? (
            <AlertTriangle size={17} aria-hidden="true" />
          ) : isOperational ? (
            <CheckCircle2 size={17} aria-hidden="true" />
          ) : (
            <Server size={17} aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-xs font-bold text-[#102D50] dark:text-white">
              System Health:{' '}
              <span
                className={
                  isDegraded
                    ? 'text-red-700 dark:text-red-300'
                    : isOperational
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-[#1769AA] dark:text-blue-400'
                }
              >
                {isDegraded
                  ? 'Degraded'
                  : isOperational
                  ? 'Operational'
                  : 'Checking Server Status'}
              </span>
            </strong>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 truncate">
              {health?.service ?? 'hightech-college-portal'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="inline-flex items-center gap-1">
              <Activity size={12} className="text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
              Uptime {formatUptime(health?.uptimeSeconds)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Database size={12} className="text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
              Storage: {storageLabel}
            </span>
            {latencyMs !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>Response {latencyMs}ms</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Checked {checkedAtLabel}</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void checkHealth()}
        disabled={refreshing}
        className="self-start lg:self-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-[#102D50] dark:text-slate-100 whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
      >
        <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
        <span>{refreshing ? 'Checking...' : 'Check Health'}</span>
      </button>
    </section>
  );
}
