import { useEffect, useState } from 'react';

export type ResponsiveViewport = 'mobile' | 'tablet' | 'desktop';

function resolveViewport(width: number): ResponsiveViewport {
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function useResponsiveLayout(): {
  viewport: ResponsiveViewport;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  width: number;
} {
  // Deterministic SSR/initial hydration default; syncs immediately after mount.
  const [width, setWidth] = useState<number>(1280);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setWidth(window.innerWidth);
    update();
    window.addEventListener('resize', update, { passive: true });
    return () => window.removeEventListener('resize', update);
  }, []);

  const viewport = resolveViewport(width);
  return {
    viewport,
    isMobile: viewport === 'mobile',
    isTablet: viewport === 'tablet',
    isDesktop: viewport === 'desktop',
    width,
  };
}
