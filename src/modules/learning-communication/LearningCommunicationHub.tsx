import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  ClipboardCheck,
  MessageCircle,
  MessagesSquare,
  RefreshCw,
} from 'lucide-react';
import AlertCentre from './alerts/AlertCentre';
import ChatCentre from './chat/ChatCentre';
import DiscussionCentre from './discussions/DiscussionCentre';
import ExaminationCentre from './examinations/ExaminationCentre';
import LearningCentre from './learning/LearningCentre';
import NotificationCentre from './notifications/NotificationCentre';
import {
  learningCommunicationApi,
  type CourseItem,
  type LCSummaryResponse,
  type LCTabKey,
} from './services/learningCommunicationApi';
import {
  useLearningCommunicationSocket,
  type LCRealtimeEvent,
} from './services/learningCommunicationSocket';

interface LearningCommunicationHubProps {
  initialTab?: LCTabKey;
  title?: string;
}

const TABS: Array<{
  key: LCTabKey;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { key: 'discussions', label: 'Discussion Centre', subtitle: 'Forums & Q&A', icon: MessagesSquare },
  { key: 'learning', label: 'Learning Centre', subtitle: 'Online & Physical', icon: BookOpen },
  { key: 'examinations', label: 'Examination Centre', subtitle: 'CBT & Venues', icon: ClipboardCheck },
  { key: 'chat', label: 'Chat Centre', subtitle: 'Live Messaging', icon: MessageCircle },
  { key: 'notifications', label: 'Notifications', subtitle: 'Updates & Rules', icon: Bell },
  { key: 'alerts', label: 'Alerts Centre', subtitle: 'Urgent Notices', icon: AlertTriangle },
];

export default function LearningCommunicationHub({
  initialTab = 'discussions',
  title = 'Learning & Communication',
}: LearningCommunicationHubProps) {
  const [activeTab, setActiveTab] = useState<LCTabKey>(initialTab);
  const [summary, setSummary] = useState<LCSummaryResponse | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRealtimeEvent, setLastRealtimeEvent] = useState<LCRealtimeEvent | null>(null);
  const [liveAlertBanner, setLiveAlertBanner] = useState<{ title: string; severity: string } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadSummaryAndCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sum, crs] = await Promise.all([
        learningCommunicationApi.getSummary(),
        learningCommunicationApi.listCourses().catch(() => []),
      ]);
      setSummary(sum);
      setCourses(crs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Learning & Communication hub.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummaryAndCourses();
  }, [loadSummaryAndCourses]);

  const handleRealtimeEvent = useCallback((evt: LCRealtimeEvent) => {
    setLastRealtimeEvent(evt);
    if (evt.type === 'alert:new' && evt.alert && typeof evt.alert === 'object') {
      const a = evt.alert as { title?: string; severity?: string };
      setLiveAlertBanner({
        title: String(a.title ?? 'New institutional alert published'),
        severity: String(a.severity ?? 'HIGH'),
      });
    }
  }, []);

  const socket = useLearningCommunicationSocket(Boolean(summary?.actor.userId), handleRealtimeEvent);

  const actorUserId = summary?.actor.userId ?? '';
  const actorRole = summary?.actor.role ?? 'STUDENT';
  const permissions = summary?.actor.permissions ?? [];
  const onlineUserIds =
    socket.onlineUserIds.length > 0 ? socket.onlineUserIds : summary?.onlineUserIds ?? [];

  return (
    <div className="space-y-5">
      {/* Header & Integrated Summary Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1769AA] dark:text-blue-400">
              HIGHTECH INTERNATIONAL COLLEGE · Digital Learning &amp; Communication Suite
            </div>
            <h1 className="text-xl font-extrabold text-[#102D50] dark:text-white mt-0.5">{title}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Unified workspace for online &amp; physical classes, course discussions, online/physical exams, real-time messaging, notifications, and institutional alerts.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadSummaryAndCourses()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RefreshCw size={13} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Live Alert Banner if pushed via WebSocket */}
        {liveAlertBanner && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
          >
            <span className="font-semibold text-amber-900 dark:text-amber-200">
              [{liveAlertBanner.severity}] {liveAlertBanner.title}
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('alerts');
                setLiveAlertBanner(null);
              }}
              className="font-bold text-[#1769AA] hover:underline whitespace-nowrap"
            >
              View Alerts Centre
            </button>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
            {error}
          </div>
        )}

        {/* Six Interconnected Module Tabs */}
        <nav
          aria-label="Learning and Communication modules"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            let badge: number | null = null;
            if (summary) {
              if (tab.key === 'discussions') badge = summary.counts.discussions;
              if (tab.key === 'learning') badge = summary.counts.courses;
              if (tab.key === 'examinations') badge = summary.counts.assessments;
              if (tab.key === 'chat') badge = summary.counts.unreadChatCount || summary.counts.conversations;
              if (tab.key === 'alerts') badge = summary.counts.unacknowledgedAlertsCount || summary.counts.alerts;
            }
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#1769AA] bg-[#102D50] text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon
                    size={16}
                    className={active ? 'text-amber-300 shrink-0' : 'text-[#1769AA] dark:text-blue-400 shrink-0'}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{tab.label}</div>
                    <div className={`text-[10px] truncate ${active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      {tab.subtitle}
                    </div>
                  </div>
                </div>
                {badge !== null && (
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                      active ? 'text-amber-300' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </section>

      {loading && !summary ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          Loading Learning &amp; Communication workspace...
        </div>
      ) : (
        <>
          {activeTab === 'discussions' && (
            <DiscussionCentre
              courses={courses}
              actorUserId={actorUserId}
              actorRole={actorRole}
              permissions={permissions}
              onRefreshSummary={loadSummaryAndCourses}
            />
          )}
          {activeTab === 'learning' && (
            <LearningCentre
              courses={courses}
              actorRole={actorRole}
              permissions={permissions}
              onCoursesUpdated={loadSummaryAndCourses}
              onOpenTab={setActiveTab}
            />
          )}
          {activeTab === 'examinations' && (
            <ExaminationCentre
              courses={courses}
              actorRole={actorRole}
              permissions={permissions}
              onRefreshSummary={loadSummaryAndCourses}
            />
          )}
          {activeTab === 'chat' && (
            <ChatCentre
              actorUserId={actorUserId}
              actorRole={actorRole}
              permissions={permissions}
              onlineUserIds={onlineUserIds}
              wsConnected={socket.connected}
              lastRealtimeEvent={lastRealtimeEvent}
              onSubscribeConversation={socket.subscribeConversation}
              onSendTyping={socket.sendTyping}
              onRefreshSummary={loadSummaryAndCourses}
            />
          )}
          {activeTab === 'notifications' && <NotificationCentre />}
          {activeTab === 'alerts' && (
            <AlertCentre
              actorRole={actorRole}
              permissions={permissions}
              onRefreshSummary={loadSummaryAndCourses}
            />
          )}
        </>
      )}
    </div>
  );
}
