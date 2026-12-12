import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (/\.(css|jpg|jpeg|png|webp|svg|woff|woff2)$/i.test(url)) {
      return { format: 'module', shortCircuit: true, source: 'export default "/mock-asset.jpg";' };
    }
        const cleanUrl = url.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(cleanUrl)) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (cleanUrl.startsWith('file://')) {
      const ext = cleanUrl.split('.').pop()?.toLowerCase() ?? '';
      if (ext === 'ts' || ext === 'tsx' || ext === 'mts' || ext === 'cts') {
        return nextLoad(url, context);
      }
      const source = fs.readFileSync(new URL(cleanUrl), 'utf8');
      const format =
        ext === 'json'
          ? 'json'
          : ext === 'cjs'
            ? 'commonjs'
            : ext === 'mjs' || ext === 'js'
              ? /^\s*(import|export)\s/m.test(source)
                ? 'module'
                : 'commonjs'
              : 'module';
      return { format, shortCircuit: true, source };
    }
    return nextLoad(url, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const { hasPermission, hasAnyPermission, hasAllPermissions } = await import('../src/lib/permissions.ts');
const { STAFF_PORTAL_NAV, filterNavByPermissions } = await import(
  '../src/config/portal-ui-navigation.ts'
);
const { ThemeProvider } = await import('../src/context/ThemeContext.tsx');
const { PortalShellProvider } = await import('../src/context/PortalShellContext.tsx');
const { AuthContext, AuthProvider } = await import('../src/auth/AuthProvider.tsx');
const { AppErrorBoundary } = await import('../src/app/AppErrorBoundary.tsx');
const { PortalShell } = await import('../src/components/PortalShell.tsx');
const { default: UserPortalShell } = await import('../src/components/UserPortalShell.tsx');
const { default: StaffIdentityDrawer } = await import('../src/components/StaffIdentityDrawer.tsx');
const { default: LecturerPortal } = await import('../src/modules/lecturer/LecturerPortal.tsx');
const { getPortalShellConfig } = await import('../src/config/portalShellConfigs.ts');
const { RedesignedStaffDashboard } = await import(
  '../src/modules/staff/components/RedesignedStaffDashboard.tsx'
);
const {
  Button,
  Card,
  PageHeader,
  StatusBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  PermissionDenied,
  DataTable,
  Field,
  Skeleton,
  PortalButton,
  PortalPageHeader,
  PortalCard,
  StatCard,
  PortalAlert,
  PortalToolbar,
  PortalStatus,
  PortalEmptyState,
  PortalTableSkeleton,
} = await import('../src/components/ui/PortalUI.tsx');
const { DashboardLoading, DashboardError, DashboardEmpty } = await import(
  '../src/modules/staff/components/DashboardStates.tsx'
);
const { AccessDenied } = await import('../src/components/portal/AccessDenied.tsx');
const { SessionExpired } = await import('../src/components/portal/SessionExpired.tsx');
const { SessionLoading } = await import('../src/components/portal/SessionLoading.tsx');
const { default: StudentLoginPage } = await import('../src/modules/auth/StudentLoginPage.tsx');
const { default: PortalLoginPage } = await import('../src/modules/auth/PortalLoginPage.tsx');
const { default: ForgotPasswordPage } = await import('../src/modules/auth/ForgotPasswordPage.tsx');
const { default: ResetPasswordPage } = await import('../src/modules/auth/ResetPasswordPage.tsx');
const { default: ActivateAccountPage } = await import(
  '../src/modules/activation/ActivateAccountPage.tsx'
);
const { default: WebsiteHeader } = await import('../src/website/components/WebsiteHeader.tsx');
const { default: WebsiteFooter } = await import('../src/website/components/WebsiteFooter.tsx');
const { default: Home } = await import('../src/website/pages/Home.tsx');
const { default: StudentQuickActionToolbar } = await import(
  '../src/modules/student/components/StudentQuickActionToolbar.tsx'
);
const { default: FinanceCollectionsTrendChart } = await import(
  '../src/modules/finance/components/FinanceCollectionsTrendChart.tsx'
);
const { default: FinancePortal } = await import('../src/modules/finance/FinancePortal.tsx');

function assertCleanMarkup(label: string, html: string): void {
  assert.ok(html.length > 0, `${label}: rendered empty HTML`);
  assert.ok(!html.includes('animate-pulse'), `${label}: found animate-pulse in rendered markup`);
  assert.ok(!html.includes('border-l-4'), `${label}: found border-l-4 in rendered markup`);
  assert.ok(!/style="/i.test(html), `${label}: found inline style="..." attribute in rendered markup`);
}

function noop(): void {}

test('permission helpers enforce strict isolation and wildcard access', () => {
  assert.equal(hasPermission(['students.read'], undefined), true);
  assert.equal(hasPermission(['students.read'], 'students.read'), true);
  assert.equal(hasPermission(['students.read'], 'finance.write'), false);
  assert.equal(hasPermission(['*'], 'finance.write'), true);
  assert.equal(hasPermission([], 'students.read'), false);

  assert.equal(hasAnyPermission(['students.read'], ['finance.write', 'students.read']), true);
  assert.equal(hasAnyPermission(['students.read'], ['finance.write', 'hr.read']), false);
  assert.equal(hasAllPermissions(['students.read', 'finance.read'], ['students.read', 'finance.read']), true);
  assert.equal(hasAllPermissions(['students.read'], ['students.read', 'finance.read']), false);

  const limitedGroups = filterNavByPermissions(STAFF_PORTAL_NAV, ['sis.students.read']);
  const flatPaths = limitedGroups.flatMap((g) => g.items.map((i) => i.path));
  assert.ok(flatPaths.includes('/staff/dashboard'));
  assert.ok(flatPaths.includes('/staff/sis'));
  assert.ok(!flatPaths.includes('/staff/module/finance'));

  const adminGroups = filterNavByPermissions(STAFF_PORTAL_NAV, ['*']);
  const adminPaths = adminGroups.flatMap((g) => g.items.map((i) => i.path));
  assert.ok(adminPaths.includes('/staff/module/finance'));
  assert.ok(adminPaths.includes('/staff/admin/users'));
});

test('AppErrorBoundary, PortalShell, and RedesignedStaffDashboard render clean markup', () => {
  const boundaryHtml = renderToStaticMarkup(
    React.createElement(AppErrorBoundary, null, React.createElement('div', null, 'Healthy workspace'))
  );
  assertCleanMarkup('AppErrorBoundary', boundaryHtml);
  assert.ok(boundaryHtml.includes('Healthy workspace'));

  const shellHtml = renderToStaticMarkup(
    React.createElement(PortalShell, {
      navGroups: STAFF_PORTAL_NAV,
      activePath: '/staff/dashboard',
      onNavigate: noop,
      userName: 'Dr. Grace Wanjiku',
      userRole: 'Academic Registrar',
      permissions: ['*'],
      unreadCount: 3,
      theme: 'light',
      onToggleTheme: noop,
      onSearch: noop,
      onNotifications: noop,
      onProfile: noop,
      onSignOut: noop,
      children: React.createElement(RedesignedStaffDashboard, {
        userName: 'Dr. Grace Wanjiku',
        roleTitle: 'Academic Registrar',
        activeCampus: 'Main Campus',
        permissions: ['*'],
        stats: {
          enrolledStudents: 2450,
          pendingApprovals: 14,
          openTasks: 6,
          feeComplianceRate: '91.4%',
        },
        onNavigate: noop,
      }),
    })
  );
  assertCleanMarkup('PortalShell+RedesignedStaffDashboard', shellHtml);
  assert.ok(shellHtml.includes('HI-TECH COLLEGE'));
  assert.ok(shellHtml.includes('Academic Registrar'));
  assert.ok(shellHtml.includes('2,450'));
});

test('UI primitives, DataTable, Field, and state screens render clean markup', () => {
  type SampleRow = { code: string; name: string };
  const sampleColumns = [
    { key: 'code', header: 'Code', render: (row: SampleRow) => row.code },
    { key: 'name', header: 'Unit Name', render: (row: SampleRow) => row.name },
  ];
  const sampleRows: SampleRow[] = [{ code: 'CS101', name: 'Computer Architecture' }];
  const TypedDataTable = DataTable as React.ComponentType<{
    caption: string;
    columns: typeof sampleColumns;
    rows: SampleRow[];
    rowKey: (row: SampleRow) => string;
  }>;

  const primitivesHtml = renderToStaticMarkup(
    React.createElement(
      'div',
      null,
      React.createElement(Button, { variant: 'primary' }, 'Save'),
      React.createElement(Card, { title: 'Profile', children: 'Details' }),
      React.createElement(PageHeader, {
        title: 'Academic Records',
        breadcrumbs: [{ label: 'Portal' }, { label: 'Records' }],
      }),
      React.createElement(StatusBadge, { status: 'Approved' }),
      React.createElement(EmptyState, { title: 'No entries', description: 'Add a record' }),
      React.createElement(ErrorState, { message: 'Failed to load', onRetry: noop }),
      React.createElement(LoadingState, { title: 'Loading records' }),
      React.createElement(PermissionDenied, { description: 'Restricted module' }),
      React.createElement(Skeleton, { widthClass: 'w-full', heightClass: 'h-4' }),
      React.createElement(PortalButton, null, 'Action'),
      React.createElement(PortalPageHeader, { title: 'Portal Header', description: 'Subheading' }),
      React.createElement(PortalCard, { title: 'Card Title', children: 'Body' }),
      React.createElement(StatCard, { label: 'Students', value: 1200 }),
      React.createElement(PortalAlert, { tone: 'warning', title: 'Notice', description: 'Term opens Monday' }),
      React.createElement(PortalToolbar, { search: '', onSearch: noop, onRefresh: noop }),
      React.createElement(PortalStatus, { status: 'VERIFIED' }),
      React.createElement(PortalEmptyState, { title: 'Empty', description: 'Nothing queued' }),
      React.createElement(PortalTableSkeleton, { rows: 2 }),
      React.createElement(TypedDataTable, {
        caption: 'Registered units',
        columns: sampleColumns,
        rows: sampleRows,
        rowKey: (r) => r.code,
      }),
      React.createElement(Field, {
        label: 'Full Name',
        hint: 'As on national ID',
        required: true,
        children: (props) => React.createElement('input', { ...props, type: 'text', defaultValue: 'Jane Doe' }),
      }),
      React.createElement(DashboardLoading, null),
      React.createElement(DashboardError, { message: 'Timeout', onRetry: noop }),
      React.createElement(DashboardEmpty, { title: 'No tasks', description: 'All caught up' }),
      React.createElement(AccessDenied, { onAction: noop, onSecondaryAction: noop }),
      React.createElement(SessionExpired, { onSignIn: noop, onNavigateHome: noop }),
      React.createElement(SessionLoading, null)
    )
  );
  assertCleanMarkup('UI Primitives & State Screens', primitivesHtml);
  assert.ok(primitivesHtml.includes('role="alert"'));
  assert.ok(primitivesHtml.includes('Computer Architecture'));
  assert.ok(primitivesHtml.includes('Session expired'));
});

test('Auth and Activation pages render clean markup with accessible controls', () => {
  const authHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        AuthProvider,
        null,
        React.createElement(StudentLoginPage, {
          onSuccessRedirect: noop,
          onNavigateForgotPassword: noop,
          onNavigateActivate: noop,
          onNavigateApply: noop,
          onNavigateHome: noop,
        }),
        React.createElement(PortalLoginPage, {
          onSuccessRedirect: noop,
          onNavigateForgotPassword: noop,
          onNavigateActivate: noop,
          onNavigateHome: noop,
        }),
        React.createElement(ForgotPasswordPage, { onBackToLogin: noop }),
        React.createElement(ResetPasswordPage, { initialToken: '', onBackToLogin: noop }),
        React.createElement(ActivateAccountPage, {
          initialToken: '',
          onNavigateToLogin: noop,
          onNavigateHome: noop,
        })
      )
    )
  );
  assertCleanMarkup('Auth & Activation Pages', authHtml);
  assert.ok(authHtml.includes('id="student-reg-number"'));
  assert.ok(authHtml.includes('id="reset-token"'));
  assert.ok(authHtml.includes('id="activation-manual-token"'));
});

test('Public WebsiteHeader, WebsiteFooter, and Home render clean markup without API key UI', () => {
  const siteHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        PortalShellProvider,
        null,
        React.createElement(WebsiteHeader, {
          currentPage: 'home',
          onNavigate: noop,
          onOpenPortalModal: noop,
          onSwitchToERP: noop,
        }),
        React.createElement(Home, {
          onNavigate: noop,
          onSelectCourse: noop,
          onOpenPortalModal: noop,
        }),
        React.createElement(WebsiteFooter, {
          onNavigate: noop,
          onOpenPortalModal: noop,
          onSwitchToERP: noop,
        })
      )
    )
  );
  assertCleanMarkup('Public Website Shell & Home', siteHtml);
  assert.ok(!siteHtml.includes('Google Gemini API Key'));
  assert.ok(siteHtml.includes('HI-TECH'));
});

test('UserPortalShell, StaffIdentityDrawer, and LecturerPortal render authenticated user identity instead of demo fixtures', () => {
  const shellConfig = getPortalShellConfig('registrar');
  const authenticatedUser = {
    id: 'usr-real-901',
    uid: 'uid-real-901',
    fullName: 'Mercy Muthoni Njoroge',
    email: 'mercy.njoroge@hitech.ac.ke',
    registrationNumber: 'HCA/STAFF/2026/901',
    primaryRole: 'REGISTRAR' as const,
    roles: ['REGISTRAR' as const],
    portalType: 'staff' as const,
    accountStatus: 'ACTIVE' as const,
    mustChangePassword: false,
    requiresProfileCompletion: false,
    mfaEnabled: true,
    permissions: ['*'],
    department: 'Directorate of Registry & Senate',
    campus: 'Eldoret Town Campus',
    roleTitle: 'Deputy Academic Registrar',
  };

  const authContextValue = {
    user: authenticatedUser,
    isAuthenticated: true,
    isLoading: false,
    sessionExpired: false,
    error: null,
    refreshSession: async () => authenticatedUser,
    setAuthenticatedUser: noop,
    signOut: async () => {},
    signOutAll: async () => {},
  };

  const authShellHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        AuthContext.Provider,
        { value: authContextValue },
        React.createElement(PortalShellProvider, {
          currentRole: 'registrar',
          children: React.createElement(UserPortalShell, {
            config: shellConfig,
            onSwitchPortal: noop,
            onLogout: noop,
            children: React.createElement('div', null, 'Authenticated Registry View'),
          }),
        })
      )
    )
  );
  assertCleanMarkup('UserPortalShell Authenticated', authShellHtml);
  assert.ok(authShellHtml.includes('Mercy Muthoni Njoroge'));
  assert.ok(authShellHtml.includes('HCA/STAFF/2026/901'));
  assert.ok(authShellHtml.includes('Deputy Academic Registrar'));
  assert.ok(authShellHtml.includes('Directorate of Registry &amp; Senate'));
  assert.ok(authShellHtml.includes('Eldoret Town Campus'));
  assert.ok(!authShellHtml.includes('Dr. Kiprop Chemweno'));
  assert.ok(!authShellHtml.includes('HCA/STAFF/2026/001'));

  const unauthShellHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(PortalShellProvider, {
        currentRole: 'registrar',
        children: React.createElement(UserPortalShell, {
          config: shellConfig,
          onSwitchPortal: noop,
          onLogout: noop,
          children: React.createElement('div', null, 'Fallback Shell View'),
        }),
      })
    )
  );
  assertCleanMarkup('UserPortalShell Unauthenticated Fallback', unauthShellHtml);
  assert.ok(unauthShellHtml.includes('Signed-in user'));
  assert.ok(unauthShellHtml.includes('Registration number not assigned'));
  assert.ok(!unauthShellHtml.includes('Dr. Kiprop Chemweno'));
  assert.ok(!unauthShellHtml.includes('HCA/STAFF/2026/001'));

  const drawerHtml = renderToStaticMarkup(
    React.createElement(
      AuthContext.Provider,
      { value: authContextValue },
      React.createElement(StaffIdentityDrawer, {
        isOpen: true,
        onClose: noop,
        currentRole: 'registrar',
        onSwitchPortal: noop,
        onLogout: noop,
      })
    )
  );
  assertCleanMarkup('StaffIdentityDrawer Authenticated', drawerHtml);
  assert.ok(drawerHtml.includes('Mercy Muthoni Njoroge'));
  assert.ok(drawerHtml.includes('HCA/STAFF/2026/901'));

  const lecturerHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        AuthContext.Provider,
        { value: authContextValue },
        React.createElement(PortalShellProvider, {
          currentRole: 'lecturer',
          children: React.createElement(LecturerPortal, {
            onLogout: noop,
            onSwitchPortal: noop,
          }),
        })
      )
    )
  );
  assertCleanMarkup('LecturerPortal Authenticated', lecturerHtml);
  assert.ok(lecturerHtml.includes('Mercy Muthoni Njoroge'));
  assert.ok(lecturerHtml.includes('HCA/STAFF/2026/901'));
  assert.ok(!lecturerHtml.includes('Dr. Otieno'));
});

test('StudentQuickActionToolbar renders clean operational actions for fee statement download and registration verification', () => {
  const toolbarHtml = renderToStaticMarkup(
    React.createElement(StudentQuickActionToolbar, {
      studentId: 'sis-stu-100',
      registrationNumber: 'HCA/STU/2026/0100',
      feeBalance: 14500,
      onNavigate: noop,
      onNotify: noop,
    })
  );
  assertCleanMarkup('StudentQuickActionToolbar', toolbarHtml);
  assert.ok(toolbarHtml.includes('role="toolbar"'));
  assert.ok(toolbarHtml.includes('Download Fee Statement'));
  assert.ok(toolbarHtml.includes('Verify Course Registration'));
  assert.ok(toolbarHtml.includes('Fee Ledger &amp; Invoices'));
  assert.ok(toolbarHtml.includes('Pay Fees'));
  assert.ok(toolbarHtml.includes('Exam Permit'));
  assert.ok(toolbarHtml.includes('Student ID'));
  assert.ok(toolbarHtml.includes('HCA/STU/2026/0100'));
});

test('FinanceCollectionsTrendChart and FinancePortal render clean SSR markup with PDF ledger export and trend analytics', () => {
  const chartHtml = renderToStaticMarkup(
    React.createElement(FinanceCollectionsTrendChart, {
      series: [
        {
          monthKey: '2026-10',
          monthLabel: 'Oct 2026',
          billed: 90000,
          collected: 35000,
          outstanding: 55000,
          paymentsCount: 2,
          chargesCount: 3,
        },
        {
          monthKey: '2026-11',
          monthLabel: 'Nov 2026',
          billed: 0,
          collected: 25000,
          outstanding: 30000,
          paymentsCount: 1,
          chargesCount: 0,
        },
      ],
    })
  );
  assertCleanMarkup('FinanceCollectionsTrendChart', chartHtml);
  assert.ok(chartHtml.includes('Oct 2026'));
  assert.ok(chartHtml.includes('Nov 2026'));
  assert.ok(chartHtml.includes('KES 60,000'));
  assert.ok(chartHtml.includes('KES 30,000'));

  const financePortalHtml = renderToStaticMarkup(React.createElement(FinancePortal, {}));
  assertCleanMarkup('FinancePortal Ledger & Trends', financePortalHtml);
  assert.ok(financePortalHtml.includes('Export Itemized Ledger PDF'));
  assert.ok(financePortalHtml.includes('Monthly Fee Collection Trends'));
  assert.ok(financePortalHtml.includes('Itemized Student Fee Ledgers'));
});


