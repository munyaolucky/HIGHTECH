import React from 'react';
import { Inbox } from 'lucide-react';
import { Button } from './Button';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="ht-empty-state">
      <div className="ht-empty-state__icon" aria-hidden="true">
        {icon ?? <Inbox size={24} />}
      </div>
      <h3 className="ht-empty-state__title">{title}</h3>
      {description && <p className="ht-empty-state__desc">{description}</p>}
      {(action || (actionLabel && onAction)) && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {action ?? (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
