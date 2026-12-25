import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createStudentReferralCode,
  normalizeStudentReferralCode,
  isStudentReferralCodeFormatValid,
  createReferralVisitorHash,
  isAdmittedReferralStatus,
  sanitizeLandingPath,
  isSelfReferralCandidate,
} from '../server/modules/referrals/student-referrals.policy.ts';
import { computeAmbassadorTier } from '../server/modules/referrals/ambassador-levels.service.ts';
import {
  REFERRAL_PERMISSIONS,
  REFERRAL_ROLE_DEFAULTS,
  hasReferralPermission,
} from '../server/modules/referrals/referrals.permissions.ts';
import {
  hashValue,
  normalizeCode,
  safeText,
} from '../server/modules/referrals/referrals.security.ts';

test('student referral codes follow safe HTC + 7 unambiguous uppercase char format', () => {
  for (let i = 0; i < 20; i += 1) {
    const code = createStudentReferralCode();
    assert.match(code, /^HTC[A-HJ-NP-Z2-9]{7}$/);
    assert.equal(isStudentReferralCodeFormatValid(code), true);
  }
  assert.equal(normalizeStudentReferralCode('  htcabcdefg  '), 'HTCABCDEFG');
  assert.equal(isStudentReferralCodeFormatValid('HTC0000000'), false);
  assert.equal(isStudentReferralCodeFormatValid('HTCIIIIIII'), false);
  assert.equal(isStudentReferralCodeFormatValid('BADCODE'), false);
});

test('referral visitor hash is deterministic and separates day/code/ip', () => {
  const secret = 'unit-test-secret';
  const a = createReferralVisitorHash('1.2.3.4', 'Mozilla/5.0', '2026-12-23', 'HTCABCDEFG', secret);
  const b = createReferralVisitorHash('1.2.3.4', 'Mozilla/5.0', '2026-12-23', 'HTCABCDEFG', secret);
  const c = createReferralVisitorHash('1.2.3.4', 'Mozilla/5.0', '2026-12-24', 'HTCABCDEFG', secret);
  const d = createReferralVisitorHash('5.6.7.8', 'Mozilla/5.0', '2026-12-23', 'HTCABCDEFG', secret);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.notEqual(a, d);
  assert.equal(a.length, 64);
});

test('sanitizeLandingPath allows only approved internal routes', () => {
  assert.equal(sanitizeLandingPath('/refer?ref=HTCABCDEFG'), '/refer');
  assert.equal(sanitizeLandingPath('/join?ref=HTCABCDEFG'), '/join');
  assert.equal(sanitizeLandingPath('/enquire?ref=HTCABCDEFG'), '/enquire');
  assert.equal(sanitizeLandingPath('/apply'), '/apply');
  assert.equal(sanitizeLandingPath('https://evil.example'), '/refer');
  assert.equal(sanitizeLandingPath('//evil.example/refer'), '/refer');
  assert.equal(sanitizeLandingPath('/javascript:alert(1)'), '/refer');
  assert.equal(sanitizeLandingPath('/unknown'), '/refer');
});

test('self-referral detection and admitted status classification', () => {
  assert.equal(
    isSelfReferralCandidate(
      { email: 'Student@Example.com', registrationNumber: 'HTC/STU/001' },
      { email: 'student@example.com', nationalIdOrIndex: '123456' }
    ),
    true
  );
  assert.equal(
    isSelfReferralCandidate(
      { email: 'a@example.com', registrationNumber: 'HTC/STU/001' },
      { email: 'b@example.com', nationalIdOrIndex: 'htc/stu/001' }
    ),
    true
  );
  assert.equal(
    isSelfReferralCandidate(
      { email: 'a@example.com', registrationNumber: 'HTC/STU/001' },
      { email: 'friend@example.com', nationalIdOrIndex: '234567' }
    ),
    false
  );
  assert.equal(isAdmittedReferralStatus('REGISTERED'), true);
  assert.equal(isAdmittedReferralStatus('OFFER_ACCEPTED'), true);
  assert.equal(isAdmittedReferralStatus('SUBMITTED'), false);
  assert.equal(isAdmittedReferralStatus('REJECTED'), false);
});

test('ambassador tiers strictly follow verified enrolment thresholds', () => {
  assert.equal(computeAmbassadorTier(0).code, 'STARTER');
  assert.equal(computeAmbassadorTier(2).code, 'STARTER');
  assert.equal(computeAmbassadorTier(2).remainingForNext, 1);
  assert.equal(computeAmbassadorTier(3).code, 'BRONZE');
  assert.equal(computeAmbassadorTier(5).code, 'SILVER');
  assert.equal(computeAmbassadorTier(10).code, 'GOLD');
  assert.equal(computeAmbassadorTier(20).code, 'PLATINUM');
  assert.equal(computeAmbassadorTier(25).progressPercent, 100);
});

test('Refer & Grow UI components avoid forbidden anti-patterns and cash reward promises', () => {
  const files = [
    'src/website/pages/ReferAndGrow.tsx',
    'src/modules/admissions/StudentReferralAdminPanel.tsx',
    'src/modules/student/StudentReferralWidget.tsx',
    'src/modules/student/admissions/ApplyAdmissionsHub.tsx',
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.equal(/\bwindow\.open\s*\(/.test(content), false, `${rel} must not use window.open`);
    assert.equal(/\balert\s*\(/.test(content), false, `${rel} must not use alert()`);
    assert.equal(/style=\{\{/.test(content), false, `${rel} must not use inline styles`);
    assert.equal(/animate-pulse/.test(content), false, `${rel} must not use animate-pulse`);
    assert.equal(/border-l-4/.test(content), false, `${rel} must not use border-l-4`);
    assert.equal(/cash bonus|earn ksh|paid per referral/i.test(content), false, `${rel} must not promise cash rewards`);
  }
});

test('referral permissions and security helpers enforce safe defaults and normalization', () => {
  assert.equal(
    hasReferralPermission(REFERRAL_ROLE_DEFAULTS.STUDENT, REFERRAL_PERMISSIONS.STUDENT_VIEW_OWN),
    true
  );
  assert.equal(
    hasReferralPermission(REFERRAL_ROLE_DEFAULTS.STUDENT, REFERRAL_PERMISSIONS.ADMIN_SUSPEND),
    false
  );
  assert.equal(
    hasReferralPermission(REFERRAL_ROLE_DEFAULTS.SUPER_ADMIN, REFERRAL_PERMISSIONS.ADMIN_SUSPEND),
    true
  );
  assert.equal(normalizeCode('  htcabcdefg '), 'HTCABCDEFG');
  assert.equal(normalizeCode('bad!'), null);
  assert.equal(safeText('  hello\u0000world  ', 20), 'helloworld');
  assert.equal(hashValue('abc', 'secret').length, 64);
});
