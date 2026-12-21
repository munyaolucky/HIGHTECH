import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Send } from 'lucide-react';
import { learningCommunicationApi, type AlertItem } from '../services/learningCommunicationApi';

interface AlertCentreProps {
  actorRole: string;
  permissions: string[];
  onRefreshSummary?: () => void;
}

const SEVERITIES = ['NORMAL', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
const CATEGORIES = ['ACADEMIC', 'EXAM', 'FINANCE', 'SAFETY', 'SYSTEM', 'EMERGENCY'] as const;
const SCOPES = ['ALL', 'ROLE', 'COURSE', 'DEPARTMENT'] as const;

export default function AlertCentre({ actorRole, permissions, onRefreshSummary }: AlertCentreProps) {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<'NORMAL' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('HIGH');
  const [category, setCategory] = useState('ACADEMIC');
  const [targetScope, setTargetScope] = useState('ALL');
  const [targetValue, setTargetValue] = useState('');
  const [requiresAck, setRequiresAck] = useState(true);
  const [publishNow, setPublishNow] = useState(true);

  const canCreate =
    actorRole === 'ADMIN' || actorRole === 'SUPER_ADMIN' || permissions.includes('alert:create');
  const canPublish =
    actorRole === 'ADMIN' || actorRole === 'SUPER_ADMIN' || permissions.includes('alert:publish');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await learningCommunicationApi.listAlerts();
      setAlerts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load alerts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await learningCommunicationApi.createAlert({
        title,
        message,
        severity,
        category,
        targetScope,
        targetValue: targetValue || undefined,
        requiresAcknowledgement: requiresAck,
        publishImmediately: canPublish && publishNow,
      });
      setTitle('');
      setMessage('');
      setTargetValue('');
      setShowCreate(false);
      await loadAlerts();
      onRefreshSummary?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save alert.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-600" />
            <span>Institutional Alerts Centre</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Urgent announcements, emergency campus warnings, exam venue updates, and acknowledgements
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap shrink-0"
          >
            <Plus size={14} />
            <span>{showCreate ? 'Close' : 'Issue Alert'}</span>
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {showCreate && canCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Alert Headline</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Urgent Exam Room Relocation — Hall B"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Severity</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as 'NORMAL' | 'MEDIUM' | 'HIGH' | 'CRITICAL')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Target Scope</label>
              <select
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                {SCOPES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Target Code (if scoped)</label>
              <input
                type="text"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder="e.g. STUDENT or course ID"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Alert Details</label>
            <textarea
              required
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Provide clear instructions and effective timestamps..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-200">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresAck}
                  onChange={(e) => setRequiresAck(e.target.checked)}
                />
                <span>Require recipient acknowledgement</span>
              </label>
              {canPublish && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publishNow}
                    onChange={(e) => setPublishNow(e.target.checked)}
                  />
                  <span>Publish broadcast immediately</span>
                </label>
              )}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102D50]"
            >
              <Send size={13} />
              <span>{canPublish && publishNow ? 'Publish Alert' : 'Save Draft'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-xs text-slate-500">
            Loading institutional alerts...
          </div>
        ) : alerts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No active institutional alerts or urgent notices at this time.
          </div>
        ) : (
          alerts.map((alert) => {
            const isCritical = alert.severity === 'CRITICAL' || alert.isEmergency;
            const isHigh = alert.severity === 'HIGH';
            return (
              <div
                key={alert.id}
                className={`rounded-xl border p-4 space-y-2 ${
                  isCritical
                    ? 'border-red-300 dark:border-red-900 bg-red-50/70 dark:bg-red-950/25'
                    : isHigh
                    ? 'border-amber-300 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {alert.severity} · {alert.category} · {alert.targetScope} · {alert.status} ·{' '}
                      <span className="tabular-nums">{new Date(alert.createdAt).toLocaleString()}</span>
                    </div>
                    <h4 className="text-sm font-bold text-[#102D50] dark:text-white mt-0.5">
                      {alert.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {alert.status === 'DRAFT' && canPublish && (
                      <button
                        type="button"
                        onClick={async () => {
                          await learningCommunicationApi.publishAlert(alert.id);
                          await loadAlerts();
                          onRefreshSummary?.();
                        }}
                        className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                      >
                        Publish Now
                      </button>
                    )}
                    {alert.status === 'PUBLISHED' && (
                      alert.acknowledgedByMe ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 size={14} /> Acknowledged
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            await learningCommunicationApi.acknowledgeAlert(alert.id);
                            await loadAlerts();
                            onRefreshSummary?.();
                          }}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#102D50] dark:text-white hover:bg-slate-50 whitespace-nowrap"
                        >
                          Acknowledge
                        </button>
                      )
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                  {alert.message}
                </p>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap justify-between gap-2">
                  <span>Issued by {alert.createdByName}</span>
                  <span className="tabular-nums">{alert.acknowledgementCount} acknowledgements</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
