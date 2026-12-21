import { PORTAL_ROLE_LABELS } from '../../config/portal-permissions';
import type { PortalRole } from '../../types/portal';

export interface PortalRoleLabelProps {
  role: PortalRole;
  className?: string;
}

/**
 * Renders the human-readable institutional label for a portal role as clean,
 * unboxed typography aligned with the portal metadata system.
 */
export function PortalRoleLabel({ role, className = '' }: PortalRoleLabelProps) {
  return (
    <span
      className={`inline-flex items-center text-xs font-semibold text-[var(--ht-accent-text)] whitespace-nowrap ${className}`.trim()}
    >
      {PORTAL_ROLE_LABELS[role] ?? role}
    </span>
  );
}
