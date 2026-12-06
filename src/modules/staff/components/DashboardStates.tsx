import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';

export function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-24 rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 flex flex-col justify-center gap-2.5">
        <div className="h-4 w-48 rounded-md hitech-skeleton" />
        <div className="h-3 w-80 max-w-full rounded-md hitech-skeleton" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-32 rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 flex flex-col justify-between"
          >
            <div className="h-3.5 w-28 rounded hitech-skeleton" />
            <div className="h-7 w-16 rounded hitech-skeleton" />
            <div className="h-3 w-36 rounded hitech-skeleton" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="h-64 rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-3">
          <div className="h-4 w-32 rounded hitech-skeleton" />
          <div className="h-12 rounded-xl hitech-skeleton" />
          <div className="h-12 rounded-xl hitech-skeleton" />
        </div>
        <div className="h-64 rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 space-y-3">
          <div className="h-4 w-36 rounded hitech-skeleton" />
          <div className="h-10 rounded-xl hitech-skeleton" />
          <div className="h-10 rounded-xl hitech-skeleton" />
        </div>
      </div>
    </div>
  );
}

export function DashboardError({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="ht-state ht-state--error justify-between"
    >
      <div className="flex items-start gap-3">
        <div className="ht-state__icon">
          <AlertCircle size={20} />
        </div>
        <div>
          <h2 className="ht-state__title">
            Unable to load workspace data
          </h2>
          <p className="ht-state__desc">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="ht-button ht-button--secondary ht-button--sm shrink-0"
        >
          <RefreshCw size={14} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

export function DashboardEmpty({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="ht-empty-state">
      <div className="ht-empty-state__icon">
        <Inbox size={20} />
      </div>
      <h3 className="ht-empty-state__title">{title}</h3>
      <p className="ht-empty-state__desc">
        {description}
      </p>
    </div>
  );
}
