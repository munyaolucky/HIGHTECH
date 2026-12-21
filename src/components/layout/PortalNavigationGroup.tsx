import { useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

import { isNavigationPathActive } from '../../config/portal-navigation';
import type { PortalNavigationItemConfig } from '../../types/portal';
import { PortalNavigationIcon } from './PortalNavigationItem';

export interface PortalNavigationGroupProps {
  item: PortalNavigationItemConfig;
  currentPath: string;
  collapsed: boolean;
  onNavigate: (path: string) => void;
}

export function PortalNavigationGroup({
  item,
  currentPath,
  collapsed,
  onNavigate,
}: PortalNavigationGroupProps) {
  const submenuId = useId();
  const hasChildren = Boolean(item.children?.length);
  const active = isNavigationPathActive(currentPath, item);
  const [expanded, setExpanded] = useState(active);

  useEffect(() => {
    if (active) {
      setExpanded(true);
    }
  }, [active]);

  const baseButtonClass = `flex w-full min-h-[42px] items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] transition-colors cursor-pointer whitespace-nowrap ${
    collapsed ? 'justify-center px-2' : ''
  } ${
    active
      ? 'bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)] font-semibold'
      : 'text-[var(--ht-text-muted)] font-medium hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)]'
  }`;

  if (!hasChildren) {
    if (item.external) {
      return (
        <a
          href={item.path}
          target="_blank"
          rel="noopener noreferrer"
          className={baseButtonClass}
          title={collapsed ? item.label : undefined}
        >
          <PortalNavigationIcon name={item.icon} className="shrink-0" />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.badge && (
                <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ht-danger)] shrink-0">
                  {item.badge}
                </span>
              )}
            </>
          )}
        </a>
      );
    }

    return (
      <button
        type="button"
        className={baseButtonClass}
        onClick={() => onNavigate(item.path)}
        title={collapsed ? item.label : undefined}
        aria-label={collapsed ? item.label : undefined}
        aria-current={active ? 'page' : undefined}
      >
        <PortalNavigationIcon name={item.icon} className="shrink-0" />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.badge && (
              <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ht-danger)] shrink-0">
                {item.badge}
              </span>
            )}
          </>
        )}
      </button>
    );
  }

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        className={baseButtonClass}
        onClick={() => {
          if (collapsed) {
            onNavigate(item.path);
            return;
          }
          setExpanded((previous) => !previous);
        }}
        title={collapsed ? item.label : undefined}
        aria-label={collapsed ? item.label : undefined}
        aria-expanded={collapsed ? undefined : expanded}
        aria-controls={collapsed ? undefined : submenuId}
      >
        <PortalNavigationIcon name={item.icon} className="shrink-0" />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={`shrink-0 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
            />
          </>
        )}
      </button>

      {!collapsed && expanded && (
        <div
          id={submenuId}
          className="ml-5 pl-3 py-1 space-y-0.5 border-l border-[var(--ht-border)]"
        >
          {item.children?.map((child) => {
            const childActive = isNavigationPathActive(currentPath, child);
            return (
              <button
                type="button"
                key={child.id}
                onClick={() => onNavigate(child.path)}
                aria-current={childActive ? 'page' : undefined}
                className={`flex w-full min-h-[36px] items-center rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  childActive
                    ? 'bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)] font-semibold'
                    : 'text-[var(--ht-text-muted)] font-medium hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)]'
                }`}
              >
                <span className="truncate">{child.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
