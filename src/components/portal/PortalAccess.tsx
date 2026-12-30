import React, { useEffect } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import type { PortalType, UserRole } from '../../auth/auth-types';
import {
  getUserDashboardPath,
  hasAllUserPermissions,
  hasAnyUserPermission,
  hasAnyUserRole,
  hasUserPermission,
  isAccountActive,
} from '../../auth/auth-utils';
import { useAuth } from '../../auth/useAuth';
import AccessDenied from './AccessDenied';
import SessionExpired from './SessionExpired';
import SessionLoading from './SessionLoading';

export interface PortalAccessProps {
  portalType?: PortalType;
  allowedRoles?: UserRole[];
  permission?: string;
  anyOf?: string[];
  allOf?: string[];
  allowPasswordChange?: boolean;
  allowEmailVerification?: boolean;
  allowProfileCompletion?: boolean;
  loadingMessage?: string;
  onRedirect?: (path: string) => void;
  onNavigateHome?: () => void;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Client-side UX access gate backed strictly by the existing AuthProvider
 * and server-issued permissions. API routes must independently enforce access.
 */
export function PortalAccess({
  portalType,
  allowedRoles,
  permission,
  anyOf,
  allOf,
  allowPasswordChange = false,
  allowEmailVerification = false,
  allowProfileCompletion = false,
  loadingMessage,
  onRedirect,
  onNavigateHome,
  fallback,
  children,
}: PortalAccessProps) {
  const { user, isAuthenticated, isLoading, sessionExpired, error, refreshSession } =
    useAuth();

  const navigate = (targetPath: string) => {
    if (onRedirect) {
      onRedirect(targetPath);
    } else if (typeof window !== 'undefined') {
      window.location.replace(targetPath);
    }
  };

  useEffect(() => {
    if (isLoading || sessionExpired || error) return;

    if (!isAuthenticated || !user) {
      navigate('/portal/login');
      return;
    }

    if (user.mustChangePassword && !allowPasswordChange) {
      navigate('/portal/change-password');
      return;
    }

    if (
      !user.mustChangePassword &&
      user.emailVerificationRequired &&
      !user.emailVerified &&
      !allowEmailVerification
    ) {
      navigate('/portal/verify-email');
      return;
    }

    if (
      !user.mustChangePassword &&
      !(user.emailVerificationRequired && !user.emailVerified) &&
      user.requiresProfileCompletion &&
      !allowProfileCompletion
    ) {
      navigate('/portal/complete-profile');
    }
  }, [
    isLoading,
    sessionExpired,
    error,
    isAuthenticated,
    user,
    allowPasswordChange,
    allowEmailVerification,
    allowProfileCompletion,
  ]);

  if (isLoading) {
    return <SessionLoading message={loadingMessage} />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--ht-bg)] flex items-center justify-center p-6">
        <section
          role="alert"
          className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 text-center space-y-4"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
            <ShieldAlert size={24} aria-hidden="true" />
          </div>
          <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
            Unable to verify your session
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {error}
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void refreshSession()}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#047857] hover:bg-[#059669] px-5 py-2 text-xs font-bold text-white transition-colors"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Try again</span>
            </button>
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-[#102D50] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                College Website
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (sessionExpired) {
    return (
      <SessionExpired
        onSignIn={() => navigate('/portal/login')}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  if (!isAuthenticated || !user) {
    return <SessionLoading message="Redirecting to HIGHTECH INTERNATIONAL COLLEGE Sign-In..." />;
  }

  if (!isAccountActive(user)) {
    return (
      <AccessDenied
        title="Portal access unavailable"
        message="Your account is not currently active. Contact the college administration for assistance."
        actionLabel="Return to Sign-In"
        onAction={() => navigate('/portal/login')}
        onSecondaryAction={onNavigateHome}
      />
    );
  }

  if (
    (user.mustChangePassword && !allowPasswordChange) ||
    (!user.mustChangePassword &&
      user.emailVerificationRequired &&
      !user.emailVerified &&
      !allowEmailVerification) ||
    (!user.mustChangePassword &&
      !(user.emailVerificationRequired && !user.emailVerified) &&
      user.requiresProfileCompletion &&
      !allowProfileCompletion)
  ) {
    return <SessionLoading message="Completing required account security steps..." />;
  }

  if (portalType && user.portalType !== portalType) {
    const targetDashboard = getUserDashboardPath(user);
    return (
      fallback ?? (
        <AccessDenied
          title="Wrong portal area"
          message={
            portalType === 'staff'
              ? 'This workspace belongs to the Staff Portal. Student accounts cannot open staff operations.'
              : 'This workspace belongs to the Student Portal. Please open your assigned Staff Portal workspace.'
          }
          actionLabel="Go to My Workspace"
          onAction={() => navigate(targetDashboard)}
          onSecondaryAction={onNavigateHome}
        />
      )
    );
  }

  if (allowedRoles && allowedRoles.length > 0 && !hasAnyUserRole(user, allowedRoles)) {
    return (
      fallback ?? (
        <AccessDenied
          title="Role not authorized"
          message="Your assigned college role does not include access to this section."
          actionLabel="Return to Workspace"
          onAction={() => navigate(getUserDashboardPath(user))}
          onSecondaryAction={onNavigateHome}
        />
      )
    );
  }

  const missingPermission =
    (permission && !hasUserPermission(user, permission)) ||
    (anyOf && anyOf.length > 0 && !hasAnyUserPermission(user, anyOf)) ||
    (allOf && allOf.length > 0 && !hasAllUserPermissions(user, allOf));

  if (missingPermission) {
    return (
      fallback ?? (
        <AccessDenied
          title="Permission required"
          message="You do not have the required server-issued permission for this section."
          actionLabel="Return to Workspace"
          onAction={() => navigate(getUserDashboardPath(user))}
          onSecondaryAction={onNavigateHome}
        />
      )
    );
  }

  return <>{children}</>;
}

export default PortalAccess;
