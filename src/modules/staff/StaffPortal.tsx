import { useAuth } from '../../auth/useAuth';
import PortalAccess from '../../components/portal/PortalAccess';
import { STAFF_ACCOUNTS, type StaffRole } from '../../config/staff-navigation';
import type { PortalRole } from '../../types';
import StaffLayout from './StaffLayout';

function StaffPortalWorkspace({
  initialPath,
  onSwitchPortal,
  onOpenActivationPage,
  onOpenPublicPreview,
  onLogout,
}: {
  initialPath: string;
  onSwitchPortal?: (portal: PortalRole) => void;
  onOpenActivationPage?: (token?: string) => void;
  onOpenPublicPreview?: (publicPath: string) => void;
  onLogout: () => void;
}) {
  const { user } = useAuth();
  const assignedRole = String(user?.primaryRole ?? '').toUpperCase();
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
  const handleRedirect = (path: string) => {
    if (path === '/portal/login' && onSignIn) {
      onSignIn();
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.replace(path);
    }
  };

  return (
    <PortalAccess
      portalType="staff"
      loadingMessage="Verifying your HIGHTECH INTERNATIONAL COLLEGE staff session..."
      onRedirect={handleRedirect}
      onNavigateHome={onLogout}
    >
      <StaffPortalWorkspace
        initialPath={initialPath}
        onSwitchPortal={onSwitchPortal}
        onOpenActivationPage={onOpenActivationPage}
        onOpenPublicPreview={onOpenPublicPreview}
        onLogout={onLogout}
      />
    </PortalAccess>
  );
}
