import { useCallback, useMemo } from 'react';

import { getPortalNavigation } from '../config/portal-navigation';
import { filterNavigation } from '../config/portal-permissions';
import type { PortalNavigationItemConfig, PortalUser } from '../types/portal';

export interface UsePortalNavigationResult {
  navigation: PortalNavigationItemConfig[];
  bottomNavigation: PortalNavigationItemConfig[];
  findByPath: (path: string) => PortalNavigationItemConfig | undefined;
}

export function usePortalNavigation(user: PortalUser): UsePortalNavigationResult {
  const navigation = useMemo(() => {
    const roleItems = getPortalNavigation(user.role);
    return filterNavigation(roleItems, user);
  }, [user]);

  const bottomNavigation = useMemo(() => {
    const seenPaths = new Set<string>();
    const selected: PortalNavigationItemConfig[] = [];
    for (const item of navigation) {
      if (!item.bottomNavigation || seenPaths.has(item.path)) continue;
      seenPaths.add(item.path);
      selected.push(item);
      if (selected.length >= 5) break;
    }
    return selected;
  }, [navigation]);

  const findByPath = useCallback(
    (path: string): PortalNavigationItemConfig | undefined => {
      const normalized = path.replace(/\/+$/, '') || '/';
      function search(
        items: readonly PortalNavigationItemConfig[]
      ): PortalNavigationItemConfig | undefined {
        for (const item of items) {
          if ((item.path.replace(/\/+$/, '') || '/') === normalized) return item;
          if (item.children) {
            const match = search(item.children);
            if (match) return match;
          }
        }
        return undefined;
      }
      return search(navigation);
    },
    [navigation]
  );

  return {
    navigation,
    bottomNavigation,
    findByPath,
  };
}
