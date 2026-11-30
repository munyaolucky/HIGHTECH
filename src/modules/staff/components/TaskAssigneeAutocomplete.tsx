import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, Search, UserCheck, Users, X } from 'lucide-react';

export interface AssignableUserOption {
  kind: 'STAFF' | 'STUDENT';
  id: string;
  fullName: string;
  email?: string;
  role: string;
  roleTitle: string;
  employeeNumber: string | null;
  registrationNumber: string | null;
  departmentId: string | null;
  departmentName: string;
  campusId: string | null;
  campusName: string;
}

interface TaskAssigneeAutocompleteProps {
  selectedAssignee: AssignableUserOption | null;
  onSelect: (user: AssignableUserOption | null) => void;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
}

export default function TaskAssigneeAutocomplete({
  selectedAssignee,
  onSelect,
  disabled = false,
  label = 'Assign to Staff or Student',
  placeholder = 'Search staff or student by name, ID, or department...',
}: TaskAssigneeAutocompleteProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState(selectedAssignee?.fullName ?? '');
  const [kindFilter, setKindFilter] = useState<'ALL' | 'STAFF' | 'STUDENT'>('ALL');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AssignableUserOption[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedAssignee) {
      setQuery((prev) => (open ? prev : ''));
    } else {
      setQuery(selectedAssignee.fullName);
    }
  }, [selectedAssignee, open]);

  useEffect(() => {
    if (!open) return;

    const trimmed = query.trim();
    let active = true;
    setLoading(true);
    setFetchError(null);

    const timer = setTimeout(() => {
      const qs = new URLSearchParams();
      if (trimmed) qs.set('search', trimmed);
      if (kindFilter !== 'ALL') qs.set('kind', kindFilter);
      qs.set('limit', '15');

      fetch(`/api/users/assignable?${qs.toString()}`, { credentials: 'include' })
        .then(async (res) => {
          const json = await res.json().catch(() => ({}));
          if (!active) return;
          if (!res.ok || !json?.success) {
            setResults([]);
            setFetchError(json?.error || json?.message || 'Unable to search users.');
            return;
          }
          const items = Array.isArray(json.data) ? (json.data as AssignableUserOption[]) : [];
          setResults(items);
          setActiveIndex(items.length > 0 ? 0 : -1);
        })
        .catch(() => {
          if (active) {
            setResults([]);
            setFetchError('Network error while searching user directory.');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 160);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, kindFilter, open]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const chooseOption = (option: AssignableUserOption) => {
    onSelect(option);
    setQuery(option.fullName);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
    } else if (event.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
      event.preventDefault();
      chooseOption(results[activeIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  const activeOptionId =
    open && activeIndex >= 0 && results[activeIndex]
      ? `${listboxId}-opt-${activeIndex}`
      : undefined;

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-slate-600 dark:text-slate-300"
        >
          {label}
        </label>
        <div
          className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px]"
          role="group"
          aria-label="Filter directory by account type"
        >
          {(['ALL', 'STAFF', 'STUDENT'] as const).map((k) => (
            <button
              key={k}
              type="button"
              disabled={disabled}
              onClick={() => {
                setKindFilter(k);
                setOpen(true);
              }}
              className={`rounded-md px-2 py-0.5 font-semibold transition-colors whitespace-nowrap shrink-0 ${
                kindFilter === k
                  ? 'bg-[#1769AA] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#102D50] dark:hover:text-white'
              }`}
            >
              {k === 'ALL' ? 'All' : k === 'STAFF' ? 'Staff' : 'Students'}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <Search
          size={14}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          disabled={disabled}
          value={query}
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (selectedAssignee) onSelect(null);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-14 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {(query || selectedAssignee) && (
            <button
              type="button"
              aria-label="Clear selected assignee"
              onClick={() => {
                onSelect(null);
                setQuery('');
                setResults([]);
                setOpen(true);
              }}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X size={13} />
            </button>
          )}
          <button
            type="button"
            aria-label={open ? 'Hide assignee directory' : 'Browse assignee directory'}
            onClick={() => setOpen((prev) => !prev)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <ChevronDown size={14} />
          </button>
        </div>

        {open && (
          <div
            id={listboxId}
            role="listbox"
            aria-label="Staff and student directory suggestions"
            className="absolute z-30 mt-1.5 w-full max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs"
          >
            {loading ? (
              <div className="px-3 py-3 text-slate-500 dark:text-slate-400">
                Searching active staff and students...
              </div>
            ) : fetchError ? (
              <div className="px-3 py-3 text-red-700 dark:text-red-300">
                {fetchError}
              </div>
            ) : results.length === 0 ? (
              <div className="px-3 py-3 text-slate-500 dark:text-slate-400">
                No matching active staff or student accounts found in your permitted scope.
              </div>
            ) : (
              results.map((item, idx) => {
                const isActive = idx === activeIndex;
                const identifier =
                  item.registrationNumber || item.employeeNumber || item.role;
                return (
                  <button
                    key={`${item.kind}-${item.id}`}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={isActive}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => chooseOption(item)}
                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? 'bg-blue-50 dark:bg-slate-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {item.fullName}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-mono font-semibold shrink-0 ${
                            item.kind === 'STUDENT'
                              ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {item.kind}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.roleTitle} · {item.departmentName}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                      {identifier}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {selectedAssignee && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {selectedAssignee.kind === 'STUDENT' ? (
              <Users size={14} className="text-[#1769AA] dark:text-blue-400 shrink-0" />
            ) : (
              <UserCheck size={14} className="text-[#1769AA] dark:text-blue-400 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="font-semibold text-[#102D50] dark:text-blue-100 truncate">
                {selectedAssignee.fullName}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {selectedAssignee.roleTitle} ·{' '}
                <span className="font-mono">
                  {selectedAssignee.registrationNumber ||
                    selectedAssignee.employeeNumber ||
                    selectedAssignee.role}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setQuery('');
            }}
            className="text-[11px] font-semibold text-[#1769AA] dark:text-blue-300 hover:underline whitespace-nowrap shrink-0"
          >
            Change
          </button>
        </div>
      )}
    </div>
  );
}
