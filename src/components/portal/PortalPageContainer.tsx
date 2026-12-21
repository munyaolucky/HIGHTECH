import type { ReactNode } from 'react';

export interface PortalPageContainerProps {
  children: ReactNode;
  className?: string;
  width?: 'default' | 'wide' | 'full';
  as?: 'div' | 'main';
}

const WIDTH_CLASS: Record<'default' | 'wide' | 'full', string> = {
  default: 'max-w-[1360px]',
  wide: 'max-w-[1600px]',
  full: 'max-w-none',
};

export function PortalPageContainer({
  children,
  className = '',
  width = 'default',
  as = 'div',
}: PortalPageContainerProps) {
  const Tag = as;
  return (
    <Tag
      className={`w-full mx-auto px-4 sm:px-6 lg:px-7 py-4 sm:py-6 space-y-5 min-w-0 ${WIDTH_CLASS[width]} ${className}`.trim()}
    >
      {children}
    </Tag>
  );
}

export default PortalPageContainer;
