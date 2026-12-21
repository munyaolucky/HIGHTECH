import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface PortalTab {
  id: string;
  label: string;
  icon?: React.ComponentType<{ size?: number }>;
  badge?: string | number;
  content: ReactNode;
  permission?: string;
}

export interface PortalTabsProps {
  tabs: readonly PortalTab[];
  canAccess?: (permission?: string) => boolean;
  activeId?: string;
  defaultActiveId?: string;
  onChange?: (tabId: string) => void;
  ariaLabel?: string;
  className?: string;
  panelClassName?: string;
}

export function PortalTabs({
  tabs,
  canAccess,
  activeId,
  defaultActiveId,
  onChange,
  ariaLabel = 'Portal sections',
  className = '',
  panelClassName = '',
}: PortalTabsProps) {
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const availableTabs = canAccess ? tabs.filter((tab) => canAccess(tab.permission)) : tabs;

  const [internalActive, setInternalActive] = useState<string>(
    defaultActiveId ?? availableTabs[0]?.id ?? ''
  );

  const currentId = activeId ?? internalActive;
  const selected = availableTabs.find((tab) => tab.id === currentId) ?? availableTabs[0];

  if (availableTabs.length === 0) return null;

  const selectTab = (tabId: string) => {
    if (activeId === undefined) {
      setInternalActive(tabId);
    }
    onChange?.(tabId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = availableTabs.length;
    let nextIndex = -1;

    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    else return;

    event.preventDefault();
    const target = availableTabs[nextIndex];
    if (!target) return;
    selectTab(target.id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section className={`w-full min-w-0 space-y-4 ${className}`.trim()}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex items-center gap-1 overflow-x-auto scrollview-clean border-b border-[var(--ht-border)]"
      >
        {availableTabs.map((tab, index) => {
          const Icon = tab.icon;
          const isSelected = selected?.id === tab.id;
          const tabDomId = `${baseId}-tab-${tab.id}`;
          const panelDomId = `${baseId}-panel-${tab.id}`;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={tabDomId}
              aria-selected={isSelected}
              aria-controls={panelDomId}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => selectTab(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2.5 -mb-px border-b-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[var(--ht-accent)] text-[var(--ht-accent-text)]'
                  : 'border-transparent text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] hover:border-[var(--ht-border-strong)]'
              }`}
            >
              {Icon && (
                <span aria-hidden="true" className="shrink-0">
                  <Icon size={16} />
                </span>
              )}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ht-text-subtle)]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selected && (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${selected.id}`}
          aria-labelledby={`${baseId}-tab-${selected.id}`}
          tabIndex={0}
          className={`min-w-0 outline-none ${panelClassName}`.trim()}
        >
          {selected.content}
        </div>
      )}
    </section>
  );
}

export default PortalTabs;
