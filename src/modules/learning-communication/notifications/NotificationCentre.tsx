import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';

interface NotificationRow {
  id: string;
  category: string;
  priority: string;
  title: string;
  message: string;
  senderName: string;
  readAt: string | null;
  createdAt: string;
}

interface NotificationPref {
  category: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
}

export default function NotificationCentre() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [prefs, setPrefs] = useState<NotificationPref[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, prefRes] = await Promise.all([
        fetch(`/api/notifications?category=${encodeURIComponent(categoryFilter)}`, {
          credentials: 'include',
        }),
        fetch('/api/notifications/preferences', { credentials: 'include' }),
      ]);
      const listJson = (await listRes.json().catch(() => ({}))) as {
        success?: boolean;
        data?: { items?: NotificationRow[]; unreadCount?: number };
      };
      if (listRes.ok && listJson.success !== false) {
        setItems(listJson.data?.items ?? []);
        setUnreadCount(listJson.data?.unreadCount ?? 0);
      }
      const prefJson = (await prefRes.json().catch(() => ({}))) as {
        success?: boolean;
        data?: NotificationPref[];
      };
      if (prefRes.ok && prefJson.success !== false && Array.isArray(prefJson.data)) {
        setPrefs(prefJson.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id: string) => {
    await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
      credentials: 'include',
    });
    await loadNotifications();
  };

  const markAllRead = async () => {
    await fetch('/api/notifications/read-all', {
      method: 'POST',
      credentials: 'include',
    });
    await loadNotifications();
  };

  const togglePref = async (pref: NotificationPref, field: keyof Omit<NotificationPref, 'category'>) => {
    const next = { ...pref, [field]: !pref[field] };
    await fetch('/api/notifications/preferences', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: next.category,
        inAppEnabled: next.inAppEnabled,
        emailEnabled: next.emailEnabled,
        smsEnabled: next.smsEnabled,
        pushEnabled: next.pushEnabled,
      }),
    });
    await loadNotifications();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Bell size={16} className="text-[#1769AA]" />
            <span>Notification Centre</span>
            <span className="font-mono text-xs text-[#1769AA] tabular-nums">({unreadCount} unread)</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Academic, exam, assignment, discussion, fee, and security notifications
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter notifications by category"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
          >
            <option value="ALL">All Categories</option>
            <option value="ACADEMIC">Academic</option>
            <option value="FINANCE">Finance</option>
            <option value="SECURITY">Security</option>
            <option value="SYSTEM">System</option>
            <option value="GENERAL">General</option>
          </select>
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-[#102D50] dark:text-white hover:bg-slate-50 whitespace-nowrap"
          >
            <CheckCheck size={14} />
            <span>Mark All Read</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <div className="p-6 text-xs text-slate-500">Loading notifications...</div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Your notification inbox is empty for this category.
            </div>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-3 ${
                  n.readAt ? 'bg-slate-50/40 dark:bg-slate-900' : 'bg-blue-50/40 dark:bg-slate-800/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#1769AA]">{n.category}</span> · {n.priority} ·{' '}
                    <span className="tabular-nums">{new Date(n.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                </div>
                {!n.readAt && (
                  <button
                    type="button"
                    onClick={() => void markRead(n.id)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-[#1769AA] whitespace-nowrap shrink-0"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <h4 className="text-xs font-bold text-[#102D50] dark:text-white">
            Channel Delivery Preferences
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Configure in-app, email, SMS, and push channel preferences per notification category.
          </p>
          {prefs.length === 0 ? (
            <p className="text-xs text-slate-500">Default institutional preferences active.</p>
          ) : (
            <div className="space-y-2.5">
              {prefs.map((p) => (
                <div key={p.category} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{p.category}</div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                    {(
                      [
                        ['inAppEnabled', 'In-App'],
                        ['emailEnabled', 'Email'],
                        ['smsEnabled', 'SMS'],
                        ['pushEnabled', 'Push'],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={p[field]}
                          onChange={() => void togglePref(p, field)}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
