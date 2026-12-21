import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Command,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';

export interface CommandPaletteItem {
  id: string;
  label: string;
  description?: string;
  category: string;
  keywords?: string;
  badgeCount?: number;
  isFavorite?: boolean;
  isRecent?: boolean;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CommandPaletteItem[];
  placeholder?: string;
  title?: string;
}

export default function CommandPaletteModal({
  isOpen,
  onClose,
  items,
  placeholder = 'Search modules, actions, favorites, or recent pages...',
  title = 'Quick Jump & Command Palette',
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const favorites = items.filter((i) => i.isFavorite);
      const recents = items.filter((i) => !i.isFavorite && i.isRecent);
      const rest = items.filter((i) => !i.isFavorite && !i.isRecent);
      return [...favorites, ...recents, ...rest].slice(0, 14);
    }
    return items
      .filter((item) => {
        const hay = `${item.label} ${item.description ?? ''} ${item.category} ${item.keywords ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 16);
  }, [items, query]);

  useEffect(() => {
    if (selectedIndex >= filtered.length) {
      setSelectedIndex(0);
    }
  }, [filtered.length, selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-16 sm:pt-24 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex((idx) => (filtered.length === 0 ? 0 : (idx + 1) % filtered.length));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex((idx) =>
              filtered.length === 0 ? 0 : (idx - 1 + filtered.length) % filtered.length
            );
          } else if (e.key === 'Enter' && filtered[selectedIndex]) {
            e.preventDefault();
            filtered[selectedIndex].onSelect();
            onClose();
          }
        }}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3.5">
          <Search size={18} className="shrink-0 text-[#1769AA] dark:text-blue-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Esc
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2.5 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No authorized workspace modules or actions match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.onSelect();
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#1769AA] text-white'
                      : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {item.isFavorite ? (
                        <Star
                          size={13}
                          className={`shrink-0 ${isSelected ? 'text-amber-300' : 'text-amber-500'}`}
                        />
                      ) : item.isRecent ? (
                        <Clock
                          size={13}
                          className={`shrink-0 ${isSelected ? 'text-blue-200' : 'text-slate-400'}`}
                        />
                      ) : (
                        <Sparkles
                          size={13}
                          className={`shrink-0 ${isSelected ? 'text-blue-200' : 'text-[#1769AA] dark:text-blue-400'}`}
                        />
                      )}
                      <span className="truncate text-xs sm:text-sm font-semibold">
                        {item.label}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {item.category}
                      </span>
                    </div>
                    {item.description && (
                      <p
                        className={`mt-0.5 truncate pl-5 text-[11px] ${
                          isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                          isSelected
                            ? 'bg-white text-[#1769AA]'
                            : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {item.badgeCount}
                      </span>
                    )}
                    <ArrowRight
                      size={14}
                      className={isSelected ? 'text-white' : 'text-slate-400'}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Command size={12} /> <kbd className="font-mono">K</kbd> Quick Open
            </span>
            <span>
              <kbd className="font-mono">↑</kbd> <kbd className="font-mono">↓</kbd> Navigate
            </span>
            <span>
              <kbd className="font-mono">Enter</kbd> Open
            </span>
          </div>
          <span className="font-mono tabular-nums">{filtered.length} matching actions</span>
        </div>
      </div>
    </div>
  );
}
