import type { ReactNode } from 'react';

export interface PortalContentProps {
  children: ReactNode;
  id?: string;
  className?: string;
}

export function PortalContent({
  children,
  id = 'ht-portal-main',
  className = '',
}: PortalContentProps) {
  return (
    <main
      id={id}
      tabIndex={-1}
      className={`min-w-0 flex-1 w-full max-w-[1600px] mx-auto px-4 py-5 sm:px-6 lg:px-8 ht-bottom-nav-offset md:pb-8 outline-none ${className}`.trim()}
    >
      {children}
    </main>
  );
}
