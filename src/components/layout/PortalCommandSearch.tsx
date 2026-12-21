import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { Search, X } from 'lucide-react';

import type { PortalNavigationItemConfig } from '../../types/portal';
import { PortalNavigationIcon } from './PortalNavigationItem';

export interface PortalCommandSearchProps {
  open: boolean;
  navigation: PortalNavigationItemConfig[];
  onClose: () => void;
  onNavigate: (path: string) => void;
}

export function PortalCommandSearch({
  open,
  navigation,
  onClose,
  onNavigate,
}: PortalCommandSearchProps) {
  const listboxId = useId();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const destinations = useMemo(() => {
    const result: PortalNavigationItemConfig[] = [];
    const seen = new Set<string>();

    function visit(items: readonly PortalNavigationItemConfig[]) {
      for (const item of items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          result.push(item);
        }
        if (item.children) {
          visit(item.children);
        }
      }
    }

    visit(navigation);
    return result;
  }, [navigation]);

  const filtered = useMemo(() => {
    const value = query.toLowerCase().trim();
    if (!value) return destinations;
    return destinations.filter(
      (item) =>
        item.label.toLowerCase().includes(value) ||
        item.path.toLowerCase().includes(value) ||
        item.description?.toLowerCase().includes(value)
    );
  }, [destinations, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setQuery('');
        onClose();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const selectDestination = (path: string) => {
    onNavigate(path);
    setQuery('');
    onClose();
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (filtered.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (event.key === 'Enter') {
      const target = filtered[activeIndex];
      if (target) {
        event.preventDefault();
        selectDestination(target.path);
      }
    }
  };

  const activeItem = filtered[activeIndex];

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          setQuery('');
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 backdrop-blur-xs px-4 pt-[min(14vh,112px)] pb-6"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Search portal"
        className="w-full max-w-xl max-h-[70vh] flex flex-col overflow-hidden rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] text-[var(--ht-text)] shadow-2xl"
      >
        <div className="flex min-h-[56px] items-center gap-3 border-b border-[var(--ht-border)] px-4 py-2">
          <Search size={18} aria-hidden="true" className="shrink-0 text-[var(--ht-text-subtle)]" />

          <input
            autoFocus
            type="search"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={activeItem ? `${listboxId}-${activeItem.id}` : undefined}
            aria-label="Search portal pages"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search portal pages..."
            className="min-w-0 flex-1 bg-transparent text-base sm:text-sm text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] outline-none"
          />

          <button
            type="button"
            onClick={() => {
              setQuery('');
              onClose();
            }}
            aria-label="Close search"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--ht-text-muted)] hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)] transition-colors cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div
          id={listboxId}
          role="listbox"
          aria-label="Available navigation destinations"
          className="flex-1 overflow-y-auto p-2 space-y-0.5 scrollview-clean"
        >
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-[var(--ht-text-muted)]">
              No matching pages found.
            </p>
          ) : (
            filtered.map((item, index) => {
              const isHighlighted = index === activeIndex;
              return (
                <button
                  key={item.id}
                  id={`${listboxId}-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectDestination(item.path)}
                  className={`flex w-full min-h-[48px] items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                    isHighlighted
                      ? 'bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)]'
                      : 'text-[var(--ht-text)] hover:bg-[var(--ht-surface-muted)]'
                  }`}
                >
                  <PortalNavigationIcon
                    name={item.icon}
                    size={17}
                    className="shrink-0 opacity-80"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{item.label}</span>
                    <span className="block truncate text-xs text-[var(--ht-text-subtle)]">
                      {item.description ? `${item.description} · ${item.path}` : item.path}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="border-t border-[var(--ht-border)] px-4 py-2.5 text-xs text-[var(--ht-text-subtle)]">
          Search only includes available navigation destinations.
        </div>
      </section>
    </div>
  );
}
