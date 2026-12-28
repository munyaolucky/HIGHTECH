import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, RefreshCw } from 'lucide-react';

export interface AdmissionNotificationItem {
  id: string;
  title: string;
  message: string;
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL' | string;
  readAt?: string | null;
  senderName?: string | null;
  createdAt: string;
}

function formatNotificationDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

export default function AdmissionNotificationList() {
  const [items, setItems] = useState<AdmissionNotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnavailable(false);
    try {
      const res = await fetch('/api/notifications?category=ADMISSIONS', {
        credentials: 'include',
      });
      const json = await res.json().catch(() => null);
      if (res.status === 503 || json?.code === 'SCHEMA_NOT_SYNCED') {
        setUnavailable(true);
        setItems([]);
        return;
      }
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to load admission notifications.');
      }
      setItems(Array.isArray(json.data?.items) ? json.data.items : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load admission notifications.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    setMarkingId(id);
    try {
      const res = await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, readAt: new Date().toISOString() } : item
          )
        );
      }
    } finally {
      setMarkingId(null);
    }
  };

  const unreadCount = items.filter((item) => !item.readAt).length;

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell size={16} className="text-[#1769AA] dark:text-blue-400" />
          <h3 className="text-xs font-extrabold text-[#102D50] dark:text-white">
            Admissions Office Notifications
          </h3>
          {unreadCount > 0 && (
            <span className="rounded-md bg-[#1769AA] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
              {unreadCount} unread
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void loadNotifications()}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={12} />
          <span>Refresh</span>
        </button>
      </div>

      {unavailable ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          In-app notifications are temporarily unavailable while database tables synchronize.
        </p>
      ) : error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      ) : loading && items.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Loading admission notifications...
        </p>
      ) : items.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No admission updates yet. In-app notices appear here when the Admissions Office reviews your documents.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const isUnread = !item.readAt;
            const isHigh = item.priority === 'HIGH' || item.priority === 'CRITICAL';
            return (
              <li
                key={item.id}
                className={`rounded-xl border p-3 transition ${
                  isUnread
                    ? isHigh
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20'
                      : 'border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </span>
                      {isUnread && (
                        <span className="text-[10px] font-bold uppercase tracking-wide text-[#1769AA] dark:text-blue-400">
                          New
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                      {item.message}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.senderName || 'HIGHTECH Admissions Office'} · {formatNotificationDate(item.createdAt)}
                    </p>
                  </div>

                  {isUnread ? (
                    <button
                      type="button"
                      disabled={markingId === item.id}
                      onClick={() => void handleMarkRead(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-50 shrink-0"
                    >
                      <CheckCircle2 size={12} />
                      <span>{markingId === item.id ? 'Saving...' : 'Mark read'}</span>
                    </button>
                  ) : (
                    <span className="text-[10px] font-medium text-slate-400 shrink-0">Read</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
