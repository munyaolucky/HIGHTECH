import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  Command,
  HelpCircle,
  Languages,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  buildPermittedNavigationTree,
  type NavNode,
} from '../../config/navigationTree';
import { hasStaffPermission, type StaffRole } from '../../config/staff-navigation';

interface HeaderNotificationItem {
  id: string;
  title: string;
  message: string;
  readAt?: string | null;
  createdAt?: string;
}

interface HeaderTaskItem {
  id: string;
  title: string;
  description: string;
  status: string;
}

interface Props {
  staffName: string;
  staffRole: StaffRole | 'UNCONFIGURED';
  actualRole?: string;
  activePath: string;
  activeCampus: string;
  allowedCampuses: string[];
  permissions: string[];
  permittedItems?: NavNode[];
  badgesByPath?: Record<string, number>;
  language?: 'en' | 'sw';
  sessionExpiresAt?: string | null;
  sessionWarningMinutes?: number;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  sidebarCollapsed: boolean;
  onToggleCollapse: () => void;
  onCampusChange: (campus: string) => void;
  onLanguageChange?: (lang: 'en' | 'sw') => void;
  onExtendSession?: () => Promise<void>;
  onOpenCommandPalette?: () => void;
  onMenuClick: () => void;
  onNavigate: (path: string) => void;
  onRequestLogout: () => void;
}

export default function StaffHeader({
  staffName,
  staffRole,
  actualRole,
  activePath,
  activeCampus,
  allowedCampuses,
  permissions,
  permittedItems,
  badgesByPath = {},
  language = 'en',
  sessionExpiresAt,
  sessionWarningMinutes = 15,
  maintenanceMode = false,
  maintenanceMessage,
  sidebarCollapsed,
  onToggleCollapse,
  onCampusChange,
  onLanguageChange,
  onExtendSession,
  onOpenCommandPalette,
  onMenuClick,
  onNavigate,
  onRequestLogout,
}: Props) {
  const { theme, toggleTheme } = useTheme();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifRefreshTick, setNotifRefreshTick] = useState(0);
  const [extendingSession, setExtendingSession] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [notifications, setNotifications] = useState<HeaderNotificationItem[]>([]);
  const [serverTasks, setServerTasks] = useState<HeaderTaskItem[]>([]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setNotifOpen(false);
        setQuickCreateOpen(false);
        setMobileSearchOpen(false);
        setSearchQuery('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (staffRole === 'UNCONFIGURED') {
      setNotifications([]);
      setServerTasks([]);
      return;
    }
    let active = true;
    Promise.all([
      fetch('/api/notifications?archived=false', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch('/api/staff/tasks?pageSize=50', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ]).then(([notifJson, taskJson]) => {
      if (!active) return;
      if (notifJson?.success && Array.isArray(notifJson.data?.items)) {
        setNotifications(notifJson.data.items);
      }
      if (taskJson?.success && Array.isArray(taskJson.data?.items)) {
        setServerTasks(taskJson.data.items);
      }
    });
    return () => {
      active = false;
    };
  }, [staffRole, notifRefreshTick]);

  const unreadNotifs = notifications.filter((n) => !n.readAt);

  const navCatalog = useMemo(() => {
    if (permittedItems && permittedItems.length > 0) return permittedItems;
    return buildPermittedNavigationTree({ role: staffRole, actualRole, permissions }).items;
  }, [permittedItems, staffRole, actualRole, permissions]);

  const currentNode = useMemo(
    () => navCatalog.find((n) => n.path === activePath),
    [navCatalog, activePath]
  );

  const quickCreateActions = useMemo(() => {
    const actions: Array<{ id: string; label: string; path: string }> = [
      { id: 'qc-task', label: 'New Staff Task', path: '/staff/tasks' },
    ];
    if (hasStaffPermission(permissions, 'staff.documents.read') && actualRole !== 'SUPER_ADMIN') {
      actions.push({ id: 'qc-doc', label: 'Draft Official Document', path: '/staff/documents' });
    }
    if (hasStaffPermission(permissions, 'event.view')) {
      actions.push({ id: 'qc-event', label: 'Schedule College Event', path: '/staff/events/create' });
    }
    if (hasStaffPermission(permissions, 'comms.broadcast.manage') && actualRole !== 'SUPER_ADMIN') {
      actions.push({ id: 'qc-broadcast', label: 'Send Institutional Notice', path: '/staff/communications' });
    }
    if (hasStaffPermission(permissions, 'staff.registration.view') && actualRole !== 'SUPER_ADMIN') {
      actions.push({ id: 'qc-reg', label: 'Manual User Registration', path: '/staff/admin/users/manual-registration' });
    }
    if (hasStaffPermission(permissions, 'staff.support.access')) {
      actions.push({ id: 'qc-ticket', label: 'Log Support Ticket', path: '/staff/support' });
    }
    return actions;
  }, [permissions, actualRole]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || staffRole === 'UNCONFIGURED') return [];

    const navMatches = navCatalog
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
      )
      .map((item) => ({
        id: item.path,
        label: item.label,
        meta: 'Workspace Module',
        path: item.path,
      }));

    const taskMatches = serverTasks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
      )
      .map((t) => ({
        id: t.id,
        label: t.title,
        meta: `Task · ${t.status.replaceAll('_', ' ')}`,
        path: '/staff/tasks',
      }));

    return [...navMatches, ...taskMatches].slice(0, 7);
  }, [searchQuery, staffRole, navCatalog, serverTasks]);

  const remainingSessionMinutes = useMemo(() => {
    if (!sessionExpiresAt) return null;
    const msLeft = new Date(sessionExpiresAt).getTime() - nowMs;
    if (!Number.isFinite(msLeft)) return null;
    return Math.max(0, Math.ceil(msLeft / 60_000));
  }, [sessionExpiresAt, nowMs]);

  const showExpiryWarning =
    remainingSessionMinutes !== null && remainingSessionMinutes <= sessionWarningMinutes;

  const pendingApprovalsCount = badgesByPath['/staff/approvals'] ?? 0;
  const serverNotifCount = badgesByPath['/staff/notifications'] ?? 0;
  const totalNotifCount = Math.max(unreadNotifs.length, serverNotifCount);
  const displayRole = (actualRole && actualRole !== 'UNCONFIGURED' ? actualRole : staffRole).replaceAll('_', ' ');

  const topNavLinks = useMemo(() => {
    if (staffRole === 'UNCONFIGURED' || navCatalog.length === 0) return [];
    const byPath = new Map(navCatalog.map((item) => [item.path, item]));
    const candidates: Array<{ id: string; label: string; paths: string[] }> = [
      { id: 'home', label: language === 'sw' ? 'Nyumbani' : 'Home', paths: ['/staff/dashboard', '/staff/admin/platform'] },
      { id: 'academics', label: language === 'sw' ? 'Masomo' : 'Academics', paths: ['/staff/sis', '/staff/module/registrar', '/staff/module/lecturer', '/staff/admissions'] },
      { id: 'exams', label: language === 'sw' ? 'Mitihani' : 'Exams', paths: ['/staff/module/examination', '/staff/admin/question-bank', '/staff/invigilator'] },
      { id: 'finance', label: language === 'sw' ? 'Fedha' : 'Finance', paths: ['/staff/module/finance', '/staff/finance/cashier', '/staff/finance/accounting'] },
      { id: 'services', label: language === 'sw' ? 'Huduma' : 'Services', paths: ['/staff/tasks', '/staff/reception/visitors', '/staff/module/library', '/staff/module/hr', '/staff/calendar'] },
      { id: 'admin', label: language === 'sw' ? 'Utawala' : 'Administration', paths: ['/staff/admin/users', '/staff/admin/navigation', '/staff/admin/audit'] },
    ];
    const seenPaths = new Set<string>();
    const links: Array<{ id: string; label: string; path: string }> = [];
    for (const group of candidates) {
      const matchedPath = group.paths.find((p) => byPath.has(p) && !seenPaths.has(p));
      if (matchedPath) {
        seenPaths.add(matchedPath);
        links.push({ id: group.id, label: group.label, path: matchedPath });
      }
    }
    if (links.length === 0 && navCatalog[0]) {
      links.push({ id: 'first', label: navCatalog[0].label, path: navCatalog[0].path });
    }
    return links.slice(0, 6);
  }, [navCatalog, staffRole, language]);

  return (
    <div className="sticky top-0 z-30">
      {maintenanceMode && (
        <div className="flex items-center justify-center gap-2 bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white">
          <AlertTriangle size={14} className="shrink-0" />
          <span className="truncate">
            {maintenanceMessage || 'Platform Maintenance Mode is enabled.'}
          </span>
        </div>
      )}

      {showExpiryWarning && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/80 px-4 py-1.5 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <Clock size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Your institutional session expires in{' '}
              <strong className="font-mono tabular-nums">{remainingSessionMinutes} min</strong>.
            </span>
          </div>
          {onExtendSession && (
            <button
              type="button"
              disabled={extendingSession}
              onClick={async () => {
                setExtendingSession(true);
                try {
                  await onExtendSession();
                } finally {
                  setExtendingSession(false);
                }
              }}
              className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700 disabled:opacity-60 whitespace-nowrap"
            >
              {extendingSession ? 'Extending...' : 'Extend Session'}
            </button>
          )}
        </div>
      )}

      <header className="flex h-16 items-center justify-between gap-3 border-b border-[var(--ht-border)] bg-[var(--ht-surface)]/95 px-4 backdrop-blur md:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation"
            className="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <Menu size={20} />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex rounded-lg p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>

          <div className="hidden min-w-0 sm:block">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#102D50] dark:text-white truncate">
              <button
                type="button"
                onClick={() => onNavigate('/staff/dashboard')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                Staff Portal
              </button>
              {currentNode && (
                <>
                  <ChevronRight size={13} className="text-slate-400 shrink-0" />
                  <span className="truncate text-[#1769AA] dark:text-blue-300 font-semibold">
                    {currentNode.label}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <MapPin size={11} className="shrink-0" />
              {allowedCampuses.length > 1 ? (
                <select
                  aria-label="Active campus scope"
                  value={activeCampus}
                  onChange={(e) => onCampusChange(e.target.value)}
                  className="bg-transparent text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer rounded"
                >
                  {allowedCampuses.map((campus) => (
                    <option key={campus} value={campus} className="bg-white dark:bg-slate-900">
                      {campus}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="truncate">{activeCampus}</span>
              )}
            </div>
          </div>
        </div>

        <div className="relative hidden w-full max-w-sm md:flex items-center gap-2">
          <label className="relative block flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-300"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchResults.length > 0) {
                  onNavigate(searchResults[0].path);
                  setSearchQuery('');
                }
              }}
              placeholder={language === 'sw' ? 'Tafuta chochote...' : 'Search anything...'}
              aria-label="Search staff portal"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-1.5 pl-9 pr-14 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-[#1769AA] focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-[#1769AA]/20"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white"
              >
                <X size={14} />
              </button>
            ) : (
              onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  aria-label="Open command palette"
                  title="Open quick command palette (Ctrl+K / Cmd+K)"
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-200 hover:text-[#1769AA]"
                >
                  <Command size={10} />K
                </button>
              )
            )}
          </label>

          {searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-2 shadow-[var(--ht-shadow-md)]">
              {searchResults.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-600 dark:text-slate-300">
                  No permitted modules or tasks match &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                searchResults.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      onNavigate(hit.path);
                      setSearchQuery('');
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {hit.label}
                    </span>
                    <span className="text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                      {hit.meta}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((o) => !o)}
            aria-label="Toggle staff search"
            aria-expanded={mobileSearchOpen}
            className="md:hidden rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mobileSearchOpen ? <X size={18} /> : <Search size={18} />}
          </button>

          {/* + QUICK CREATE MENU */}
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => {
                setQuickCreateOpen((o) => !o);
                setNotifOpen(false);
                setProfileOpen(false);
              }}
              aria-label="Quick create menu"
              aria-expanded={quickCreateOpen}
              className="inline-flex items-center gap-1 rounded-xl bg-[#1769AA] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#12568E] whitespace-nowrap"
            >
              <Plus size={14} />
              <span className="hidden xl:inline">Quick Create</span>
            </button>

            {quickCreateOpen && (
              <div className="absolute right-0 top-11 z-40 w-56 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-1.5 shadow-[var(--ht-shadow-md)]">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Authorized Actions
                </div>
                {quickCreateActions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      onNavigate(act.path);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <span>{act.label}</span>
                    <ArrowRight size={12} className="text-slate-400" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/staff/approvals')}
            aria-label="Pending approvals queue"
            title="Pending Approvals Queue"
            className="relative hidden xl:inline-flex rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <CheckCircle size={18} />
            {pendingApprovalsCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-md bg-amber-600 px-1 text-[10px] font-bold text-white tabular-nums">
                {pendingApprovalsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/staff/calendar')}
            aria-label="Institutional calendar"
            title="Institutional Calendar"
            className="hidden lg:inline-flex rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <CalendarDays size={18} />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/staff/messages')}
            aria-label="Internal messages"
            title="Internal Messages"
            className="hidden xl:inline-flex rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <MessageSquare size={18} />
          </button>

          {onLanguageChange && (
            <button
              type="button"
              onClick={() => onLanguageChange(language === 'en' ? 'sw' : 'en')}
              aria-label="Switch interface language"
              title="Toggle English / Kiswahili labels"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Languages size={13} />
              <span>{language.toUpperCase()}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/staff/help')}
            aria-label="Help centre and guides"
            title="Help Centre"
            className="hidden sm:inline-flex rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <HelpCircle size={18} />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((o) => !o);
                setProfileOpen(false);
                setQuickCreateOpen(false);
              }}
              aria-label="Notifications"
              aria-expanded={notifOpen}
              aria-haspopup="menu"
              className="relative rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell size={18} />
              {totalNotifCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-md bg-red-600 px-1 text-[10px] font-bold text-white tabular-nums">
                  {totalNotifCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 z-40 w-80 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-3 shadow-[var(--ht-shadow-md)]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#102D50] dark:text-white">
                    Institutional Notices
                  </span>
                  {unreadNotifs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void fetch('/api/notifications/read-all', {
                          method: 'POST',
                          credentials: 'include',
                        }).then(() => {
                          const nowIso = new Date().toISOString();
                          setNotifications((prev) =>
                            prev.map((item) => ({ ...item, readAt: item.readAt ?? nowIso }))
                          );
                          setNotifRefreshTick((t) => t + 1);
                        });
                      }}
                      className="text-[11px] font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-60 space-y-2 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      No institutional notices at this time.
                    </p>
                  ) : (
                    notifications.slice(0, 4).map((n) => {
                      const isRead = Boolean(n.readAt);
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!isRead) {
                              void fetch(`/api/notifications/${encodeURIComponent(n.id)}/read`, {
                                method: 'POST',
                                credentials: 'include',
                              }).then(() => {
                                setNotifications((prev) =>
                                  prev.map((item) =>
                                    item.id === n.id
                                      ? { ...item, readAt: new Date().toISOString() }
                                      : item
                                  )
                                );
                                setNotifRefreshTick((t) => t + 1);
                              });
                            }
                            setNotifOpen(false);
                            onNavigate('/staff/notifications');
                          }}
                          className={`block w-full rounded-lg border p-2.5 text-left transition-colors ${
                            isRead
                              ? 'border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                              : 'border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30'
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {n.message}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigate('/staff/notifications');
                  }}
                  className="mt-2.5 w-full rounded-lg bg-slate-100 dark:bg-slate-800 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Open Notifications Centre
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((open) => !open);
                setNotifOpen(false);
                setQuickCreateOpen(false);
              }}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#102D50] text-xs font-bold text-[#E8B44A]">
                {staffName.trim().charAt(0).toUpperCase() || 'S'}
              </div>
              <div className="hidden text-left sm:block">
                <div className="max-w-36 truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {staffName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-36">
                  {displayRole}
                </div>
              </div>
              <ChevronDown size={14} className="hidden text-slate-500 sm:block" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-12 z-40 w-60 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-2 shadow-[var(--ht-shadow-md)]">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('/staff/profile');
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs sm:text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <User size={15} /> My Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('/staff/settings');
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs sm:text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Settings size={15} /> Workspace &amp; Layout Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('/staff/security');
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs sm:text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Lock size={15} /> Security &amp; Password / MFA
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('/staff/activity');
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs sm:text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Clock size={15} /> Activity History
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('/staff/help');
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs sm:text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <HelpCircle size={15} /> Help Centre &amp; Support
                </button>
                <hr className="my-1.5 border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onRequestLogout();
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs sm:text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                >
                  <LogOut size={15} /> Sign out
                </button>
              </div>
            )}
          </div>
        </div>

        {mobileSearchOpen && (
          <div className="fixed inset-x-0 top-16 z-30 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-2 md:hidden shadow-lg">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-300"
              />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults.length > 0) {
                    onNavigate(searchResults[0].path);
                    setSearchQuery('');
                    setMobileSearchOpen(false);
                  }
                }}
                placeholder={language === 'sw' ? 'Tafuta chochote...' : 'Search anything...'}
                aria-label="Search staff portal"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-8 text-xs text-slate-900 dark:text-slate-100"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-300"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            {searchQuery.trim().length > 0 && (
              <div className="space-y-1">
                {searchResults.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300 px-1">
                    No permitted modules or tasks match &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  searchResults.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => {
                        onNavigate(hit.path);
                        setSearchQuery('');
                        setMobileSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2 text-left text-xs text-slate-800 dark:text-slate-100"
                    >
                      <span className="truncate font-semibold">{hit.label}</span>
                      <ArrowRight size={13} className="text-slate-500 dark:text-slate-300 shrink-0" />
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </header>

      {topNavLinks.length > 0 && (
        <nav
          aria-label="Staff primary top navigation"
          className="hidden md:flex items-center gap-1 border-b border-[var(--ht-border)] bg-[var(--ht-surface)]/95 px-4 md:px-6 overflow-x-auto backdrop-blur"
        >
          {topNavLinks.map((link) => {
            const isActive = activePath === link.path;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigate(link.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-2 text-xs whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#1769AA] text-[#102D50] dark:text-blue-300 font-bold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-[#102D50] dark:hover:text-white font-medium'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
