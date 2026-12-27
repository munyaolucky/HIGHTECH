import { useAuth } from '../../auth/useAuth';
import SessionExpired from '../../components/portal/SessionExpired';
import SessionLoading from '../../components/portal/SessionLoading';
import { STAFF_ACCOUNTS, type StaffRole } from '../../config/staff-navigation';
import type { PortalRole } from '../../types';
import StaffLayout from './StaffLayout';

export default function StaffPortal({
  initialPath = '/staff/dashboard',
  onSwitchPortal,
  onOpenActivationPage,
  onOpenPublicPreview,
  onSignIn,
  onLogout,
}: {
  initialRole?: StaffRole;
  initialPath?: string;
  onSwitchPortal?: (portal: PortalRole) => void;
  onOpenActivationPage?: (token?: string) => void;
  onOpenPublicPreview?: (publicPath: string) => void;
  onSignIn?: () => void;
  onLogout: () => void;
}) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <SessionLoading message="Verifying your HIGHTECH INTERNATIONAL COLLEGE staff session..." />
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <SessionExpired
        message="Your staff session has expired. Please sign in again to continue."
        onSignIn={() => {
          if (onSignIn) {
            onSignIn();
          } else {
            onLogout();
          }
        }}
        onNavigateHome={onLogout}
      />
    );
  }

  const assignedRole = String(user.primaryRole ?? '').toUpperCase();
  const EXTENDED_STAFF_ROLE_BASE: Record<string, StaffRole> = {
    SUPER_ADMIN: 'ADMIN',
    DEPUTY_PRINCIPAL: 'PRINCIPAL',
    ACADEMIC_DEAN: 'REGISTRAR',
    FINANCE_MANAGER: 'FINANCE_OFFICER',
    ACCOUNTANT: 'FINANCE_OFFICER',
    CASHIER: 'FINANCE_OFFICER',
    TRAINER: 'LECTURER',
  };

  const role: StaffRole | 'UNCONFIGURED' =
    STAFF_ACCOUNTS[assignedRole as StaffRole]
      ? (assignedRole as StaffRole)
      : EXTENDED_STAFF_ROLE_BASE[assignedRole] ?? 'UNCONFIGURED';

  return (
    <StaffLayout
      role={role}
      initialPath={initialPath}
      onSwitchPortal={onSwitchPortal}
      onOpenActivationPage={onOpenActivationPage}
      onOpenPublicPreview={onOpenPublicPreview}
      onLogout={onLogout}
    />
  );
}
