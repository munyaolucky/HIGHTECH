import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCAN = ['src/website', 'src/modules/auth', 'src/components/GlobalPortalSwitcherModal.tsx'];
const FORBIDDEN = [
  'Amina Wanjiku', 'Launch Demo', 'Preview Mode', 'Quick Persona', 'Demo Student',
  'HCA-SIG-9A41C7E2', 'HTC-2026-8419-Y7', 'Dr. Peter Otieno', 'CPA Beatrice',
];

function files(target: string): string[] {
  const full = path.join(ROOT, target);
  if (fs.statSync(full).isFile()) return [full];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(target, e.name)) : /\.(tsx?|ts)$/.test(e.name) ? [path.join(full, e.name)] : [],
  );
}

test('public website, login pages and portal switcher contain no demo personas or sample codes', () => {
  const offenders: string[] = [];
  for (const file of SCAN.flatMap(files)) {
    const text = fs.readFileSync(file, 'utf8');
    for (const token of FORBIDDEN) if (text.includes(token)) offenders.push(`${path.relative(ROOT, file)}: ${token}`);
  }
  assert.deepEqual(offenders, []);
});

test('website pages no longer import the static course or news catalogues', () => {
  const offenders: string[] = [];
  for (const file of files('src/website')) {
    if (file.endsWith('publicData.ts')) continue; // the only allowed bridge: descriptive copy, never fees
    const text = fs.readFileSync(file, 'utf8');
    if (/import\s*\{[^}]*(COURSES_CATALOGUE|NEWS_AND_EVENTS)[^}]*\}\s*from\s*['"][^'"]*data\/college['"]/.test(text)) offenders.push(path.relative(ROOT, file));
  }
  assert.deepEqual(offenders, []);
});

test('sign-in panel only talks to the authentication API and has no preview shortcut', () => {
  const text = fs.readFileSync(path.join(ROOT, 'src/website/components/PortalAccessModal.tsx'), 'utf8');
  const urls = [...text.matchAll(/fetch\(\s*["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
  assert.deepEqual(urls, ['/api/auth/login']);
  assert.equal(/onLaunchStudentDashboard\(\)/.test(text), false);
});
