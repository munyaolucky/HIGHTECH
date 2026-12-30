import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return {
        url: 'data:text/javascript,' + encodeURIComponent(`export default "/mock-asset.jpg";`),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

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

const { AuthContext } = await import('../src/auth/AuthProvider.tsx');
const { PermissionGate } = await import('../src/auth/PermissionGate.tsx');
const { resolveStaffPermissionsForRole, getUserDashboardPath } = await import(
  '../src/auth/auth-utils.ts'
);
const { ThemeProvider } = await import('../src/context/ThemeContext.tsx');
const { PortalShellProvider } = await import('../src/context/PortalShellContext.tsx');
const { default: PortalAccess } = await import('../src/components/portal/PortalAccess.tsx');
const { default: AuthenticatedDashboard } = await import(
  '../src/modules/portal/AuthenticatedDashboard.tsx'
);
import type { AuthContextValue, PortalUser } from '../src/auth/auth-types.ts';

function assertCleanMarkup(html: string, label: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${label}: unexpected animate-pulse`);
  assert.equal(html.includes('border-l-4'), false, `${label}: unexpected border-l-4`);
  assert.equal(/\sstyle="/i.test(html), false, `${label}: unexpected inline style`);
}

function makeUser(overrides: Partial<PortalUser> = {}): PortalUser {
  return {
    id: 'usr-test-1',
    uid: 'uid-test-1',
    fullName: 'Amina Wanjiru',
    email: 'amina.wanjiru@hitech.ac.ke',
    registrationNumber: 'HCA/STAFF/2026/101',
    primaryRole: 'LECTURER',
    roles: ['LECTURER'],
    portalType: 'staff',
    accountStatus: 'ACTIVE',
    mustChangePassword: false,
    emailVerified: true,
    emailVerificationRequired: false,
    requiresProfileCompletion: false,
    mfaEnabled: false,
    permissions: ['staff.dashboard.view', 'teaching.view'],
    department: 'Computing & IT',
    campus: 'Nairobi Main Campus',
    roleTitle: 'Lecturer',
    ...overrides,
  };
}

function makeAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    sessionExpired: false,
    error: null,
    refreshSession: async () => null,
    setAuthenticatedUser: () => {},
    signOut: async () => {},
    signOutAll: async () => {},
    ...overrides,
  };
}

function renderWithAuth(authValue: AuthContextValue, node: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(PortalShellProvider, { currentRole: 'staff', children: node })
      )
    )
  );
}

test('resolveStaffPermissionsForRole never restores revoked permissions from role defaults', () => {
  assert.deepEqual(resolveStaffPermissionsForRole('ADMIN', []), []);
  assert.deepEqual(resolveStaffPermissionsForRole('ADMIN', undefined), []);
  assert.deepEqual(
    resolveStaffPermissionsForRole('FINANCE_OFFICER', ['staff.dashboard.view', 'staff.dashboard.view', '  ']),
    ['staff.dashboard.view']
  );
});

test('getUserDashboardPath enforces password change, email verification, and profile completion', () => {
  assert.equal(getUserDashboardPath(null), '/portal/login');
  assert.equal(getUserDashboardPath(makeUser({ mustChangePassword: true })), '/portal/change-password');
  assert.equal(
    getUserDashboardPath(makeUser({ emailVerificationRequired: true, emailVerified: false })),
    '/portal/verify-email'
  );
  assert.equal(
    getUserDashboardPath(makeUser({ requiresProfileCompletion: true })),
    '/portal/complete-profile'
  );
  assert.equal(
    getUserDashboardPath(makeUser({ primaryRole: 'STUDENT', portalType: 'student' })),
    '/portal/student'
  );
});

test('PortalAccess enforces loading, error retry, expired, inactive, portalType, and server-issued permissions', () => {
  const loadingHtml = renderWithAuth(
    makeAuthValue({ isLoading: true }),
    React.createElement(PortalAccess, { children: React.createElement('div', null, 'Secret') })
  );
  assert.ok(!loadingHtml.includes('Secret'));
  assertCleanMarkup(loadingHtml, 'PortalAccess loading');

  const errorHtml = renderWithAuth(
    makeAuthValue({ error: 'Session verification timed out.' }),
    React.createElement(PortalAccess, { children: React.createElement('div', null, 'Secret') })
  );
  assert.ok(errorHtml.includes('Unable to verify your session'));
  assert.ok(errorHtml.includes('Try again'));
  assert.ok(!errorHtml.includes('Secret'));
  assertCleanMarkup(errorHtml, 'PortalAccess error');

  const suspendedHtml = renderWithAuth(
    makeAuthValue({
      isAuthenticated: true,
      user: makeUser({ accountStatus: 'SUSPENDED' }),
    }),
    React.createElement(PortalAccess, { children: React.createElement('div', null, 'Secret') })
  );
  assert.ok(suspendedHtml.includes('Portal access unavailable'));
  assert.ok(!suspendedHtml.includes('Secret'));
  assertCleanMarkup(suspendedHtml, 'PortalAccess suspended');

  const wrongPortalHtml = renderWithAuth(
    makeAuthValue({
      isAuthenticated: true,
      user: makeUser({ primaryRole: 'STUDENT', portalType: 'student' }),
    }),
    React.createElement(PortalAccess, {
      portalType: 'staff',
      children: React.createElement('div', null, 'Staff Secret'),
    })
  );
  assert.ok(wrongPortalHtml.includes('Wrong portal area'));
  assert.ok(!wrongPortalHtml.includes('Staff Secret'));
  assertCleanMarkup(wrongPortalHtml, 'PortalAccess wrong portal');

  const deniedPermHtml = renderWithAuth(
    makeAuthValue({
      isAuthenticated: true,
      user: makeUser({ permissions: ['staff.dashboard.view'] }),
    }),
    React.createElement(PortalAccess, {
      portalType: 'staff',
      permission: 'finance.view',
      children: React.createElement('div', null, 'Finance Ledger'),
    })
  );
  assert.ok(deniedPermHtml.includes('Permission required'));
  assert.ok(!deniedPermHtml.includes('Finance Ledger'));
  assertCleanMarkup(deniedPermHtml, 'PortalAccess missing permission');

  const allowedHtml = renderWithAuth(
    makeAuthValue({
      isAuthenticated: true,
      user: makeUser({ permissions: ['staff.dashboard.view', 'finance.view'] }),
    }),
    React.createElement(PortalAccess, {
      portalType: 'staff',
      permission: 'finance.view',
      children: React.createElement('div', null, 'Authorized Finance View'),
    })
  );
  assert.ok(allowedHtml.includes('Authorized Finance View'));
  assertCleanMarkup(allowedHtml, 'PortalAccess allowed');
});

test('PermissionGate hides actions without canonical server permission and shows when granted', () => {
  const gatedHtml = renderWithAuth(
    makeAuthValue({
      isAuthenticated: true,
      user: makeUser({ permissions: ['students.view'] }),
    }),
    React.createElement(
      'div',
      null,
      React.createElement(
        PermissionGate,
        { permission: 'students.view' },
        React.createElement('span', null, 'Students Link')
      ),
      React.createElement(
        PermissionGate,
        { permission: 'finance.view' },
        React.createElement('span', null, 'Finance Link')
      )
    )
  );
  assert.ok(gatedHtml.includes('Students Link'));
  assert.ok(!gatedHtml.includes('Finance Link'));
});

test('AuthenticatedDashboard routes STUDENT to live StudentDashboard and active staff to StaffPortal', () => {
  const loadingHtml = renderWithAuth(
    makeAuthValue({ isLoading: true }),
    React.createElement(AuthenticatedDashboard, {})
  );
  assert.ok(loadingHtml.includes('Loading your secure'));
  assertCleanMarkup(loadingHtml, 'AuthenticatedDashboard loading');

  const inactiveHtml = renderWithAuth(
    makeAuthValue({
      isAuthenticated: true,
      user: makeUser({ accountStatus: 'PENDING_ACTIVATION' }),
    }),
    React.createElement(AuthenticatedDashboard, {})
  );
  assert.ok(inactiveHtml.includes('Account access unavailable'));
  assertCleanMarkup(inactiveHtml, 'AuthenticatedDashboard inactive');

  const studentHtml = renderWithAuth(
    makeAuthValue({
      isAuthenticated: true,
      user: makeUser({
        primaryRole: 'STUDENT',
        roles: ['STUDENT'],
        portalType: 'student',
        registrationNumber: 'HCA/STU/2026/001',
        permissions: ['student.portal.access', 'student.units.register', 'student.results.view'],
      }),
    }),
    React.createElement(AuthenticatedDashboard, {})
  );
  assert.ok(studentHtml.includes('Student Portal'));
  assert.ok(!studentHtml.includes('Admin Portal'));
  assertCleanMarkup(studentHtml, 'AuthenticatedDashboard student');

  const lecturerHtml = renderWithAuth(
    makeAuthValue({
      isAuthenticated: true,
      user: makeUser({
        primaryRole: 'LECTURER',
        roles: ['LECTURER'],
        portalType: 'staff',
        permissions: ['staff.dashboard.view', 'teaching.view'],
      }),
    }),
    React.createElement(AuthenticatedDashboard, {})
  );
  assert.ok(lecturerHtml.includes('HIGHTECH'));
  assert.ok(!lecturerHtml.includes('Admin Portal'));
  assertCleanMarkup(lecturerHtml, 'AuthenticatedDashboard lecturer');
});
