import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return { url: 'data:text/javascript,' + encodeURIComponent(`export default {};`), shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb } = await import('../server/data/store.ts');
const { ROLE_REGISTRATION_PERMISSIONS } = await import(
  '../server/modules/registration/registration.permissions.ts'
);
const { registrationService } = await import(
  '../server/modules/registration/registration.service.ts'
);
const { validateCommentBody } = await import(
  '../server/modules/registration/registration.schemas.ts'
);
const { RegistrationHttpError } = await import(
  '../server/modules/registration/registration.types.ts'
);
const { default: RegistrarQueuePage } = await import(
  '../src/features/registration/pages/RegistrarQueuePage.tsx'
);
const { default: RegistrationReviewPage } = await import(
  '../src/features/registration/pages/RegistrationReviewPage.tsx'
);

import type { AuthenticatedSessionUser } from '../server/middleware/auth.ts';

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

function buildActor(
  role: 'ADMISSIONS_OFFICER' | 'REGISTRAR' | 'LECTURER',
  idOverride?: string
): AuthenticatedSessionUser {
  return {
    id: idOverride ?? `test-${role.toLowerCase()}`,
    employeeNumber: `HCA/TEST/${role}`,
    fullName: `Test ${role}`,
    email: `${role.toLowerCase()}.phase5@hitech.ac.ke`,
    phone: '+254700000111',
    officeLocation: 'Nairobi Main Campus',
    bio: 'Phase 5 automated test actor',
    role,
    roleTitle: role,
    departmentId: 'dept-computing',
    department: 'School of Computing',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: [],
    permissions: [],
    documentPermissions: [],
    registrationPermissions: [...(ROLE_REGISTRATION_PERMISSIONS[role] ?? [])],
    restrictedFrom: [],
  };
}

test('validateCommentBody accepts remarks, comments, and comment aliases with minimum length check', () => {
  assert.deepEqual(validateCommentBody({ remarks: 'Verified ID copy missing' }, true), {
    ok: true,
    data: { comments: 'Verified ID copy missing' },
  });
  assert.deepEqual(validateCommentBody({ comments: 'Please re-upload KCSE slip' }, true), {
    ok: true,
    data: { comments: 'Please re-upload KCSE slip' },
  });
  assert.deepEqual(validateCommentBody({ comment: 'Looks incomplete' }, true), {
    ok: true,
    data: { comments: 'Looks incomplete' },
  });
  assert.equal(validateCommentBody({ remarks: 'no' }, true).ok, false);
  assert.equal(validateCommentBody({}, false).ok, true);
});

test('Phase 5 registration workflow enforces doc verification gate, separation of duties, start-review, return remarks, and idempotent approval', () => {
  const admissions = buildActor('ADMISSIONS_OFFICER', 'usr-admissions-p5');
  const registrar = buildActor('REGISTRAR', 'usr-registrar-p5');
  const lecturer = buildActor('LECTURER', 'usr-lecturer-p5');
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const created = registrationService.createRegistration(admissions, {
    category: 'STUDENT',
    submitImmediately: true,
    fullName: 'Phase Five Applicant',
    email: `p5-${suffix}@example.com`,
    phone: `+254712${String(Math.floor(100000 + Math.random() * 899999))}`,
    identificationType: 'NATIONAL_ID',
    identificationNumber: `99${String(Math.floor(100000 + Math.random() * 899999))}`,
    campusId: 'cmp-nairobi',
    odpcConsentAccepted: true,
    documents: [
      {
        docType: 'National ID',
        fileName: 'national-id.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 24000,
        verified: false,
      },
      {
        docType: 'KCSE Certificate',
        fileName: 'kcse.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 42000,
        verified: false,
      },
    ],
    studentDetails: {
      programme: 'Diploma in Information Communication Technology',
      intake: 'September 2026 Intake',
      studyMode: 'FULL_TIME',
      previousInstitution: 'Nairobi High School',
      previousQualification: 'KCSE Certificate',
      previousGrade: 'C+',
      guardianName: 'Grace Applicant',
      guardianPhone: '+254722111222',
      guardianEmail: '',
      guardianRelationship: 'Parent',
      feeCategory: 'SELF_SPONSORED',
      sponsorshipReference: 'SELF',
    },
  });

  assert.equal(created.status, 'SUBMITTED');

  // Queue includes the submitted student record without leaking sensitive hashes
  const queue = registrationService.getRegistrarQueue(registrar, {
    category: 'STUDENT',
    search: created.email,
  });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].documentsTotal, 2);
  assert.equal(queue[0].documentsVerified, 0);
  assert.equal('identificationNumberHash' in queue[0], false);

  // Lecturer cannot start review or approve
  assert.throws(
    () => registrationService.reviewRegistration(lecturer, created.id, { decision: 'UNDER_REVIEW' }),
    (err: unknown) => err instanceof RegistrationHttpError && err.statusCode === 403
  );

  // Admissions officer cannot approve student registration
  assert.throws(
    () => registrationService.reviewRegistration(admissions, created.id, { decision: 'APPROVED' }),
    (err: unknown) => err instanceof RegistrationHttpError && err.statusCode === 403
  );

  // Registrar cannot self-approve a record created by themselves
  const selfRegistrarRecord = registrationService.createRegistration(registrar, {
    category: 'STUDENT',
    submitImmediately: true,
    fullName: 'Self Created Student',
    email: `self-${suffix}@example.com`,
    phone: `+254713${String(Math.floor(100000 + Math.random() * 899999))}`,
    identificationType: 'NATIONAL_ID',
    identificationNumber: `88${String(Math.floor(100000 + Math.random() * 899999))}`,
    campusId: 'cmp-nairobi',
    odpcConsentAccepted: true,
    studentDetails: {
      programme: 'Certificate in ICT',
      intake: 'September 2026 Intake',
      studyMode: 'FULL_TIME',
      previousInstitution: 'High School',
      previousQualification: 'KCSE',
      previousGrade: 'D+',
      guardianName: 'Guardian',
      guardianPhone: '+254722111333',
      guardianEmail: '',
      guardianRelationship: 'Parent',
      feeCategory: 'SELF_SPONSORED',
      sponsorshipReference: 'SELF',
    },
  });
  assert.throws(
    () => registrationService.reviewRegistration(registrar, selfRegistrarRecord.id, { decision: 'APPROVED' }),
    (err: unknown) => err instanceof RegistrationHttpError && err.statusCode === 403
  );

  // Start review moves SUBMITTED -> UNDER_REVIEW (and is idempotent)
  const reviewing = registrationService.reviewRegistration(registrar, created.id, {
    decision: 'UNDER_REVIEW',
    comment: 'Opened for document verification',
  });
  assert.equal(reviewing.status, 'UNDER_REVIEW');

  const reviewingAgain = registrationService.reviewRegistration(registrar, created.id, {
    decision: 'UNDER_REVIEW',
  });
  assert.equal(reviewingAgain.status, 'UNDER_REVIEW');

  // Return for correction requires remarks >= 5 chars
  assert.throws(
    () =>
      registrationService.reviewRegistration(registrar, created.id, {
        decision: 'CHANGES_REQUESTED',
        comment: 'bad',
      }),
    (err: unknown) => err instanceof RegistrationHttpError && err.statusCode === 400
  );

  // Unverified supporting documents block approval with 409
  assert.throws(
    () => registrationService.reviewRegistration(registrar, created.id, { decision: 'APPROVED' }),
    (err: unknown) => err instanceof RegistrationHttpError && err.statusCode === 409
  );

  // Verify only one doc -> still blocked
  registrationService.verifySupportingDocument(registrar, created.id, 0, true);
  assert.throws(
    () => registrationService.reviewRegistration(registrar, created.id, { decision: 'APPROVED' }),
    (err: unknown) => err instanceof RegistrationHttpError && err.statusCode === 409
  );

  // Verify second doc -> approval succeeds and assigns official number
  registrationService.verifySupportingDocument(registrar, created.id, 1, true);
  const approved = registrationService.reviewRegistration(registrar, created.id, {
    decision: 'APPROVED',
    comment: 'All supporting documents verified.',
  });
  assert.equal(approved.status, 'APPROVED');
  assert.ok(approved.registrationNumber?.startsWith('HCA/STU/'));
  assert.equal(approved.portalAccessStatus, 'INACTIVE');

  const studentCountAfterFirst = getDb().studentAccounts.filter(
    (s) => s.admissionNumber === approved.registrationNumber
  ).length;
  assert.equal(studentCountAfterFirst, 1);

  // Repeated approve call is idempotent: same registration number, no duplicate studentAccounts row
  const approvedRetry = registrationService.reviewRegistration(registrar, created.id, {
    decision: 'APPROVED',
  });
  assert.equal(approvedRetry.registrationNumber, approved.registrationNumber);
  const studentCountAfterRetry = getDb().studentAccounts.filter(
    (s) => s.admissionNumber === approved.registrationNumber
  ).length;
  assert.equal(studentCountAfterRetry, 1);
});

test('RegistrarQueuePage and RegistrationReviewPage render cleanly under SSR with no prohibited patterns', () => {
  const queueHtml = renderToStaticMarkup(
    React.createElement(RegistrarQueuePage, { onSelectRegistration: () => {} })
  );
  assert.ok(queueHtml.includes('Registrar Registration Review Queue'));
  assert.ok(queueHtml.includes('Loading registration review queue'));

  const reviewHtml = renderToStaticMarkup(
    React.createElement(RegistrationReviewPage, {
      registrationId: 'reg-test',
      onBack: () => {},
    })
  );
  assert.ok(reviewHtml.includes('Loading registration record'));

  for (const relPath of [
    'src/features/registration/pages/RegistrarQueuePage.tsx',
    'src/features/registration/pages/RegistrationReviewPage.tsx',
  ]) {
    const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    assert.equal(src.includes('window.confirm'), false, `${relPath} must not use window.confirm`);
    assert.equal(src.includes('window.alert'), false, `${relPath} must not use window.alert`);
    assert.equal(src.includes('react-router-dom'), false, `${relPath} must not import react-router-dom`);
    assert.equal(src.includes('registrar.css'), false, `${relPath} must not import registrar.css`);
  }
});
