import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BookOpen, Calendar, CreditCard, Home, ShieldCheck, Users } from 'lucide-react';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return {
        url: 'data:text/javascript,' + encodeURIComponent('export default "/mock-asset.png";'),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const ROOT = path.resolve(import.meta.dirname, '..');

const {
  PortalPageContainer,
  PortalPageHeader,
  PortalSection,
  PortalStatCard,
  PortalActionButton,
  PortalStatusBadge,
  PortalEmptyState,
  PortalErrorState,
  PortalLoadingState,
  PortalBreadcrumbs,
  PortalSearchToolbar,
  PortalFilterBar,
  PortalTabs,
  PortalResponsiveTable,
  PortalConfirmDialog,
  PortalMobileBottomNav,
} = await import('../src/components/portal/index.ts');
const { PWAInstallButton } = await import('../src/components/pwa/PWAInstallButton.tsx');
const { OfflineIndicator } = await import('../src/components/pwa/OfflineIndicator.tsx');

function assertCleanMarkup(label: string, html: string): void {
  assert.ok(html.length > 0, `${label}: rendered empty HTML`);
  assert.ok(!html.includes('animate-pulse'), `${label}: found animate-pulse`);
  assert.ok(!html.includes('border-l-4'), `${label}: found border-l-4`);
  assert.ok(!html.includes('border-l-2'), `${label}: found border-l-2`);
  assert.ok(!/style="/i.test(html), `${label}: found inline style="..."`);
  assert.ok(!/<button\b[^>]*>(?:(?!<\/button>).)*<button\b/is.test(html), `${label}: found nested <button>`);
}

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const sig = buf.subarray(0, 8);
  assert.deepEqual(
    [...sig],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    `${path.basename(filePath)} must be a valid PNG`
  );
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function noop(): void {}

test('all new shared portal primitives render clean, accessible SSR markup', () => {
  const html = renderToStaticMarkup(
    React.createElement(PortalPageContainer, {
      width: 'wide',
      children: [
        React.createElement(PortalBreadcrumbs, {
          key: 'bc',
          items: [
            { label: 'Academics', href: '/portal/academics' },
            { label: 'Transcripts' },
          ],
          onNavigate: noop,
        }),
        React.createElement(PortalPageHeader, {
          key: 'ph',
          eyebrow: 'Academic Registry',
          title: 'Academic Records',
          description: 'View official semester records and downloads.',
          backAction: noop,
          actions: React.createElement(PortalActionButton, {
            variant: 'primary',
            children: 'Export',
          }),
        }),
        React.createElement(PortalStatCard, {
          key: 'sc',
          label: 'Enrolled Units',
          value: 6,
          icon: React.createElement(BookOpen, { size: 18 }),
          tone: 'primary',
          trend: { direction: 'up', value: '+1', label: 'this term' },
          onClick: noop,
        }),
        React.createElement(PortalSection, {
          key: 'ps',
          title: 'Filters',
          description: 'Narrow records by status.',
          children: [
            React.createElement(PortalSearchToolbar, {
              key: 'st',
              value: 'CS101',
              onChange: noop,
              placeholder: 'Search units...',
            }),
            React.createElement(PortalFilterBar, {
              key: 'fb',
              value: 'all',
              onChange: noop,
              options: [
                { value: 'all', label: 'All', count: 12 },
                { value: 'active', label: 'Active', count: 9 },
              ],
            }),
          ],
        }),
        React.createElement(PortalStatusBadge, { key: 'b1', status: 'success', children: 'Verified' }),
        React.createElement(PortalStatusBadge, { key: 'b2', status: 'warning', children: 'Pending' }),
        React.createElement(PortalStatusBadge, { key: 'b3', status: 'danger', children: 'Overdue' }),
        React.createElement(PortalLoadingState, { key: 'ls', rows: 3, label: 'Loading timetable...' }),
        React.createElement(PortalEmptyState, { key: 'es', title: 'No records', description: 'Nothing found.' }),
        React.createElement(PortalErrorState, { key: 'err', message: 'Request failed.', onRetry: noop }),
      ],
    })
  );

  assertCleanMarkup('Portal Primitives', html);
  assert.ok(html.includes('aria-label="Breadcrumb"'));
  assert.ok(html.includes('aria-current="page"'));
  assert.ok(html.includes('aria-busy="true"'));
  assert.ok(html.includes('role="alert"'));
  assert.ok(html.includes('tabular-nums'));
  assert.ok(!html.includes('rounded-full'), 'Portal primitives must not render static rounded-full pills');
});

test('PortalTabs enforces permission filtering and ARIA tablist/tab/tabpanel semantics', () => {
  const html = renderToStaticMarkup(
    React.createElement(PortalTabs, {
      canAccess: (perm) => !perm || perm === 'academics.read',
      tabs: [
        {
          id: 'overview',
          label: 'Overview',
          icon: Home,
          content: React.createElement('p', null, 'Overview panel body'),
        },
        {
          id: 'units',
          label: 'Units',
          icon: BookOpen,
          permission: 'academics.read',
          badge: 5,
          content: React.createElement('p', null, 'Units panel body'),
        },
        {
          id: 'finance-admin',
          label: 'Restricted Ledger',
          icon: CreditCard,
          permission: 'finance.admin',
          content: React.createElement('p', null, 'Secret ledger'),
        },
      ],
    })
  );

  assertCleanMarkup('PortalTabs', html);
  assert.ok(html.includes('role="tablist"'));
  assert.ok(html.includes('role="tab"'));
  assert.ok(html.includes('role="tabpanel"'));
  assert.ok(html.includes('aria-selected="true"'));
  assert.ok(html.includes('Overview'));
  assert.ok(html.includes('Units'));
  assert.ok(!html.includes('Restricted Ledger'), 'Permitted filter must exclude unauthorized tab');
});

test('PortalResponsiveTable adds data-label attributes, honors mobileHidden, and renders empty state', () => {
  interface UnitRow {
    code: string;
    title: string;
    lecturer: string;
  }

  const columns = [
    { key: 'code', header: 'Unit Code' },
    { key: 'title', header: 'Course Title' },
    { key: 'lecturer', header: 'Lecturer', mobileHidden: true },
  ];

  const populatedHtml = renderToStaticMarkup(
    React.createElement(PortalResponsiveTable<UnitRow>, {
      caption: 'Registered units',
      columns,
      rows: [{ code: 'DICT 101', title: 'Systems Design', lecturer: 'M. Otieno' }],
      getRowKey: (row) => row.code,
      onRowClick: noop,
    })
  );

  assertCleanMarkup('PortalResponsiveTable populated', populatedHtml);
  assert.ok(populatedHtml.includes('data-label="Unit Code"'));
  assert.ok(populatedHtml.includes('data-label="Course Title"'));
  assert.ok(populatedHtml.includes('ht-mobile-hide'));
  assert.ok(populatedHtml.includes('ht-table--stacked'));

  const emptyHtml = renderToStaticMarkup(
    React.createElement(PortalResponsiveTable<UnitRow>, {
      columns,
      rows: [],
      getRowKey: (row) => row.code,
      emptyTitle: 'No units registered',
      emptyDescription: 'Select units during registration.',
    })
  );

  assertCleanMarkup('PortalResponsiveTable empty', emptyHtml);
  assert.ok(emptyHtml.includes('No units registered'));
});

test('PortalConfirmDialog toggles cleanly between closed and open alertdialog markup', () => {
  const closedHtml = renderToStaticMarkup(
    React.createElement(PortalConfirmDialog, {
      open: false,
      title: 'Delete draft',
      message: 'This action cannot be undone.',
      onConfirm: noop,
      onCancel: noop,
    })
  );
  assert.equal(closedHtml, '');

  const openHtml = renderToStaticMarkup(
    React.createElement(PortalConfirmDialog, {
      open: true,
      title: 'Delete draft',
      message: 'This action cannot be undone.',
      destructive: true,
      onConfirm: noop,
      onCancel: noop,
    })
  );
  assertCleanMarkup('PortalConfirmDialog open', openHtml);
  assert.ok(openHtml.includes('role="alertdialog"'));
  assert.ok(openHtml.includes('aria-modal="true"'));
  assert.ok(openHtml.includes('Delete draft'));
});

test('PortalMobileBottomNav caps primary destinations at 4 when More is present', () => {
  const html = renderToStaticMarkup(
    React.createElement(PortalMobileBottomNav, {
      items: [
        { id: '1', label: 'Home', icon: Home, active: true, onSelect: noop },
        { id: '2', label: 'Units', icon: BookOpen, onSelect: noop },
        { id: '3', label: 'Calendar', icon: Calendar, onSelect: noop },
        { id: '4', label: 'Fees', icon: CreditCard, onSelect: noop },
        { id: '5', label: 'People', icon: Users, onSelect: noop },
        { id: '6', label: 'Security', icon: ShieldCheck, onSelect: noop },
      ],
      onOpenMore: noop,
    })
  );

  assertCleanMarkup('PortalMobileBottomNav', html);
  const buttonMatches = html.match(/<button\b/g) ?? [];
  assert.equal(buttonMatches.length, 5, 'Should render 4 primary items plus 1 More button');
  assert.ok(html.includes('aria-current="page"'));
  assert.ok(html.includes('More'));
});

test('PWA components render safely on server without throwing', () => {
  const installHtml = renderToStaticMarkup(React.createElement(PWAInstallButton));
  assert.equal(installHtml, '', 'Install button stays hidden when browser prompt is unavailable');

  const offlineHtml = renderToStaticMarkup(React.createElement(OfflineIndicator));
  assert.equal(offlineHtml, '', 'Offline indicator stays hidden when online');
});

test('PWA icons exist with valid PNG dimensions and vite.config.ts protects /api routes', () => {
  const expected: Array<[string, number, number]> = [
    ['public/apple-touch-icon.png', 180, 180],
    ['public/pwa-192x192.png', 192, 192],
    ['public/pwa-512x512.png', 512, 512],
    ['public/pwa-maskable-512x512.png', 512, 512],
  ];

  for (const [relPath, width, height] of expected) {
    const abs = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(abs), `Missing PWA icon: ${relPath}`);
    assert.deepEqual(readPngDimensions(abs), { width, height }, `Wrong dimensions for ${relPath}`);
  }

  const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
  assert.ok(viteConfig.includes("VitePWA("));
  assert.ok(viteConfig.includes("short_name: 'HIGHTECH'"));
  assert.ok(viteConfig.includes("display: 'standalone'"));
  assert.ok(viteConfig.includes("purpose: 'any'"));
  assert.ok(viteConfig.includes("purpose: 'maskable'"));
  assert.ok(!viteConfig.includes("any maskable"), 'Must keep any and maskable purposes separate');
  assert.ok(viteConfig.includes('navigateFallbackDenylist'));
  assert.ok(viteConfig.includes("handler: 'NetworkOnly'"));
  assert.ok(viteConfig.includes('globIgnores'));

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('viewport-fit=cover'));
  assert.ok(indexHtml.includes('name="theme-color"'));
  assert.ok(indexHtml.includes('href="/apple-touch-icon.png"'));
});
