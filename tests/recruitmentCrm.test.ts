import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  validatePublicLeadInput,
  validateInteractionInput,
  validateFollowUpInput,
  validateCampaignInput,
  csvSafeCell,
} from '../server/modules/recruitment/recruitment.validation.ts';

test('validatePublicLeadInput strictly requires consentToContact === true', () => {
  const res = validatePublicLeadInput({
    firstName: 'Amina',
    lastName: 'Otieno',
    phone: '+254712345678',
    consentToContact: false,
  });
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.error.statusCode, 400);
});

test('validatePublicLeadInput validates fields and defaults referral source', () => {
  const valid = validatePublicLeadInput({
    firstName: '  Brian ',
    lastName: 'Mwangi',
    email: 'Brian@Example.COM',
    phone: '0712 345 678',
    referralCode: 'htcabcdefg',
    consentToContact: true,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.firstName, 'Brian');
    assert.equal(valid.data.email, 'brian@example.com');
    assert.equal(valid.data.referralCode, 'HTCABCDEFG');
    assert.equal(valid.data.source, 'REFERRAL');
  }

  const badRef = validatePublicLeadInput({
    firstName: 'Brian',
    lastName: 'Mwangi',
    phone: '0712345678',
    referralCode: 'INVALID-CODE',
    consentToContact: true,
  });
  assert.equal(badRef.ok, false);
});

test('validateInteractionInput, validateFollowUpInput, and validateCampaignInput enforce required data', () => {
  assert.equal(validateInteractionInput({ interactionType: 'CALL' }).ok, false);
  assert.equal(
    validateInteractionInput({
      interactionType: 'CALL',
      direction: 'OUTBOUND',
      subject: 'Initial callback',
      outcome: 'INTERESTED',
    }).ok,
    true
  );

  assert.equal(
    validateFollowUpInput({ leadId: 'lead-1', title: 'Call back', dueAt: 'not-a-date' }).ok,
    false
  );
  assert.equal(
    validateFollowUpInput({
      leadId: 'lead-1',
      title: 'Send intake brochure',
      dueAt: '2026-12-28T10:00:00Z',
    }).ok,
    true
  );

  const camp = validateCampaignInput({
    name: 'January Open Day',
    campaignCode: 'jan open 2027',
    source: 'EVENT',
    status: 'ACTIVE',
  });
  assert.equal(camp.ok, true);
  if (camp.ok) assert.equal(camp.data.campaignCode, 'JAN-OPEN-2027');
});

test('csvSafeCell neutralizes spreadsheet formula injection', () => {
  assert.equal(csvSafeCell('=CMD()'), '"\'=CMD()"');
  assert.equal(csvSafeCell('+254712345678'), '"\'+254712345678"');
  assert.equal(csvSafeCell('-100'), '"\'-100"');
  assert.equal(csvSafeCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
  assert.equal(csvSafeCell('He said "hi"'), '"He said ""hi"""');
});

test('Recruitment CRM UI components avoid forbidden anti-patterns', () => {
  const files = [
    'src/website/pages/PublicEnquiryForm.tsx',
    'src/modules/admissions/RecruitmentCentrePanel.tsx',
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.equal(/\bwindow\.open\s*\(/.test(content), false, `${rel} must not use window.open`);
    assert.equal(/\balert\s*\(/.test(content), false, `${rel} must not use alert()`);
    assert.equal(/style=\{\{/.test(content), false, `${rel} must not use inline styles`);
    assert.equal(/animate-pulse/.test(content), false, `${rel} must not use animate-pulse`);
    assert.equal(/border-l-4/.test(content), false, `${rel} must not use border-l-4`);
  }
});
