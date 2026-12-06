import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to load this section',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert" className="ht-state ht-state--error">
      <div className="ht-state__icon" aria-hidden="true">
        <AlertTriangle size={22} />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="ht-state__title">{title}</h3>
        <p className="ht-state__desc">{message}</p>
      </div>
      {onRetry && (
        <div className="ht-state__action">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </div>
      )}
    </div>
  );
}
