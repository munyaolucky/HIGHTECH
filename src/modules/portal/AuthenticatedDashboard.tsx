import { useEffect } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { getUserDashboardPath, isStudentRole } from '../../auth/auth-utils';
import { useAuth } from '../../auth/useAuth';
import AccessDenied from '../../components/portal/AccessDenied';
import SessionExpired from '../../components/portal/SessionExpired';
import SessionLoading from '../../components/portal/SessionLoading';
import type { PortalRole } from '../../types';
import StaffPortal from '../staff/StaffPortal';
import StudentDashboard from '../student/StudentDashboard';

export interface AuthenticatedDashboardProps {
  onRedirect?: (path: string) => void;
  onSwitchPortal?: (portal: PortalRole) => void;
  onOpenActivationPage?: (token?: string) => void;
  onOpenPublicPreview?: (publicPath: string) => void;
  onLogout?: () => void;
}

/**
 * Identity adapter that mounts inside the existing AuthProvider.
 * Reads the authenticated user and server-issued permissions exclusively from
 * useAuth() — never trusting URL parameters, browser storage, or client role overrides.
 */
export default function AuthenticatedDashboard({
  onRedirect,
  onSwitchPortal,
  onOpenActivationPage,
  onOpenPublicPreview,
  onLogout,
}: AuthenticatedDashboardProps) {
  const { user, isAuthenticated, isLoading, sessionExpired, error, refreshSession } =
    useAuth();

  const navigate = (targetPath: string) => {
    if (onRedirect) {
      onRedirect(targetPath);
    } else if (typeof window !== 'undefined') {
      window.location.replace(targetPath);
    }
  };

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      navigate('/');
    }
  };

  useEffect(() => {
    if (isLoading || sessionExpired || error) return;

    if (!isAuthenticated || !user) {
      navigate('/portal/login');
      return;
    }

    if (
      user.mustChangePassword ||
      (user.emailVerificationRequired && !user.emailVerified) ||
      user.requiresProfileCompletion
    ) {
      navigate(getUserDashboardPath(user));
    }
  }, [user, isAuthenticated, isLoading, sessionExpired, error]);

  if (isLoading) {
    return (
      <SessionLoading message="Loading your secure HIGHTECH INTERNATIONAL COLLEGE workspace..." />
    );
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
          <button
            type="button"
            onClick={() => void refreshSession()}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#047857] hover:bg-[#059669] px-5 py-2 text-xs font-bold text-white transition-colors"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </section>
      </div>
    );
  }

  if (sessionExpired) {
    return (
      <SessionExpired
        onSignIn={() => navigate('/portal/login')}
        onNavigateHome={handleLogout}
      />
    );
  }

  if (!isAuthenticated || !user) {
    return <SessionLoading message="Verifying your college account..." />;
  }

  if (user.accountStatus !== 'ACTIVE') {
    return (
      <AccessDenied
        title="Account access unavailable"
        message="Your account is not currently active. Contact the college administration for assistance."
        actionLabel="Return to Sign-In"
        onAction={() => navigate('/portal/login')}
        onSecondaryAction={handleLogout}
      />
    );
  }

  if (
    user.mustChangePassword ||
    (user.emailVerificationRequired && !user.emailVerified) ||
    user.requiresProfileCompletion
  ) {
    return <SessionLoading message="Redirecting to required account setup..." />;
  }

  if (isStudentRole(user.primaryRole)) {
    return (
      <StudentDashboard
        onSectionPathChange={(targetPath) => {
          if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
            window.history.pushState({}, '', targetPath);
          }
        }}
        onSwitchPortal={
          onSwitchPortal ? (role: string) => onSwitchPortal(role as PortalRole) : undefined
        }
        onLogout={handleLogout}
      />
    );
  }

  // Every staff/admin role is routed through StaffPortal -> StaffLayout -> StaffDashboardRouter
  // using server-issued permissions rather than showing the Admin dashboard to all staff.
  return (
    <StaffPortal
      onSwitchPortal={onSwitchPortal}
      onOpenActivationPage={onOpenActivationPage}
      onOpenPublicPreview={onOpenPublicPreview}
      onSignIn={() => navigate('/portal/login')}
      onLogout={handleLogout}
    />
  );
}
