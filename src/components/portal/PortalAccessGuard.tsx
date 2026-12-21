import { useEffect, type ReactNode } from 'react';

import { hasAllPermissions, isRoleAllowed } from '../../config/portal-permissions';
import type { PortalPermission, PortalRole, PortalUser } from '../../types/portal';
import { AccessDenied } from './AccessDenied';
import { SessionLoading } from './SessionLoading';

export interface PortalAccessGuardProps {
  user: PortalUser | null;
  requiredPermissions?: readonly PortalPermission[];
  allowedRoles?: readonly PortalRole[];
  loginPath?: string;
  unauthorizedPath?: string;
  onRedirect?: (path: string) => void;
  onNavigateHome?: () => void;
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Route-level UI visibility guard for the shared portal shell.
 *
 * Security note: client-side checks prevent accidental navigation only.
 * Every protected API endpoint and record query must independently verify
 * authentication, role, and permissions on the server.
 */
export function PortalAccessGuard({
  user,
  requiredPermissions = [],
  allowedRoles,
  loginPath = '/portal/login',
  unauthorizedPath = '/portal/unauthorized',
  onRedirect,
  onNavigateHome,
  fallback,
  children,
}: PortalAccessGuardProps) {
  const isAuthenticated = Boolean(user);
  const roleAllowed = user ? isRoleAllowed(user.role, allowedRoles) : false;
  const permissionsAllowed = user ? hasAllPermissions(user, requiredPermissions) : false;
  const authorized = isAuthenticated && roleAllowed && permissionsAllowed;

  useEffect(() => {
    if (!onRedirect || authorized) return;
    if (!isAuthenticated) {
      onRedirect(loginPath);
      return;
    }
    onRedirect(unauthorizedPath);
  }, [authorized, isAuthenticated, loginPath, onRedirect, unauthorizedPath]);

  if (!isAuthenticated) {
    if (fallback !== undefined) return <>{fallback}</>;
    return <SessionLoading message="Sign in required to open this portal section..." />;
  }

  if (!authorized) {
    if (fallback !== undefined) return <>{fallback}</>;
    return (
      <AccessDenied
        title="Access restricted"
        message="Your current HIGHTECH COLLEGE account does not have the permissions required for this section."
        actionLabel="Return to Portal"
        onAction={onRedirect ? () => onRedirect('/portal') : undefined}
        onSecondaryAction={onNavigateHome}
      />
    );
  }

  return <>{children}</>;
}
