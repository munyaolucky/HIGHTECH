import { Lock } from 'lucide-react';
import { Button } from './Button';

export interface PermissionDeniedProps {
  title?: string;
  description?: string;
  onBack?: () => void;
}

export function PermissionDenied({
  title = 'Access Restricted',
  description = 'You do not hold the required institutional permission for this section. Contact your system administrator if access is needed.',
  onBack,
}: PermissionDeniedProps) {
  return (
    <div role="status" className="ht-state ht-state--denied">
      <div className="ht-state__icon" aria-hidden="true">
        <Lock size={22} />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="ht-state__title">{title}</h3>
        <p className="ht-state__desc">{description}</p>
      </div>
      {onBack && (
        <div className="ht-state__action">
          <Button variant="secondary" size="sm" onClick={onBack}>
            Back to Dashboard
          </Button>
        </div>
      )}
    </div>
  );
}
