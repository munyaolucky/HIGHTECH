import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AdmissionMemoryError, createMemoryAdmissionStore, createRequirement, listRequirements,
  parseDocumentId, recordDecision, listDecisions, uploadDocument, verifyDocument,
} from '../server/modules/admissions/admissions.memory.ts';
import type { AdmissionApplicationRecord } from '../server/modules/website/website.types.ts';

const makeApp = (over: Partial<AdmissionApplicationRecord> = {}): AdmissionApplicationRecord => ({
  id: 'app-1', applicationNumber: 'APP/1', applicantName: 'A B', firstName: 'A', lastName: 'B', email: 'a@b.c', phone: '+254700000000',
  nationalIdOrIndex: '1', programmeName: 'Diploma ICT', campusName: 'Nairobi', intakeName: 'Jan', studyMode: 'FULL_TIME', meanGrade: 'C+',
  status: 'UNDER_REVIEW', documents: [{ name: 'National ID Copy', status: 'PENDING' }], submittedAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...over,
});
const actor = { id: 'u1', name: 'Officer', role: 'ADMISSIONS_OFFICER' };
const code = (fn: () => unknown) => { try { fn(); } catch (e) { return (e as AdmissionMemoryError).statusCode; } return 0; };

test('requirements are created, ordered and de-duplicated per programme', () => {
  const store = createMemoryAdmissionStore();
  createRequirement(store, { programmeId: 'p1', requirementType: 'DOCUMENT', requirementName: 'B', displayOrder: 2 });
  createRequirement(store, { programmeId: 'p1', requirementType: 'DOCUMENT', requirementName: 'A', displayOrder: 1 });
  assert.deepEqual(listRequirements(store, 'p1').map((r) => r.requirementName), ['A', 'B']);
  assert.equal(code(() => createRequirement(store, { programmeId: 'p1', requirementType: 'DOCUMENT', requirementName: ' a ' })), 409);
  assert.equal(listRequirements(store, 'p2').length, 0);
});

test('upload adds a PENDING document, rejects bad type/size, and re-upload resets status', () => {
  const apps = [makeApp()];
  const up = uploadDocument(apps, 'app-1', { documentType: 'KCSE Certificate', fileName: 'k.pdf', mimeType: 'application/pdf', fileSizeBytes: 1000 });
  assert.equal(up.id, 'doc-app-1-1');
  assert.equal(code(() => uploadDocument(apps, 'app-1', { documentType: 'x', fileName: 'x.exe', mimeType: 'application/x-msdownload' })), 415);
  assert.equal(code(() => uploadDocument(apps, 'app-1', { documentType: 'x', fileName: 'x.pdf', mimeType: 'application/pdf', fileSizeBytes: 11 * 1024 * 1024 })), 413);
  assert.equal(code(() => uploadDocument(apps, 'missing', { documentType: 'x', fileName: 'x.pdf' })), 404);
  verifyDocument(apps, up.id, { status: 'VERIFIED' }, { id: 'u', name: 'U' });
  uploadDocument(apps, 'app-1', { documentType: 'kcse certificate', fileName: 'k2.pdf', mimeType: 'application/pdf' });
  assert.equal(apps[0].documents[1].status, 'PENDING');
  assert.equal(apps[0].documents.length, 2);
});

test('document ids parse even when the application id contains dashes', () => {
  assert.deepEqual(parseDocumentId('doc-app-2026-001-3'), { applicationId: 'app-2026-001', index: 3 });
  assert.equal(parseDocumentId('nonsense'), null);
});

test('verification requires a reason to reject and updates the application note', () => {
  const apps = [makeApp()];
  assert.equal(code(() => verifyDocument(apps, 'doc-app-1-0', { status: 'REJECTED' }, { id: 'u', name: 'U' })), 400);
  const r = verifyDocument(apps, 'doc-app-1-0', { status: 'REJECTED', rejectionReason: 'Blurry' }, { id: 'u', name: 'U' });
  assert.equal(r.rejectionReason, 'Blurry');
  assert.equal(apps[0].documents[0].status, 'MISSING');
  assert.ok(apps[0].missingDocumentsNote?.includes('Blurry'));
  verifyDocument(apps, 'doc-app-1-0', { status: 'VERIFIED' }, { id: 'u', name: 'U' });
  assert.equal(apps[0].missingDocumentsNote, null);
  assert.equal(code(() => verifyDocument(apps, 'doc-app-1-9', { status: 'VERIFIED' }, { id: 'u', name: 'U' })), 404);
});

test('decisions update status, history and are listed newest first', () => {
  const store = createMemoryAdmissionStore();
  const apps = [makeApp()];
  recordDecision(store, apps, 'app-1', { decision: 'CONDITIONAL', conditions: 'Bring KCSE' }, actor);
  assert.equal(apps[0].status, 'DOCUMENTS_REQUIRED');
  recordDecision(store, apps, 'app-1', { decision: 'APPROVED' }, actor);
  assert.equal(apps[0].status, 'APPROVED');
  assert.equal(apps[0].approvedByName, 'Officer');
  assert.equal(apps[0].reviewHistory?.length, 2);
  assert.equal(listDecisions(store, 'app-1')[0].decision, 'APPROVED');
});

test('rejection needs a reason; registered applications are locked; invalid types fail', () => {
  const store = createMemoryAdmissionStore();
  const apps = [makeApp(), makeApp({ id: 'app-2', status: 'REGISTERED' })];
  assert.equal(code(() => recordDecision(store, apps, 'app-1', { decision: 'REJECTED' }, actor)), 400);
  recordDecision(store, apps, 'app-1', { decision: 'REJECTED', reason: 'Grade below minimum' }, actor);
  assert.equal(apps[0].rejectionReason, 'Grade below minimum');
  assert.equal(code(() => recordDecision(store, apps, 'app-2', { decision: 'APPROVED' }, actor)), 409);
  assert.equal(code(() => recordDecision(store, apps, 'app-1', { decision: 'MAYBE' as never }, actor)), 400);
});
