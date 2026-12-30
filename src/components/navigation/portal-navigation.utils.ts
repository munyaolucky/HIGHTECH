export interface BasicNavItem {
  path: string;
  label: string;
  description?: string;
  keywords?: string[] | string;
  permissions?: string[];
  matchPaths?: string[];
}

export interface CompactRecentPage {
  path: string;
  label: string;
  visitedAt: string;
}

export const MAX_RECENT_PAGES = 4;

/**
 * Filter navigation items against the signed-in user's permission list.
 * Items without explicit `permissions` remain visible to authenticated users
 * within the portal; wildcard `*` grants all permissions.
 */
export function filterItemsByPermissions<T extends BasicNavItem>(
  items: T[],
  userPermissions: string[]
): T[] {
  const permSet = new Set(userPermissions.map((p) => p.trim()).filter(Boolean));
  const hasWildcard = permSet.has('*');
  return items.filter((item) => {
    if (!item.permissions || item.permissions.length === 0) return true;
    if (hasWildcard) return true;
    return item.permissions.some((required) => permSet.has(required));
  });
}

/**
 * Case-insensitive search across label, description, and keywords.
 */
export function searchNavItems<T extends BasicNavItem>(items: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => {
    const keywordText = Array.isArray(item.keywords)
      ? item.keywords.join(' ')
      : item.keywords ?? '';
    return (
      item.label.toLowerCase().includes(q) ||
      (item.description ?? '').toLowerCase().includes(q) ||
      keywordText.toLowerCase().includes(q)
    );
  });
}

/**
 * Determine whether a navigation item matches the active route/path.
 * Supports exact matches, explicit match aliases, and nested sub-paths.
 */
export function isNavPathActive(
  itemPath: string,
  activePath: string,
  matchPaths?: string[]
): boolean {
  if (!activePath || !itemPath) return false;
  if (activePath === itemPath) return true;
  if (matchPaths && matchPaths.includes(activePath)) return true;
  // Avoid matching root dashboard prefix against sibling paths
  if (itemPath === '/' || itemPath === '/staff/dashboard' || itemPath === '/portal/student') {
    return false;
  }
  const normalizedItem = itemPath.endsWith('/') ? itemPath.slice(0, -1) : itemPath;
  return activePath.startsWith(`${normalizedItem}/`);
}

/**
 * Deduplicate and prepend a recently visited page, strictly capped at `max` (default 4).
 */
export function addRecentPage(
  current: CompactRecentPage[],
  entry: { path: string; label: string; visitedAt?: string },
  max: number = MAX_RECENT_PAGES
): CompactRecentPage[] {
  const cleanPath = entry.path.trim();
  const cleanLabel = entry.label.trim();
  if (!cleanPath || !cleanLabel) return current.slice(0, max);

  const normalized: CompactRecentPage = {
    path: cleanPath,
    label: cleanLabel,
    visitedAt: entry.visitedAt || new Date().toISOString(),
  };

  return [normalized, ...current.filter((item) => item.path !== cleanPath)].slice(
    0,
    Math.max(1, max)
  );
}

/**
 * Safely read non-sensitive recently visited navigation items from localStorage.
 */
export function loadRecentPages(
  storageKey: string,
  max: number = MAX_RECENT_PAGES
): CompactRecentPage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is CompactRecentPage =>
          Boolean(entry) &&
          typeof entry.path === 'string' &&
          typeof entry.label === 'string' &&
          typeof entry.visitedAt === 'string'
      )
      .slice(0, max);
  } catch {
    return [];
  }
}

/**
 * Safely persist non-sensitive recently visited navigation items to localStorage.
 */
export function saveRecentPages(
  storageKey: string,
  entries: CompactRecentPage[],
  max: number = MAX_RECENT_PAGES
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(entries.slice(0, max)));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
