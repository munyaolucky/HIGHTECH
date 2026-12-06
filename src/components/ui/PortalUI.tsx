import { useEffect, type ReactNode } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  Filter,
  Info,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { SkeletonTable } from './StudentSkeletons';
import { StatusBadge, type StatusTone } from './StatusBadge';

export {
  Phase4ModuleSkeleton,
  SkeletonBlock,
  SkeletonCardList,
  SkeletonPageHeader,
  SkeletonStatGrid,
  SkeletonTable,
  SkeletonText,
  SkeletonToolbar,
} from './StudentSkeletons';
export { Button, type ButtonProps, type ButtonSize } from './Button';
export { Card, type CardProps } from './Card';
export { PageHeader, type PageHeaderProps, type BreadcrumbItem } from './PageHeader';
export { StatusBadge, type StatusTone, type StatusBadgeProps } from './StatusBadge';
export { EmptyState, type EmptyStateProps } from './EmptyState';
export { ErrorState, type ErrorStateProps } from './ErrorState';
export { LoadingState, type LoadingStateProps } from './LoadingState';
export { PermissionDenied, type PermissionDeniedProps } from './PermissionDenied';
export { DataTable, type Column, type DataTableProps } from './DataTable';
export { Field, type FieldProps } from './Field';
export { Skeleton, type SkeletonProps } from './Skeleton';

export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger' | 'ghost';

interface ButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
}

const buttonStyles: Record<ButtonVariant, string> = {
  primary: 'bg-[#1769AA] text-white hover:bg-[#12568E]',
  secondary:
    'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800',
  success: 'bg-emerald-700 text-white hover:bg-emerald-800',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  ghost:
    'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
};

export function PortalButton({
  children,
  variant = 'primary',
  onClick,
  disabled,
  type = 'button',
  className = '',
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769AA] disabled:opacity-50 disabled:cursor-not-allowed ${buttonStyles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

function formatBreadcrumbText(raw: string): string {
  return raw
    .split(/\s*·\s*/)
    .map((segment) =>
      segment
        .trim()
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .replace(/\bAnd\b/g, '&')
        .replace(/\bCbt\b/g, 'CBT')
    )
    .join(' / ');
}

export function PortalPageHeader({
  title,
  description,
  breadcrumbSection = 'Student Portal',
  children,
}: {
  title: string;
  description: string;
  breadcrumbSection?: string;
  children?: ReactNode;
}) {
  return (
    <header className="pb-5 border-b border-[var(--ht-border)] flex flex-col md:flex-row md:items-end md:justify-between gap-4">
      <div className="min-w-0">
        <nav
          aria-label="Workspace breadcrumb"
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--ht-text-muted)] mb-1.5"
        >
          <span>HI-TECH College</span>
          <ChevronRight size={13} aria-hidden="true" className="text-[var(--ht-text-subtle)]" />
          <span className="text-[var(--ht-accent)] font-semibold">
            {formatBreadcrumbText(breadcrumbSection)}
          </span>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--ht-text)] tracking-tight text-balance leading-tight">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--ht-text-muted)] mt-1.5 max-w-2xl leading-relaxed">
          {description}
        </p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 shrink-0">{children}</div>}
    </header>
  );
}

export function PortalCard({
  title,
  description,
  children,
  action,
  className = '',
}: {
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`bg-[var(--ht-surface)] border border-[var(--ht-border)] rounded-xl overflow-hidden shadow-[var(--ht-shadow-sm)] ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[var(--ht-border)]">
        <div className="min-w-0">
          <h2 className="font-semibold text-sm sm:text-base text-[var(--ht-text)] tracking-tight">
            {title}
          </h2>
          {description && (
            <p className="text-xs text-[var(--ht-text-muted)] mt-0.5 leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <article className="ht-stat-card">
      <div className="min-w-0">
        <div className="ht-stat-card__label">{label}</div>
        <div className="ht-stat-card__value">{value}</div>
        {hint && <div className="ht-stat-card__hint">{hint}</div>}
      </div>
      {icon && (
        <div className="ht-stat-card__icon" aria-hidden="true">
          {icon}
        </div>
      )}
    </article>
  );
}

export function PortalAlert({
  tone = 'info',
  title,
  description,
  action,
}: {
  tone?: Exclude<StatusTone, 'neutral'>;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const alertClass =
    tone === 'success'
      ? 'ht-alert ht-alert--success'
      : tone === 'warning'
        ? 'ht-alert ht-alert--warning'
        : tone === 'danger'
          ? 'ht-alert ht-alert--danger'
          : 'ht-alert ht-alert--info';

  return (
    <div role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'} className={alertClass}>
      <div className="flex items-start gap-3 min-w-0">
        <Info size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-sm font-bold text-[var(--ht-text)]">{title}</div>
          {description && (
            <p className="mt-0.5 text-xs text-[var(--ht-text-muted)] leading-relaxed">{description}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PortalToolbar({
  search,
  onSearch,
  placeholder = 'Search records...',
  onFilter,
  onRefresh,
  isRefreshing = false,
  onAdd,
  addLabel = 'Add New',
}: {
  search: string;
  onSearch: (value: string) => void;
  placeholder?: string;
  onFilter?: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onAdd?: () => void;
  addLabel?: string;
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 justify-between mb-4">
      <div className="relative flex-1 max-w-lg">
        <Search
          size={15}
          aria-hidden="true"
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ht-text-subtle)]"
        />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full bg-[var(--ht-surface)] border border-[var(--ht-border)] text-[var(--ht-text)] rounded-lg pl-9 pr-4 py-2 text-xs sm:text-sm focus:border-[var(--ht-accent)] focus:outline-none focus:ring-2 focus:ring-[#1769AA]/20"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {onFilter && (
          <PortalButton variant="secondary" onClick={onFilter}>
            <Filter size={15} /> Filter
          </PortalButton>
        )}
        {onRefresh && (
          <PortalButton variant="secondary" onClick={onRefresh} disabled={isRefreshing}>
            <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </PortalButton>
        )}
        {onAdd && (
          <PortalButton onClick={onAdd}>
            <Plus size={15} /> {addLabel}
          </PortalButton>
        )}
      </div>
    </div>
  );
}

export function PortalStatus({
  status,
}: {
  status:
    | 'Approved'
    | 'Pending'
    | 'Rejected'
    | 'Under Review'
    | 'INVITED'
    | 'PENDING'
    | 'INCOMPLETE'
    | 'SUBMITTED'
    | 'RETURNED'
    | 'VERIFIED'
    | 'SUSPENDED'
    | 'GRADUATED';
}) {
  return <StatusBadge status={status} />;
}

export function PortalEmptyState({
  title,
  description,
  actionLabel = 'Get Started',
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-12 text-center">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--ht-surface-subtle)] text-[var(--ht-accent)] flex items-center justify-center">
        <MoreHorizontal size={24} />
      </div>
      <h3 className="font-bold text-sm mt-3.5 text-[var(--ht-text)]">{title}</h3>
      <p className="text-xs text-[var(--ht-text-muted)] mt-1.5 max-w-sm mx-auto">
        {description}
      </p>
      {onAction && (
        <div className="mt-4">
          <PortalButton onClick={onAction}>
            <Plus size={15} /> {actionLabel}
          </PortalButton>
        </div>
      )}
    </div>
  );
}

export function PortalDownloadButton({
  label = 'Download',
  onClick,
}: {
  label?: string;
  onClick: () => void;
}) {
  return (
    <PortalButton variant="secondary" onClick={onClick}>
      <Download size={15} /> {label}
    </PortalButton>
  );
}

export function PortalTableSkeleton({ rows = 4 }: { rows?: number }) {
  return <SkeletonTable rows={rows} columns={3} showHeader={false} label="Loading records" />;
}

export function PortalConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm Action',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-confirm-dialog-title"
    >
      <div className="bg-[var(--ht-surface)] border border-[var(--ht-border)] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                tone === 'danger'
                  ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                  : 'bg-blue-50 dark:bg-blue-950/60 text-[#1769AA] dark:text-blue-400'
              }`}
            >
              <AlertTriangle size={18} aria-hidden="true" />
            </div>
            <h3
              id="portal-confirm-dialog-title"
              className="text-base font-bold text-[var(--ht-text)]"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-1 rounded-lg text-[var(--ht-text-muted)] hover:bg-[var(--ht-surface-subtle)]"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[var(--ht-text-muted)] leading-relaxed">
          {message}
        </p>

        <div className="flex justify-end gap-2 pt-2">
          <PortalButton variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </PortalButton>
          <PortalButton variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </PortalButton>
        </div>
      </div>
    </div>
  );
}
