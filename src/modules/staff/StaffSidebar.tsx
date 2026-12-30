import type { ElementType } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import CollegeLogo from '../../components/CollegeLogo';
import { isNavPathActive, MAX_RECENT_PAGES } from '../../components/navigation/portal-navigation.utils';
import {
  AlertTriangle,
  Award,
  Bed,
  Bell,
  BookMarked,
  BookOpen,
  Bookmark,
  BriefcaseBusiness,
  Building,
  Building2,
  Bus,
  Calendar,
  CalendarDays,
  ChartNoAxesCombined,
  ChartPie,
  CheckCheck,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  FilePenLine,
  FilePlus,
  Files,
  FileText,
  Folder,
  FolderCheck,
  FolderOpen,
  Gauge,
  Globe,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  Images,
  Laptop,
  Layers,
  LayoutDashboard,
  Library,
  LifeBuoy,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Monitor,
  MonitorCheck,
  Network,
  Package,
  PackageCheck,
  PackageMinus,
  Presentation,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Ticket,
  TrendingUp,
  Truck,
  User,
  UserPlus,
  Users,
  Vote,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  buildPermittedNavigationTree,
  type NavGroupId,
  type NavNode,
  type RecentPageEntry,
  type ResolvedNavGroup,
} from '../../config/navigationTree';
import { type StaffRole } from '../../config/staff-navigation';

const iconMap: Record<string, ElementType> = {
  LayoutDashboard,
  User,
  ClipboardList,
  MessageSquare,
  Bell,
  LifeBuoy,
  Folder,
  Settings,
  Building2,
  Users,
  Network,
  MapPin,
  CheckCircle,
  ChartNoAxesCombined,
  GraduationCap,
  BriefcaseBusiness,
  UserPlus,
  ClipboardCheck,
  BookOpen,
  CalendarDays,
  FileText,
  Award,
  Wallet,
  CreditCard,
  Smartphone,
  Receipt,
  ChartPie,
  Clock,
  Star,
  Presentation,
  FolderOpen,
  FilePenLine,
  CheckCheck,
  BookMarked,
  RotateCcw,
  Bookmark,
  Library,
  Package,
  Ticket,
  Monitor,
  MonitorCheck,
  Wrench,
  Building,
  Calendar,
  Files,
  Mail,
  Gauge,
  FolderCheck,
  TrendingUp,
  HeartHandshake,
  HelpCircle,
  Vote,
  Bed,
  Laptop,
  Layers,
  Lock,
  FilePlus,
  Truck,
  ShoppingCart,
  PackageCheck,
  PackageMinus,
  Megaphone,
  Globe,
  Images,
  ShieldCheck,
  AlertTriangle,
  Bus,
  QrCode,
  Sparkles,
};

interface Props {
  role: StaffRole | 'UNCONFIGURED';
  actualRole?: string;
  activePath: string;
  onNavigate: (path: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  permissions: string[];
  collapsed?: boolean;
  sidebarWidth?: 'standard' | 'wide';
  density?: 'comfortable' | 'compact';
  language?: 'en' | 'sw';
  groups?: ResolvedNavGroup[];
  badgesByPath?: Record<string, number>;
  favorites?: string[];
  recentPages?: RecentPageEntry[];
  expandedGroups?: NavGroupId[];
  onToggleGroup?: (groupId: NavGroupId) => void;
  onToggleFavorite?: (path: string) => void;
  onOpenCommandPalette?: () => void;
}

const LABELS = {
  en: {
    searchPlaceholder: 'Search menu...',
    favorites: 'Pinned',
    recent: 'Recent',
    signedRole: 'Signed in',
    noMatches: 'No menu items match',
  },
  sw: {
    searchPlaceholder: 'Tafuta menyu...',
    favorites: 'Zilizopendelewa',
    recent: 'Hivi Karibuni',
    signedRole: 'Imeingia',
    noMatches: 'Hakuna menyu inayolingana',
  },
} as const;

export default function StaffSidebar({
  role,
  actualRole,
  activePath,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  permissions,
  collapsed = false,
  sidebarWidth = 'standard',
  density = 'comfortable',
  language = 'en',
  groups: providedGroups,
  badgesByPath = {},
  favorites = [],
  recentPages = [],
  expandedGroups,
  onToggleGroup,
  onToggleFavorite,
  onOpenCommandPalette,
}: Props) {
  const [localExpanded, setLocalExpanded] = useState<NavGroupId[]>([
    'dashboard',
    'workspace',
    'academic',
    'administration',
  ]);
  const [navSearch, setNavSearch] = useState('');
  const [recentOpen, setRecentOpen] = useState(true);
  const navContainerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const computedTree = useMemo(
    () =>
      providedGroups
        ? { groups: providedGroups, items: providedGroups.flatMap((g) => g.items) }
        : buildPermittedNavigationTree({ role, actualRole, permissions }),
    [providedGroups, role, actualRole, permissions]
  );

  const activeGroupId = useMemo(() => {
    const match = computedTree.groups.find((g) =>
      g.items.some((i) => isNavPathActive(i.path, activePath))
    );
    return match?.id ?? null;
  }, [computedTree.groups, activePath]);

  const effectiveExpanded = useMemo(() => {
    const base = expandedGroups ?? localExpanded;
    return activeGroupId && !base.includes(activeGroupId) ? [...base, activeGroupId] : base;
  }, [expandedGroups, localExpanded, activeGroupId]);

  const query = navSearch.trim().toLowerCase();
  const filteredGroups = useMemo(() => {
    if (!query) return computedTree.groups;
    return computedTree.groups
      .map((grp) => ({
        ...grp,
        items: grp.items.filter(
          (item) =>
            item.label.toLowerCase().includes(query) ||
            item.description.toLowerCase().includes(query) ||
            item.keywords.some((k) => k.toLowerCase().includes(query))
        ),
      }))
      .filter((grp) => grp.items.length > 0);
  }, [computedTree.groups, query]);

  const favoriteNodes = useMemo(() => {
    if (!favorites.length || query) return [];
    const byPath = new Map(computedTree.items.map((i) => [i.path, i]));
    return favorites
      .map((path) => byPath.get(path))
      .filter((item): item is NavNode => Boolean(item))
      .slice(0, 6);
  }, [favorites, computedTree.items, query]);

  const recentNodes = useMemo(() => {
    if (!recentPages.length || query) return [];
    const byPath = new Map(computedTree.items.map((i) => [i.path, i]));
    return recentPages
      .map((r) => byPath.get(r.path))
      .filter((item): item is NavNode => Boolean(item))
      .filter((item) => !favorites.includes(item.path))
      .slice(0, MAX_RECENT_PAGES);
  }, [recentPages, computedTree.items, favorites, query]);

  const copy = LABELS[language];
  const displayRole = (actualRole && actualRole !== 'UNCONFIGURED' ? actualRole : role).replaceAll('_', ' ');

  function toggleGroup(groupId: NavGroupId) {
    if (onToggleGroup) {
      onToggleGroup(groupId);
      return;
    }
    setLocalExpanded((curr) =>
      curr.includes(groupId) ? curr.filter((g) => g !== groupId) : [...curr, groupId]
    );
  }

  function handleSelectPath(path: string) {
    onNavigate(path);
    onCloseMobile();
  }

  function handleKeyNavigation(e: React.KeyboardEvent<HTMLElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const container = navContainerRef.current;
    if (!container) return;
    const focusables = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[data-nav-item="true"]')
    );
    if (!focusables.length) return;
    const activeEl = document.activeElement as HTMLButtonElement | null;
    const idx = focusables.indexOf(activeEl as HTMLButtonElement);
    if (idx === -1) return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowDown'
        ? (idx + 1) % focusables.length
        : (idx - 1 + focusables.length) % focusables.length;
    focusables[nextIdx]?.focus();
  }

  function renderNavNode(item: NavNode, keyPrefix = 'grp') {
    const Icon = iconMap[item.icon] ?? Folder;
    const isActive = isNavPathActive(item.path, activePath);
    const badgeCount = badgesByPath[item.path] ?? 0;
    const isFav = favorites.includes(item.path);

    return (
      <div key={`${keyPrefix}-${item.id}`} className="group/nav relative flex items-center gap-0.5">
        <button
          type="button"
          data-nav-item="true"
          onClick={() => handleSelectPath(item.path)}
          title={collapsed ? `${item.label} — ${item.description}` : item.description}
          aria-label={collapsed ? item.label : undefined}
          aria-current={isActive ? 'page' : undefined}
          className={`flex flex-1 min-w-0 items-center gap-2.5 rounded-lg text-left transition-colors duration-150 motion-reduce:transition-none ${
            collapsed
              ? 'justify-center px-0 h-9'
              : density === 'compact'
              ? 'px-2.5 py-1.5 text-xs'
              : 'px-2.5 py-1.5 text-[13px] min-h-[36px]'
          } ${
            isActive
              ? 'bg-[#047857] font-semibold text-white'
              : 'text-blue-100/80 hover:bg-white/[0.07] hover:text-white'
          }`}
        >
          <Icon size={16} className="shrink-0 opacity-85" aria-hidden="true" />
          {!collapsed && (
            <span className="flex flex-1 min-w-0 items-center justify-between gap-2">
              <span className="truncate">{item.label}</span>
              {badgeCount > 0 && (
                <span
                  key={badgeCount}
                  className="ht-notif-badge--subtle rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white/95 tabular-nums shrink-0 leading-none"
                >
                  {badgeCount}
                </span>
              )}
            </span>
          )}
          {collapsed && badgeCount > 0 && (
            <span
              key={badgeCount}
              className="ht-notif-dot absolute right-1.5 top-1 h-1.5 w-1.5 rounded-full bg-[#E8B44A]"
            />
          )}
        </button>

        {collapsed && (
          <div
            role="tooltip"
            className="hidden lg:block pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 scale-95 transition-all duration-150 motion-reduce:transition-none group-hover/nav:opacity-100 group-hover/nav:scale-100 group-focus-within/nav:opacity-100 group-focus-within/nav:scale-100"
          >
            <span>{item.label}</span>
            {badgeCount > 0 && (
              <span className="ml-1.5 font-mono text-[10px] text-[#E8B44A]">({badgeCount})</span>
            )}
          </div>
        )}

        {!collapsed && onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item.path);
            }}
            aria-label={isFav ? `Unpin ${item.label} from favorites` : `Pin ${item.label} to favorites`}
            title={isFav ? 'Unpin favorite' : 'Pin to favorites'}
            className={`rounded-md p-1 transition-opacity shrink-0 ${
              isFav
                ? 'text-[#E8B44A] opacity-100 hover:bg-white/10'
                : 'text-blue-200/60 opacity-0 group-hover/nav:opacity-100 focus:opacity-100 hover:bg-white/10 hover:text-[#E8B44A]'
            }`}
          >
            <Star size={12} fill={isFav ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
    );
  }

  const widthClass = collapsed
    ? 'w-[68px]'
    : sidebarWidth === 'wide'
    ? 'w-[250px]'
    : 'w-[240px]';

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200/15 bg-[#102D50] text-white transition-[width,transform] duration-200 ease-out motion-reduce:transition-none lg:static lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          collapsed ? 'lg:overflow-visible' : 'lg:overflow-hidden'
        } ${widthClass} ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b-2 border-[#B83232] px-3 shrink-0">
          {!collapsed ? (
            <div className="flex items-center gap-2 min-w-0">
              <CollegeLogo size="xs" />
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-extrabold tracking-tight text-white truncate">
                  HIGHTECH
                </div>
                <div className="text-[10px] font-medium text-[#F5EBDD] truncate">
                  Staff Portal
                </div>
              </div>
            </div>
          ) : (
            <CollegeLogo size="xs" className="mx-auto" />
          )}
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {!collapsed && (
          <div className="border-b border-white/10 px-2.5 py-2.5 space-y-2 shrink-0">
            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-blue-200/75"
                aria-hidden="true"
              />
              <input
                type="search"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label="Filter navigation menu"
                className="w-full rounded-lg border border-white/15 bg-white/10 py-1.5 pl-7 pr-12 text-xs text-white placeholder:text-blue-200/70 outline-none focus:border-[#047857] focus:bg-white/15"
              />
              {navSearch ? (
                <button
                  type="button"
                  onClick={() => setNavSearch('')}
                  aria-label="Clear menu filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-200 hover:text-white"
                >
                  <X size={12} />
                </button>
              ) : (
                onOpenCommandPalette && (
                  <button
                    type="button"
                    onClick={onOpenCommandPalette}
                    aria-label="Open command palette"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-blue-100 hover:bg-white/20"
                  >
                    ⌘K
                  </button>
                )
              )}
            </div>

            <div className="flex items-center justify-between gap-2 px-1 text-[10.5px]">
              <span className="truncate font-semibold text-white">{displayRole}</span>
              <span className="text-emerald-300 shrink-0 font-medium">{copy.signedRole}</span>
            </div>
          </div>
        )}

        <nav
          ref={navContainerRef}
          onKeyDown={handleKeyNavigation}
          aria-label="Staff navigation"
          className={`scrollview-dark flex-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain px-2.5 py-3 ${
            collapsed ? 'lg:overflow-visible' : ''
          }`}
        >
          {/* PINNED FAVORITES */}
          {!collapsed && favoriteNodes.length > 0 && (
            <div className="space-y-0.5">
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-blue-200/55">
                {copy.favorites}
              </div>
              {favoriteNodes.map((node) => renderNavNode(node, 'fav'))}
            </div>
          )}

          {/* GROUPED NAVIGATION */}
          {filteredGroups.length === 0 ? (
            !collapsed && (
              <div className="px-3 py-6 text-center text-xs text-blue-200/70">
                {copy.noMatches} &ldquo;{navSearch}&rdquo;.
              </div>
            )
          ) : (
            filteredGroups.map((group) => {
              const isOpen = query.length > 0 || effectiveExpanded.includes(group.id);
              const groupBadgeTotal = group.items.reduce(
                (sum, item) => sum + (badgesByPath[item.path] ?? 0),
                0
              );

              if (collapsed) {
                return (
                  <div key={group.id} className="space-y-1">
                    {group.items.map((item) => renderNavNode(item, group.id))}
                  </div>
                );
              }

              return (
                <div key={group.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1 text-left text-[10px] font-semibold uppercase tracking-wider text-blue-200/55 hover:text-blue-100/90 transition-colors"
                  >
                    <span className="truncate">{group.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {!isOpen && groupBadgeTotal > 0 && (
                        <span
                          key={groupBadgeTotal}
                          className="ht-notif-badge--subtle rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white/95 tabular-nums leading-none"
                        >
                          {groupBadgeTotal}
                        </span>
                      )}
                      {isOpen ? (
                        <ChevronDown size={12} className="opacity-70" />
                      ) : (
                        <ChevronRight size={12} className="opacity-70" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="space-y-0.5">
                      {group.items.map((item) => renderNavNode(item, group.id))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* RECENTLY VISITED (COLLAPSIBLE, MAX 4) */}
          {!collapsed && recentNodes.length > 0 && (
            <div className="space-y-0.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setRecentOpen((open) => !open)}
                aria-expanded={recentOpen}
                className="w-full px-2.5 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-blue-200/55 hover:text-blue-100/90 transition-colors"
              >
                <span className="truncate">{copy.recent}</span>
                {recentOpen ? (
                  <ChevronDown size={12} className="opacity-70" />
                ) : (
                  <ChevronRight size={12} className="opacity-70" />
                )}
              </button>
              {recentOpen && recentNodes.map((node) => renderNavNode(node, 'recent'))}
            </div>
          )}
        </nav>

        {!collapsed && (
          <div className="border-t border-white/10 px-3 py-2 text-[10px] text-blue-200/75 flex items-center justify-between shrink-0">
            <span className="truncate">HIGHTECH College</span>
            <span className="font-mono text-[#E8B44A]">{computedTree.items.length} links</span>
          </div>
        )}
      </aside>
    </>
  );
}
