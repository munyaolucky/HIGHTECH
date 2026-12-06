import { Loader2 } from 'lucide-react';

export interface LoadingStateProps {
  title?: string;
  description?: string;
}

export function LoadingState({
  title = 'Loading workspace',
  description = 'Fetching your permitted records and portal state...',
}: LoadingStateProps) {
  return (
    <div className="ht-state" role="status" aria-live="polite" aria-busy="true">
      <div className="ht-loading-icon" aria-hidden="true">
        <Loader2 size={22} className="ht-spin" />
      </div>
      <div className="min-w-0">
        <h3 className="ht-state__title">{title}</h3>
        <p className="ht-state__desc">{description}</p>
      </div>
    </div>
  );
}
