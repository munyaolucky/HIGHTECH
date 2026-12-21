import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  getPortalNavigation,
  isNavigationPathActive,
} from '../src/config/portal-navigation.ts';
import {
  filterNavigation,
  mapUserRoleToPortalRole,
  toShellPortalUser,
} from '../src/config/portal-permissions.ts';
import {
  FormActions,
  FormAlert,
  FormField,
  FormFileUpload,
  FormSection,
  FormSelect,
  FormTextarea,
  matchesAcceptedFileType,
} from '../src/components/forms/index.ts';
import { PortalCommandSearch } from '../src/components/layout/PortalCommandSearch.tsx';
import { PortalShell } from '../src/components/layout/PortalShell.tsx';
import { PortalAccessGuard } from '../src/components/portal/PortalAccessGuard.tsx';
import { PortalRoleLabel } from '../src/components/portal/PortalRoleLabel.tsx';
import StudentProfileForm, {
  validateStudentProfile,
} from '../src/modules/student/StudentProfileForm.tsx';
import type { PortalUser } from '../src/types/portal.ts';

const noop = () => {};

function makeUser(overrides: Partial<PortalUser> = {}): PortalUser {
  return {
    id: 'user-1',
    name: 'Amina Wanjiku',
    email: 'amina@hightechcollege.ac.ke',
    role: 'STUDENT',
    permissions: ['dashboard.view', 'support.view'],
    ...overrides,
  };
}

test('navigation filtering enforces permissions, prunes empty groups, and keeps Super Admin scoped', () => {
  const lecturerNoMarks = makeUser({
    role: 'LECTURER',
    permissions: ['examinations.view'],
  });
  const lecturerMenu = filterNavigation(getPortalNavigation('LECTURER'), lecturerNoMarks);
  assert.equal(
    lecturerMenu.some((item) => item.id === 'examination-management'),
    false,
    'parent group with zero visible children must be hidden'
  );
  assert.equal(
    lecturerMenu.some((item) => item.id === 'attendance'),
    false,
    'permission-gated item must be hidden when permission is absent'
  );

  const superAdmin = makeUser({
    role: 'SUPER_ADMIN',
    permissions: ['settings.manage', 'users.manage', 'roles.manage', 'audit.view'],
  });
  const superAdminMenu = filterNavigation(getPortalNavigation('SUPER_ADMIN'), superAdmin);
  const roleSpecific = superAdminMenu.filter((item) => item.path.startsWith('/platform'));
  assert.equal(roleSpecific.length, 5);
  assert.equal(
    superAdminMenu.some(
      (item) =>
        item.path.includes('finance') ||
        item.path.includes('/hr') ||
        item.path.includes('welfare') ||
        item.path.includes('student')
    ),
    false,
    'Super Admin navigation must not expose confidential college record modules'
  );
});

test('isNavigationPathActive treats /portal dashboard root as exact match', () => {
  const studentNav = getPortalNavigation('STUDENT');
  const dashboard = studentNav.find((item) => item.id === 'dashboard');
  const academics = studentNav.find((item) => item.id === 'my-academics');
  assert.ok(dashboard && academics);

  assert.equal(isNavigationPathActive('/portal', dashboard), true);
  assert.equal(isNavigationPathActive('/portal/academics/units', dashboard), false);
  assert.equal(isNavigationPathActive('/portal/academics/units', academics), true);
});

test('toShellPortalUser maps roles cleanly without fabricating permissions', () => {
  assert.equal(mapUserRoleToPortalRole('FINANCE_OFFICER'), 'FINANCE_OFFICER');
  assert.equal(mapUserRoleToPortalRole('BURSAR'), 'FINANCE_OFFICER');
  assert.equal(mapUserRoleToPortalRole('ACADEMIC_REGISTRAR'), 'REGISTRAR');
  assert.equal(mapUserRoleToPortalRole('UNKNOWN_ROLE'), 'GUEST');

  const adapted = toShellPortalUser({
    id: 'u-42',
    uid: 'u-42',
    fullName: 'Daniel Mwangi',
    email: 'daniel@hightechcollege.ac.ke',
    registrationNumber: 'HCA/STAFF/2026/042',
    primaryRole: 'FINANCE_OFFICER',
    roles: ['FINANCE_OFFICER'],
    portalType: 'staff',
    accountStatus: 'ACTIVE',
    mustChangePassword: false,
    requiresProfileCompletion: false,
    mfaEnabled: true,
    permissions: ['finance.view', '*', 'not.a.real.permission'],
  });

  assert.equal(adapted.role, 'FINANCE_OFFICER');
  assert.deepEqual(adapted.permissions, ['finance.view']);
  assert.equal(adapted.staffNumber, 'HCA/STAFF/2026/042');
  assert.equal(adapted.admissionNumber, undefined);
});

test('PortalShell SSR markup preserves HIGHTECH COLLEGE branding, skips inline styles, and caps unread count', () => {
  const notifications = Array.from({ length: 120 }, (_, i) => ({
    id: `n-${i}`,
    title: `Notice ${i}`,
    message: 'Academic update',
    createdAt: '2026-12-17T08:00:00Z',
    read: false,
    category: 'academic' as const,
  }));

  const html = renderToStaticMarkup(
    React.createElement(PortalShell, {
      user: makeUser(),
      currentPath: '/portal/academics/units',
      notifications,
      pageMeta: {
        title: 'Registered Units',
        breadcrumbs: [{ label: 'Academics', href: '/portal/academics' }, { label: 'Units' }],
      },
      onNavigate: noop,
      onLogout: noop,
      children: React.createElement('div', null, 'Portal body'),
    })
  );

  assert.match(html, /HIGHTECH COLLEGE/);
  assert.doesNotMatch(html, /HI-TECH COLLEGE/i);
  assert.match(html, /Copy_of_Hightech_Graduation_Party_Invitation__Edited__e2aeb36c\.png/);
  assert.match(html, /Skip to main content/);
  assert.match(html, /99\+/);
  assert.match(html, /Registered Units/);
  assert.doesNotMatch(html, /style="/);
  assert.doesNotMatch(html, /animate-pulse/);
  assert.doesNotMatch(html, /border-l-4/);
  assert.doesNotMatch(html, /rounded-full/);
});

test('PortalCommandSearch renders accessible combobox/listbox when open and null when closed', () => {
  const nav = getPortalNavigation('GUEST');
  assert.equal(
    renderToStaticMarkup(
      React.createElement(PortalCommandSearch, {
        open: false,
        navigation: nav,
        onClose: noop,
        onNavigate: noop,
      })
    ),
    ''
  );

  const openHtml = renderToStaticMarkup(
    React.createElement(PortalCommandSearch, {
      open: true,
      navigation: nav,
      onClose: noop,
      onNavigate: noop,
    })
  );
  assert.match(openHtml, /role="dialog"/);
  assert.match(openHtml, /role="combobox"/);
  assert.match(openHtml, /role="listbox"/);
  assert.match(openHtml, /Courses/);
});

test('PortalAccessGuard and PortalRoleLabel enforce access states without pill chrome', () => {
  const guestHtml = renderToStaticMarkup(
    React.createElement(PortalAccessGuard, {
      user: null,
      children: React.createElement('span', null, 'Secret'),
    })
  );
  assert.doesNotMatch(guestHtml, /Secret/);

  const deniedHtml = renderToStaticMarkup(
    React.createElement(PortalAccessGuard, {
      user: makeUser({ permissions: ['dashboard.view'] }),
      requiredPermissions: ['finance.reports.view'],
      children: React.createElement('span', null, 'Secret'),
    })
  );
  assert.doesNotMatch(deniedHtml, /Secret/);
  assert.match(deniedHtml, /Access restricted/);

  const allowedHtml = renderToStaticMarkup(
    React.createElement(PortalAccessGuard, {
      user: makeUser({ role: 'FINANCE_OFFICER', permissions: ['finance.reports.view'] }),
      requiredPermissions: ['finance.reports.view'],
      children: React.createElement('span', null, 'Finance Ledger'),
    })
  );
  assert.match(allowedHtml, /Finance Ledger/);

  const roleHtml = renderToStaticMarkup(
    React.createElement(PortalRoleLabel, { role: 'FINANCE_OFFICER' })
  );
  assert.match(roleHtml, /Finance Officer/);
  assert.doesNotMatch(roleHtml, /rounded-full/);
});

test('Part 21 form components render cleanly and validate file acceptance rules', () => {
  assert.equal(matchesAcceptedFileType({ name: 'transcript.pdf', type: 'application/pdf' }, '.pdf,.png'), true);
  assert.equal(matchesAcceptedFileType({ name: 'photo.JPG', type: 'image/jpeg' }, 'image/*'), true);
  assert.equal(matchesAcceptedFileType({ name: 'script.exe', type: 'application/octet-stream' }, '.pdf,.png'), false);
  assert.equal(matchesAcceptedFileType({ name: 'vector.svg', type: 'image/svg+xml' }, '.pdf,.jpg,.png'), false);

  const html = renderToStaticMarkup(
    React.createElement(FormSection, {
      title: 'Application',
      description: 'Submit supporting records.',
      columns: 2,
      children: [
        React.createElement(FormField, {
          key: 'f1',
          id: 'name',
          name: 'name',
          label: 'Full name',
          value: '',
          required: true,
          error: 'Required field.',
          onChange: noop,
        }),
        React.createElement(FormSelect, {
          key: 'f2',
          id: 'dept',
          name: 'dept',
          label: 'Department',
          value: 'ICT',
          searchable: true,
          options: [{ label: 'ICT', value: 'ICT' }],
          onChange: noop,
        }),
        React.createElement(FormTextarea, {
          key: 'f3',
          id: 'notes',
          name: 'notes',
          label: 'Notes',
          value: 'Hello',
          maxLength: 200,
          onChange: noop,
        }),
        React.createElement(FormAlert, {
          key: 'f4',
          type: 'error',
          title: 'Error',
          message: 'Check inputs.',
        }),
        React.createElement(FormAlert, {
          key: 'f5',
          type: 'success',
          title: 'Saved',
          message: 'Record updated.',
        }),
        React.createElement(FormFileUpload, {
          key: 'f6',
          label: 'ID Copy',
          onFilesSelected: noop,
        }),
        React.createElement(FormActions, {
          key: 'f7',
          onCancel: noop,
          loading: true,
        }),
      ],
    })
  );

  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /role="alert"/);
  assert.match(html, /role="status"/);
  assert.match(html, /5\/200/);
  assert.match(html, /Saving\.\.\./);
  assert.doesNotMatch(html, /style="/);
  assert.doesNotMatch(html, /animate-pulse/);
});

test('StudentProfileForm validates required fields and renders cleanly', () => {
  const emptyErrors = validateStudentProfile({
    firstName: '',
    lastName: '',
    email: 'invalid',
    phone: '123',
    gender: '',
    county: '',
    address: '',
    emergencyContact: '',
  });
  assert.ok(emptyErrors.firstName);
  assert.ok(emptyErrors.lastName);
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.phone);
  assert.ok(emptyErrors.county);
  assert.ok(emptyErrors.emergencyContact);

  const validErrors = validateStudentProfile({
    firstName: 'Amina',
    lastName: 'Wanjiku',
    email: 'amina@hightechcollege.ac.ke',
    phone: '+254 712 345 678',
    gender: 'FEMALE',
    county: 'KAJIADO',
    address: 'P.O. Box 120 Kitengela',
    emergencyContact: 'Grace Wanjiku +254 700 111 222',
  });
  assert.deepEqual(validErrors, {});

  const html = renderToStaticMarkup(
    React.createElement(StudentProfileForm, {
      onSave: async () => {},
    })
  );
  assert.match(html, /Personal information/);
  assert.match(html, /Contact information/);
  assert.match(html, /Save profile/);
  assert.doesNotMatch(html, /style="/);
});

test('server.ts disables Vite 8 dev WebSocket and provides a no-op @vite/client transport when DISABLE_HMR=true', () => {
  const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.match(serverSource, /ws:\s*hmrEnabled\s*\?\s*\{\s*server\s*\}\s*:\s*false/);
  assert.match(serverSource, /app\.get\('\/@vite\/client'/);
  assert.match(serverSource, /async send\(\) \{\}/);
});
