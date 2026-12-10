import type { ElementType } from 'react';
import { useMemo, useRef, useState } from 'react';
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
}

const LABELS = {
  en: {
    searchPlaceholder: 'Filter navigation...',
    favorites: 'Pinned Favorites',
    recent: 'Recently Visited',
    signedRole: 'Signed-in staff role',
    noMatches: 'No permitted menu items match',
  },
  sw: {
    searchPlaceholder: 'Tafuta menyu...',
    favorites: 'Zilizopendelewa',
    recent: 'Zilizotembelewa Hivi Karibuni',
    signedRole: 'Wadhifa wa Mtumishi',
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
}: Props) {
  const [localExpanded, setLocalExpanded] = useState<NavGroupId[]>([
    'dashboard',
    'workspace',
    'academic',
    'administration',
  ]);
  const [navSearch, setNavSearch] = useState('');
  const navContainerRef = useRef<HTMLElement | null>(null);

  const computedTree = useMemo(
    () =>
      providedGroups
        ? { groups: providedGroups, items: providedGroups.flatMap((g) => g.items) }
        : buildPermittedNavigationTree({ role, actualRole, permissions }),
    [providedGroups, role, actualRole, permissions]
  );

  const activeGroupId = useMemo(() => {
    const match = computedTree.groups.find((g) => g.items.some((i) => i.path === activePath));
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
      .slice(0, 4);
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
    const isActive = activePath === item.path;
    const badgeCount = badgesByPath[item.path] ?? 0;
    const isFav = favorites.includes(item.path);

    return (
      <div key={`${keyPrefix}-${item.path}`} className="group/nav relative flex items-center gap-1">
        <button
          type="button"
          data-nav-item="true"
          onClick={() => handleSelectPath(item.path)}
          title={collapsed ? `${item.label} — ${item.description}` : item.description}
          aria-current={isActive ? 'page' : undefined}
          className={`flex flex-1 min-w-0 items-center gap-2.5 rounded-xl text-left transition-all duration-150 motion-reduce:transition-none ${
            collapsed
              ? 'justify-center px-0 py-2.5 min-h-[42px]'
              : density === 'compact'
              ? 'px-2.5 py-1.5 text-xs'
              : 'px-3 py-2 text-xs sm:text-[13px]'
          } ${
            isActive
              ? 'bg-[#1769AA] ring-1 ring-white/25 font-semibold text-white shadow-xs'
              : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Icon size={17} className="shrink-0" aria-hidden="true" />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{item.label}</span>
                {badgeCount > 0 && (
                  <span className="rounded-md bg-[#B83232] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums shrink-0">
                    {badgeCount}
                  </span>
                )}
              </div>
              {density !== 'compact' && (
                <p
                  className={`truncate text-[10px] leading-tight mt-0.5 ${
                    isActive ? 'text-blue-100' : 'text-blue-200/65'
                  }`}
                >
                  {item.description}
                </p>
              )}
            </div>
          )}
          {collapsed && badgeCount > 0 && (
            <span className="absolute right-1.5 top-1 h-2 w-2 rounded-sm bg-[#E8B44A]" />
          )}
        </button>

        {collapsed && (
          <div
            role="tooltip"
            className="hidden lg:block pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 scale-95 transition-all duration-150 motion-reduce:transition-none group-hover/nav:opacity-100 group-hover/nav:scale-100 group-focus-within/nav:opacity-100 group-focus-within/nav:scale-100"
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
            className={`rounded-lg p-1.5 transition-opacity shrink-0 ${
              isFav
                ? 'text-[#E8B44A] opacity-100 hover:bg-white/10'
                : 'text-blue-200/60 opacity-0 group-hover/nav:opacity-100 focus:opacity-100 hover:bg-white/10 hover:text-[#E8B44A]'
            }`}
          >
            <Star size={13} fill={isFav ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
    );
  }

  const widthClass = collapsed
    ? 'w-20'
    : sidebarWidth === 'wide'
    ? 'w-80'
    : 'w-72';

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
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200/15 bg-[#102D50] text-white transition-[width,transform] duration-200 ease-out motion-reduce:transition-none lg:static lg:translate-x-0 ${widthClass} ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b-2 border-[#B83232] px-4 shrink-0">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5EBDD] text-sm font-black text-[#102D50]">
                H
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold tracking-tight text-white truncate">
                  HI-TECH COLLEGE
                </div>
                <div className="text-[11px] font-semibold text-[#F5EBDD] truncate">
                  Staff Portal
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5EBDD] text-xs font-black text-[#102D50]">
              H
            </div>
          )}
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        {!collapsed && (
          <div className="border-b border-white/10 px-3.5 py-3 space-y-2.5 shrink-0">
            <div className="rounded-xl bg-white/10 px-3 py-2.5">
              <div className="text-[10px] font-medium text-blue-200">{copy.signedRole}</div>
              <div className="mt-0.5 text-xs font-bold text-white truncate">
                {displayRole}
              </div>
            </div>

            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-200/75"
              />
              <input
                type="search"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label="Filter navigation menu"
                className="w-full rounded-xl border border-white/15 bg-white/10 py-1.5 pl-8 pr-7 text-xs text-white placeholder:text-blue-200/70 outline-none focus:border-[#E8B44A] focus:bg-white/15"
              />
              {navSearch && (
                <button
                  type="button"
                  onClick={() => setNavSearch('')}
                  aria-label="Clear menu filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-200 hover:text-white"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        )}

        <nav
          ref={navContainerRef}
          onKeyDown={handleKeyNavigation}
          aria-label="Staff navigation"
          className={`scrollview-dark flex-1 space-y-3 overflow-y-auto p-3 ${
            collapsed ? 'lg:overflow-visible' : ''
          }`}
        >
          {/* PINNED FAVORITES */}
          {!collapsed && favoriteNodes.length > 0 && (
            <div className="space-y-1 pb-2 border-b border-white/10">
              <div className="px-2.5 pb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#E8B44A]">
                <Star size={12} fill="currentColor" />
                <span>{copy.favorites}</span>
              </div>
              {favoriteNodes.map((node) => renderNavNode(node, 'fav'))}
            </div>
          )}

          {/* GROUPED NESTED TREE */}
          {filteredGroups.length === 0 ? (
            !collapsed && (
              <div className="rounded-xl bg-white/5 px-3 py-4 text-center text-xs text-blue-200">
                {copy.noMatches} &ldquo;{navSearch}&rdquo;.
              </div>
            )
          ) : (
            filteredGroups.map((group) => {
              const GroupIcon = iconMap[group.icon] ?? Folder;
              const isOpen = query.length > 0 || effectiveExpanded.includes(group.id);
              const groupBadgeTotal = group.items.reduce(
                (sum, item) => sum + (badgesByPath[item.path] ?? 0),
                0
              );

              if (collapsed) {
                return (
                  <div key={group.id} className="space-y-1 border-b border-white/10 pb-2 last:border-b-0">
                    {group.items.map((item) => renderNavNode(item, group.id))}
                  </div>
                );
              }

              return (
                <div key={group.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-bold tracking-wide text-blue-200/90 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <GroupIcon size={14} className="shrink-0 text-[#E8B44A]" />
                      <span className="truncate">{group.label}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {!isOpen && groupBadgeTotal > 0 && (
                        <span className="rounded-md bg-[#B83232] px-1.5 py-0.2 font-mono text-[10px] font-bold text-white tabular-nums">
                          {groupBadgeTotal}
                        </span>
                      )}
                      {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="space-y-1 pl-1">
                      {group.items.map((item) => renderNavNode(item, group.id))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* RECENTLY VISITED */}
          {!collapsed && recentNodes.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-white/10">
              <div className="px-2.5 pb-1 flex items-center gap-1.5 text-[11px] font-semibold text-blue-300/80">
                <Clock size={12} />
                <span>{copy.recent}</span>
              </div>
              {recentNodes.map((node) => renderNavNode(node, 'recent'))}
            </div>
          )}
        </nav>

        {!collapsed && (
          <div className="border-t border-white/10 px-4 py-2.5 text-[11px] text-blue-200/80 flex items-center justify-between shrink-0">
            <span>HI-TECH College ERP</span>
            <span className="font-mono text-[10px] text-[#E8B44A]">{computedTree.items.length} links</span>
          </div>
        )}
      </aside>
    </>
  );
}
