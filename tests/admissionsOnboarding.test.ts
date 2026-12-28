import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const savedEnv = {
  CLOUD_SQL_CONNECTION_NAME: process.env.CLOUD_SQL_CONNECTION_NAME,
  SQL_HOST: process.env.SQL_HOST,
};
delete process.env.CLOUD_SQL_CONNECTION_NAME;
delete process.env.SQL_HOST;

const dbFilePath = path.resolve(process.cwd(), '.data', 'hitech-portal-db.json');
let hadDbFileBefore = false;
let dbFileBackup = '';

before(() => {
  hadDbFileBefore = fs.existsSync(dbFilePath);
  if (hadDbFileBefore) {
    dbFileBackup = fs.readFileSync(dbFilePath, 'utf8');
  }
});

after(() => {
  if (hadDbFileBefore) {
    fs.writeFileSync(dbFilePath, dbFileBackup, 'utf8');
  } else if (fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
  if (savedEnv.CLOUD_SQL_CONNECTION_NAME !== undefined) {
    process.env.CLOUD_SQL_CONNECTION_NAME = savedEnv.CLOUD_SQL_CONNECTION_NAME;
  }
  if (savedEnv.SQL_HOST !== undefined) {
    process.env.SQL_HOST = savedEnv.SQL_HOST;
  }
});

const {
  createApplicationNumber,
  generateRegistrationNumber,
  inferProgrammeCode,
  normalizeProgrammeCode,
} = await import('../server/modules/admissions/registration-number.service.ts');
const {
  signDownloadToken,
  validateAndScanUpload,
  verifyDownloadToken,
} = await import('../server/modules/documents/documents.storage.ts');
const { default: StudentAdmissionDocuments } = await import(
  '../src/modules/student/components/StudentAdmissionDocuments.tsx'
);
const { default: AdmissionsVerificationPanel } = await import(
  '../src/modules/admissions/AdmissionsVerificationPanel.tsx'
);
const { default: AdmissionNotificationList } = await import(
  '../src/modules/admissions/components/AdmissionNotificationList.tsx'
);
const { default: AdmissionsOnboardingDashboard } = await import(
  '../src/modules/admissions/AdmissionsOnboardingDashboard.tsx'
);
const {
  assertDocumentCanBeReplaced,
  assertDocumentCanBeReviewed,
  buildOnboardingDashboardResponse,
  normalizeReviewDecisionInput,
} = await import('../server/modules/admissions/onboarding.routes.ts');
const {
  buildAdmissionReviewNotificationCopy,
  notifyAdmissionDocumentReview,
} = await import('../server/modules/admissions/admission-notifications.service.ts');

test('inferProgrammeCode and normalizeProgrammeCode resolve official HIGHTECH programme codes', () => {
  assert.equal(inferProgrammeCode('Diploma in Information Communication Technology (DICT)'), 'ICT');
  assert.equal(inferProgrammeCode('Bachelor of Computer Science'), 'CSC');
  assert.equal(inferProgrammeCode('Diploma in Business Management'), 'BUS');
  assert.equal(inferProgrammeCode('Certificate in Human Resource Management'), 'HRM');
  assert.equal(inferProgrammeCode('CPA Foundation'), 'CPA');
  assert.equal(inferProgrammeCode('Diploma in Accountancy'), 'ACC');
  assert.equal(normalizeProgrammeCode(' ict '), 'ICT');
  assert.throws(() => normalizeProgrammeCode('INVALID_CODE'));
});

test('generateRegistrationNumber produces unique permanent HIC/{YEAR}/{CODE}/{SEQ} numbers per programme', async () => {
  const ict1 = await generateRegistrationNumber({ programmeCode: 'ICT', admissionYear: 2027 });
  const ict2 = await generateRegistrationNumber({ programmeName: 'Diploma in ICT', admissionYear: 2027 });
  const bus1 = await generateRegistrationNumber({ programmeName: 'Diploma in Business Management', admissionYear: 2027 });

  assert.match(ict1, /^HIC\/2027\/ICT\/\d{4}$/);
  assert.match(ict2, /^HIC\/2027\/ICT\/\d{4}$/);
  assert.match(bus1, /^HIC\/2027\/BUS\/\d{4}$/);
  assert.notEqual(ict1, ict2);

  const appNo = createApplicationNumber(2027);
  assert.match(appNo, /^APP\/2027\/[A-F0-9]{8}$/);
});

test('onboarding document validation blocks executable/malware/spoofed files and accepts real PDFs', () => {
  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF', 'utf8').toString('base64');
  const okRes = validateAndScanUpload({
    fileName: 'national_id.pdf',
    mimeType: 'application/pdf',
    contentBase64: validPdf,
    maxSizeMb: 10,
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.scanStatus, 'VERIFIED_CLEAN');

  // Double dangerous extension
  const doubleExt = validateAndScanUpload({
    fileName: 'transcript.pdf.exe',
    mimeType: 'application/pdf',
    contentBase64: validPdf,
    maxSizeMb: 10,
    allowedMimeTypes: ['application/pdf'],
  });
  assert.equal(doubleExt.ok, false);
  assert.equal(doubleExt.scanStatus, 'QUARANTINED');

  // Fake PDF magic bytes
  const fakePdf = validateAndScanUpload({
    fileName: 'kcse.pdf',
    mimeType: 'application/pdf',
    contentBase64: Buffer.from('not really a pdf document', 'utf8').toString('base64'),
    maxSizeMb: 10,
    allowedMimeTypes: ['application/pdf'],
  });
  assert.equal(fakePdf.ok, false);
  assert.equal(fakePdf.scanStatus, 'QUARANTINED');

  // EICAR test virus signature inside PDF
  const eicar = validateAndScanUpload({
    fileName: 'infected.pdf',
    mimeType: 'application/pdf',
    contentBase64: Buffer.from(
      '%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
      'utf8'
    ).toString('base64'),
    maxSizeMb: 10,
    allowedMimeTypes: ['application/pdf'],
  });
  assert.equal(eicar.ok, false);
  assert.equal(eicar.scanStatus, 'QUARANTINED');
});

test('CHANGES_REQUESTED allows student correction while final REJECTED and VERIFIED block replacement', () => {
  assert.equal(assertDocumentCanBeReplaced('CHANGES_REQUESTED', 'correction').ok, true);
  assert.equal(assertDocumentCanBeReplaced('CHANGES_REQUESTED', 'upload').ok, true);

  const rejectedCorrection = assertDocumentCanBeReplaced('REJECTED', 'correction');
  assert.equal(rejectedCorrection.ok, false);
  if (!rejectedCorrection.ok) assert.equal(rejectedCorrection.statusCode, 409);

  const rejectedUpload = assertDocumentCanBeReplaced('REJECTED', 'upload');
  assert.equal(rejectedUpload.ok, false);
  if (!rejectedUpload.ok) assert.equal(rejectedUpload.statusCode, 409);

  const verifiedUpload = assertDocumentCanBeReplaced('VERIFIED', 'upload');
  assert.equal(verifiedUpload.ok, false);
  if (!verifiedUpload.ok) assert.equal(verifiedUpload.statusCode, 409);

  const pendingCorrection = assertDocumentCanBeReplaced('PENDING', 'correction');
  assert.equal(pendingCorrection.ok, false);
  if (!pendingCorrection.ok) assert.equal(pendingCorrection.statusCode, 409);
});

test('review guard blocks non-clean files and normalizes Approve, Request Correction, and Final Reject', () => {
  assert.equal(assertDocumentCanBeReviewed('VERIFIED_CLEAN').ok, true);

  const quarantined = assertDocumentCanBeReviewed('QUARANTINED');
  assert.equal(quarantined.ok, false);
  if (!quarantined.ok) assert.equal(quarantined.statusCode, 409);

  assert.equal(normalizeReviewDecisionInput({ action: 'APPROVE' }).status, 'VERIFIED');
  assert.equal(
    normalizeReviewDecisionInput({ action: 'REQUEST_CHANGES', reason: 'Blurry scan' }).status,
    'CHANGES_REQUESTED'
  );
  assert.equal(
    normalizeReviewDecisionInput({ status: 'CHANGES_REQUIRED', comment: 'Cut off edge' }).status,
    'CHANGES_REQUESTED'
  );
  assert.equal(
    normalizeReviewDecisionInput({ action: 'REJECT', reason: 'Invalid forged copy' }).status,
    'REJECTED'
  );
});

test('admission review notifications generate accurate copy and fail gracefully without Postgres', async () => {
  const corr = buildAdmissionReviewNotificationCopy({
    action: 'CHANGES_REQUESTED',
    documentTitle: 'National ID / Passport',
    registrationNumber: 'HIC/2027/ICT/0001',
    comment: 'Upload both front and back pages clearly.',
  });
  assert.equal(corr.priority, 'HIGH');
  assert.ok(corr.title.includes('Correction Required'));
  assert.ok(corr.message.includes('Upload both front and back pages clearly.'));

  const rej = buildAdmissionReviewNotificationCopy({
    action: 'REJECTED',
    documentTitle: 'KCSE Certificate',
    comment: 'Document does not belong to applicant.',
  });
  assert.equal(rej.priority, 'HIGH');
  assert.ok(rej.message.includes('final rejection'));

  const skipped = await notifyAdmissionDocumentReview({
    documentId: 'adoc-test-1',
    documentTitle: 'Passport Photograph',
    action: 'VERIFIED',
  });
  assert.equal(skipped.created, false);
  assert.equal(skipped.skipped, true);
});

test('onboarding dashboard aggregator computes real counts accurately without leaking storage data', () => {
  const now = '2026-12-28T08:00:00.000Z';
  const result = buildOnboardingDashboardResponse([
    {
      id: 'd1',
      source: 'ONBOARDING',
      applicationId: 'a1',
      documentType: 'NATIONAL_ID',
      title: 'National ID / Passport',
      fileName: 'id.pdf',
      studentName: 'Amina Hassan',
      studentRegNo: 'HIC/2027/ICT/0001',
      status: 'PENDING',
      version: 1,
      scanStatus: 'VERIFIED_CLEAN',
      feedback: null,
      uploadedAt: now,
      updatedAt: now,
    },
    {
      id: 'd2',
      source: 'ONBOARDING',
      applicationId: 'a2',
      documentType: 'PASSPORT_PHOTO',
      title: 'Passport Photograph',
      fileName: 'photo.jpg',
      studentName: 'Brian Otieno',
      studentRegNo: 'HIC/2027/BUS/0002',
      status: 'CHANGES_REQUESTED',
      version: 2,
      scanStatus: 'VERIFIED_CLEAN',
      feedback: 'Plain background required.',
      uploadedAt: now,
      updatedAt: now,
    },
    {
      id: 'd3',
      source: 'DMS',
      applicationId: 'a3',
      documentType: 'ADMISSION_LETTER',
      title: 'Admission Letter',
      fileName: 'letter.pdf',
      studentName: 'Carol Wanjiku',
      studentRegNo: 'HIC/2027/ICT/0003',
      status: 'APPROVED',
      version: 1,
      scanStatus: 'VERIFIED_CLEAN',
      feedback: null,
      uploadedAt: now,
      updatedAt: now,
    },
    {
      id: 'd4',
      source: 'ONBOARDING',
      applicationId: 'a4',
      documentType: 'ACADEMIC_CERTIFICATE',
      title: 'KCSE Certificate',
      fileName: 'cert.pdf',
      studentName: 'David Kimani',
      studentRegNo: null,
      status: 'REJECTED',
      version: 1,
      scanStatus: 'QUARANTINED',
      feedback: 'Suspicious file rejected.',
      uploadedAt: now,
      updatedAt: now,
    },
  ]);

  assert.equal(result.summary.total, 4);
  assert.equal(result.summary.awaitingReview, 1);
  assert.equal(result.summary.approved, 1);
  assert.equal(result.summary.correctionsRequired, 1);
  assert.equal(result.summary.rejected, 1);
  assert.equal(result.summary.quarantined, 1);
  assert.equal(result.correctionDocuments.length, 1);
  assert.equal(result.correctionDocuments[0].studentName, 'Brian Otieno');
});

test('signed preview tokens accept valid payloads with version and reject tampered tokens', () => {
  const { token } = signDownloadToken({ docId: 'adoc-123', userId: 'stu-1', version: 2 }, 300);
  const valid = verifyDownloadToken(token);
  assert.ok(valid);
  assert.equal(valid.docId, 'adoc-123');
  assert.equal(valid.version, 2);
  assert.equal(verifyDownloadToken(`${token}x`), null);
  assert.equal(verifyDownloadToken('invalid-token'), null);
});

test('onboarding, verification, notifications, and dashboard components render cleanly via SSR', () => {
  const studentHtml = renderToStaticMarkup(React.createElement(StudentAdmissionDocuments));
  assert.ok(studentHtml.includes('Admission Document Centre'));
  assert.ok(studentHtml.includes('National ID / Passport'));
  assert.ok(studentHtml.includes('Admissions Office Notifications'));

  const officerHtml = renderToStaticMarkup(React.createElement(AdmissionsVerificationPanel));
  assert.ok(officerHtml.includes('In Verification Queue'));
  assert.ok(officerHtml.includes('Correction Requested'));

  const notifHtml = renderToStaticMarkup(React.createElement(AdmissionNotificationList));
  assert.ok(notifHtml.includes('Admissions Office Notifications'));

  const dashHtml = renderToStaticMarkup(React.createElement(AdmissionsOnboardingDashboard));
  assert.ok(dashHtml.includes('Student Onboarding'));
  assert.ok(dashHtml.includes('Students Requiring Corrections'));
  assert.ok(dashHtml.includes('Recently Uploaded Documents'));
});
