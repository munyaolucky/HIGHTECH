import { useCallback, useEffect, useState } from 'react';
import { useResponsiveLayout, type ResponsiveViewport } from './useResponsiveLayout';

const SIDEBAR_STORAGE_KEY = 'hightech_portal_layout_sidebar_collapsed_v1';

export interface UsePortalLayoutResult {
  viewport: ResponsiveViewport;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  collapsed: boolean;
  mobileMenuOpen: boolean;
  searchOpen: boolean;
  setCollapsed: (value: boolean) => void;
  toggleSidebar: () => void;
  openMobileMenu: () => void;
  closeMobileMenu: () => void;
  openSearch: () => void;
  closeSearch: () => void;
}

export function usePortalLayout(currentPath?: string): UsePortalLayoutResult {
  const { viewport, isMobile, isTablet, isDesktop } = useResponsiveLayout();
  // Deterministic SSR initial state; persisted preference hydrates after mount.
  const [collapsed, setCollapsedState] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (stored === '1') setCollapsedState(true);
    } catch {
      // Ignore storage access errors in restricted browsers.
    }
  }, []);

  const setCollapsed = useCallback((value: boolean) => {
    setCollapsedState(value);
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, value ? '1' : '0');
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setCollapsedState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage access errors.
      }
      return next;
    });
  }, []);

  const openMobileMenu = useCallback(() => setMobileMenuOpen(true), []);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, [currentPath]);

  useEffect(() => {
    if (isDesktop) {
      setMobileMenuOpen(false);
    }
  }, [isDesktop]);

  return {
    viewport,
    isMobile,
    isTablet,
    isDesktop,
    collapsed,
    mobileMenuOpen,
    searchOpen,
    setCollapsed,
    toggleSidebar,
    openMobileMenu,
    closeMobileMenu,
    openSearch,
    closeSearch,
  };
}
