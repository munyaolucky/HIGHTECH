import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  formatCampusRegistrationNumber,
  parseRegistrationNumber,
} from '../server/modules/admissions/registration-number.service.ts';
import {
  canTransitionRegistrationStatus,
} from '../server/modules/admissions/admissions.validation.ts';
import {
  allocateRegistrationRecord,
  transitionRegistrationStatus,
} from '../server/modules/admissions/registration-lifecycle.service.ts';
import {
  generateStudentInvitationToken,
  hashStudentInvitationToken,
  isInvitationExpired,
  isWellFormedInvitationToken,
  safeCompareTokenHashes,
  validateInvitationExpiryHours,
} from '../server/modules/admissions/student-invitation-token.service.ts';
import {
  isValidKenyanPhone,
  validateDateOfBirth,
  validateStudentProfile,
} from '../server/modules/student-onboarding/student-onboarding.validation.ts';
import { calculateStudentProfileCompletion } from '../server/modules/student-onboarding/student-onboarding-completion.ts';
import { evaluateEnrolmentReadiness } from '../server/modules/student-enrolment/enrolment-readiness.service.ts';
import {
  validateAttendanceSummary,
  validateDashboardFeeSummary,
} from '../server/modules/student-dashboard/student-dashboard.validators.ts';
import { renderStudentPortalInvitationEmail } from '../server/modules/admissions/templates/student-portal-invitation.ts';
import StudentAccountActivation from '../src/modules/admissions/pages/StudentAccountActivation.tsx';
import StudentProfileCompletion from '../src/modules/student-onboarding/StudentProfileCompletion.tsx';
import StudentAdmissionsStatus from '../src/modules/student-onboarding/StudentAdmissionsStatus.tsx';
import RegistrarEnrolmentQueue from '../src/modules/admissions/RegistrarEnrolmentQueue.tsx';

test('campus registration number formatting and parsing support both campus and programme formats', () => {
  const campusReg = formatCampusRegistrationNumber({
    campusCode: 'NRB',
    year: 2027,
    sequence: 42,
  });
  assert.equal(campusReg, 'HIC/NRB/2027/00042');

  const parsedCampus = parseRegistrationNumber(campusReg);
  assert.deepEqual(parsedCampus, {
    institutionCode: 'HIC',
    campusCode: 'NRB',
    programmeCode: null,
    year: 2027,
    sequence: 42,
    raw: 'HIC/NRB/2027/00042',
  });

  const parsedProgramme = parseRegistrationNumber('HIC/2026/ICT/0007');
  assert.deepEqual(parsedProgramme, {
    institutionCode: 'HIC',
    campusCode: null,
    programmeCode: 'ICT',
    year: 2026,
    sequence: 7,
    raw: 'HIC/2026/ICT/0007',
  });

  assert.equal(parseRegistrationNumber('INVALID'), null);
});

test('registration lifecycle transitions enforce ALLOCATED -> PORTAL_PENDING -> PORTAL_ACTIVE -> ENROLLED', async () => {
  assert.equal(canTransitionRegistrationStatus('ALLOCATED', 'ENROLLED'), false);
  assert.equal(canTransitionRegistrationStatus('ALLOCATED', 'PORTAL_PENDING'), true);
  assert.equal(canTransitionRegistrationStatus('PORTAL_PENDING', 'PORTAL_ACTIVE'), true);
  assert.equal(canTransitionRegistrationStatus('PORTAL_ACTIVE', 'ENROLLED'), true);
  assert.equal(canTransitionRegistrationStatus('ENROLLED', 'CANCELLED'), false);

  const appId = `test-app-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const actor = { id: 'staff-1', name: 'Test Officer', role: 'ADMISSIONS_OFFICER' };
  const allocated = await allocateRegistrationRecord({
    applicationId: appId,
    studentName: 'Test Student',
    studentEmail: 'student.test@example.com',
    campusId: 'nairobi-main',
    campusCode: 'NRB',
    programmeId: 'DICT',
    intakeId: 'SEP-2026',
    existingRegistrationNumber: `HIC/NRB/2027/99${Math.floor(Math.random() * 900 + 100)}`,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
  });

  assert.equal(allocated.created, true);
  assert.equal(allocated.record.status, 'ALLOCATED');

  // Calling again is idempotent and returns same record
  const duplicate = await allocateRegistrationRecord({
    applicationId: appId,
    studentName: 'Test Student',
    studentEmail: 'student.test@example.com',
    campusId: 'nairobi-main',
    campusCode: 'NRB',
    programmeId: 'DICT',
    intakeId: 'SEP-2026',
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
  });
  assert.equal(duplicate.created, false);
  assert.equal(duplicate.record.id, allocated.record.id);

  assert.throws(() =>
    transitionRegistrationStatus(allocated.record.id, 'ENROLLED', actor)
  );
});

test('invitation token generation uses SHA-256 hash, timing-safe comparison, and strict expiry bounds', () => {
  assert.equal(validateInvitationExpiryHours(48), 48);
  assert.throws(() => validateInvitationExpiryHours(0));
  assert.throws(() => validateInvitationExpiryHours(200));

  const generated = generateStudentInvitationToken(24);
  assert.equal(isWellFormedInvitationToken(generated.rawToken), true);
  assert.equal(isWellFormedInvitationToken('short'), false);
  assert.equal(hashStudentInvitationToken(generated.rawToken), generated.tokenHash);
  assert.equal(safeCompareTokenHashes(generated.tokenHash, generated.tokenHash), true);
  assert.equal(safeCompareTokenHashes(generated.tokenHash, 'a'.repeat(64)), false);
  assert.equal(isInvitationExpired(generated.expiresAt), false);
  assert.equal(isInvitationExpired('2020-01-01T00:00:00.000Z'), true);

  const mail = renderStudentPortalInvitationEmail({
    studentName: 'Jane <Doe>',
    registrationNumber: 'HIC/NRB/2027/00001',
    programmeName: 'Diploma in ICT',
    activationUrl: 'https://portal.example.com/activate-student?token=abc',
    expiresAtIso: generated.expiresAt,
  });
  assert.ok(mail.html.includes('Jane &lt;Doe&gt;'));
  assert.ok(!mail.html.includes('Jane <Doe>'));
  assert.ok(mail.text.includes('HIGHTECH INTERNATIONAL COLLEGE'));
});

test('student onboarding validation enforces Kenyan phones, DOB bounds, and completion percentage', () => {
  assert.equal(isValidKenyanPhone('0712345678'), true);
  assert.equal(isValidKenyanPhone('+254712345678'), true);
  assert.equal(isValidKenyanPhone('0112345678'), true);
  assert.equal(isValidKenyanPhone('12345'), false);

  assert.equal(validateDateOfBirth('2004-05-12'), null);
  assert.ok(validateDateOfBirth('2999-01-01'));
  assert.ok(validateDateOfBirth('invalid-date'));

  const incomplete = validateStudentProfile({ firstName: 'Amina', phoneNumber: 'bad' });
  assert.equal(incomplete.valid, false);
  assert.ok(incomplete.errors.phoneNumber);

  const fullProfile = {
    firstName: 'Amina',
    lastName: 'Hassan',
    phoneNumber: '0712345678',
    dateOfBirth: '2004-05-12',
    gender: 'FEMALE' as const,
    nationality: 'Kenyan',
    nationalIdOrPassport: '34567890',
    county: 'Nairobi',
    town: 'Westlands',
    postalAddress: 'P.O. Box 123',
    residentialAddress: 'Parklands Road',
    emergencyContactName: 'Fatuma Hassan',
    emergencyContactRelationship: 'Mother',
    emergencyContactPhone: '0722111222',
  };
  const validResult = validateStudentProfile(fullProfile);
  assert.equal(validResult.valid, true);
  assert.equal(validResult.data.phoneNumber, '+254712345678');

  const completion = calculateStudentProfileCompletion(fullProfile);
  assert.equal(completion.percentage, 100);
  assert.equal(completion.isReadyToSubmit, true);
});

test('enrolment readiness blocks missing required documents but ignores missing optional documents', () => {
  const ready = evaluateEnrolmentReadiness({
    registrationStatus: 'PORTAL_ACTIVE',
    profileSubmitted: true,
    admissionsVerified: true,
    hasProgramme: true,
    hasIntake: true,
    documents: [
      { documentType: 'NATIONAL_ID', required: true, status: 'VERIFIED' },
      { documentType: 'PASSPORT_PHOTO', required: true, status: 'VERIFIED' },
      { documentType: 'ACADEMIC_CERTIFICATE', required: true, status: 'VERIFIED' },
      // Optional document deliberately missing / pending
      { documentType: 'MEDICAL_FORM', required: false, status: 'PENDING' },
    ],
  });
  assert.equal(ready.readyForAdmissionsVerification, true);
  assert.equal(ready.readyForRegistrarApproval, true);
  assert.equal(ready.blockers.length, 0);

  const blocked = evaluateEnrolmentReadiness({
    registrationStatus: 'PORTAL_ACTIVE',
    profileSubmitted: true,
    admissionsVerified: false,
    hasProgramme: true,
    hasIntake: true,
    documents: [
      { documentType: 'NATIONAL_ID', required: true, status: 'VERIFIED' },
      { documentType: 'PASSPORT_PHOTO', required: true, status: 'PENDING' },
    ],
  });
  assert.equal(blocked.readyForAdmissionsVerification, false);
  assert.equal(blocked.readyForRegistrarApproval, false);
  assert.ok(blocked.blockers.some((b) => b.code === 'REQUIRED_DOCUMENT_NOT_VERIFIED'));
  assert.ok(blocked.blockers.some((b) => b.code === 'REQUIRED_DOCUMENT_MISSING'));
  assert.ok(blocked.blockers.some((b) => b.code === 'ADMISSIONS_NOT_VERIFIED'));
});

test('dashboard integrity validators catch balance and attendance mismatches', () => {
  assert.equal(
    validateDashboardFeeSummary({ totalBilled: 50000, totalPaid: 32000, balance: 18000, currency: 'KES' }).valid,
    true
  );
  assert.equal(
    validateDashboardFeeSummary({ totalBilled: 50000, totalPaid: 32000, balance: 10000, currency: 'KES' }).valid,
    false
  );
  assert.equal(
    validateAttendanceSummary({ totalSessions: 20, attendedSessions: 18, percentage: 90 }).valid,
    true
  );
  assert.equal(
    validateAttendanceSummary({ totalSessions: 10, attendedSessions: 12, percentage: 120 }).valid,
    false
  );
});

test('new activation, onboarding, status, and queue components render cleanly under SSR', () => {
  const activationHtml = renderToStaticMarkup(
    React.createElement(StudentAccountActivation, { initialToken: '' })
  );
  assert.ok(activationHtml.includes('HIGHTECH INTERNATIONAL COLLEGE'));
  assert.ok(activationHtml.includes('Student Portal Account Activation'));

  const onboardingHtml = renderToStaticMarkup(React.createElement(StudentProfileCompletion));
  assert.ok(onboardingHtml.includes('Loading onboarding profile'));

  const statusHtml = renderToStaticMarkup(React.createElement(StudentAdmissionsStatus));
  assert.ok(statusHtml.includes('Loading admission'));

  const queueHtml = renderToStaticMarkup(
    React.createElement(RegistrarEnrolmentQueue, { mode: 'registrar' })
  );
  assert.ok(queueHtml.includes('Registrar Final Enrolment Approval Queue'));
});
