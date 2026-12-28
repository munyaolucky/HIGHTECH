import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PortalDatabase } from '../server/data/store.ts';
import {
  maskStudentIdentifier,
  searchSisStudents,
} from '../server/modules/student-information/student-information.search.ts';
import { validateContactUpdatePayload } from '../server/modules/student-information/student-information.validation.ts';
import {
  requestLifecycleTransition,
  reviewLifecycleRequest,
} from '../server/modules/student-information/lifecycle/student-lifecycle.service.ts';
import {
  requestStudentTransfer,
  reviewStudentTransfer,
} from '../server/modules/student-information/transfers/student-transfer.service.ts';
import {
  issueStudentIdCard,
  revokeStudentIdCard,
  verifyStudentIdToken,
} from '../server/modules/student-information/id-cards/student-id-card.service.ts';
import {
  confirmStudentImport,
  previewStudentImport,
} from '../server/modules/student-information/import/student-import.service.ts';
import {
  assertApprovedParentAccess,
  reviewParentLinkRequest,
  submitParentLinkRequest,
} from '../server/modules/parent-portal/parent-portal.service.ts';
import { buildParentDashboard } from '../server/modules/parent-portal/parent-portal.repository.ts';
import {
  DEFAULT_AI_KNOWLEDGE_QUOTA_BYTES,
  ensureAiAssistantSlice,
} from '../server/modules/ai-assistant/ai-assistant.types.ts';
import {
  getKnowledgeQuotaStatus,
  KnowledgeQuotaExceededError,
  updateKnowledgeQuotaBytes,
} from '../server/modules/ai-assistant/knowledge/knowledge-quota.service.ts';
import {
  deleteKnowledgeDocument,
  KnowledgeUploadError,
  updateKnowledgeDocumentStatus,
  uploadKnowledgeDocument,
} from '../server/modules/ai-assistant/knowledge/knowledge-upload.service.ts';
import { searchPublishedKnowledge } from '../server/modules/ai-assistant/knowledge/knowledge-search.service.ts';
import { generateAssistantReply } from '../server/modules/ai-assistant/ai-assistant.service.ts';
import AIChatWidget from '../src/modules/ai-assistant/components/AIChatWidget.tsx';
import AIAssistantDashboard from '../src/modules/ai-assistant/admin/AIAssistantDashboard.tsx';
import ParentDashboard from '../src/modules/parent-portal/ParentDashboard.tsx';
import LinkStudentForm from '../src/modules/parent-portal/LinkStudentForm.tsx';
import SisLifecyclePanel from '../src/modules/sis/SisLifecyclePanel.tsx';

function makeTestStore(): PortalDatabase {
  return {
    campuses: [
      { id: 'cmp-nairobi', name: 'Nairobi Main Campus' },
      { id: 'cmp-mombasa', name: 'Mombasa Coastal Campus' },
    ],
    programmes: [
      { id: 'prog-ict', name: 'Diploma in ICT' },
      { id: 'prog-cs', name: 'Diploma in Cyber Security' },
    ],
    registrations: [
      {
        id: 'reg-1',
        role: 'student',
        studentIdNumber: 'HIC/2026/ICT/00001',
        fullName: 'Amina Wanjiku',
        email: 'amina@example.com',
        phone: '+254712000111',
        campusId: 'cmp-nairobi',
        courseId: 'prog-ict',
        courseName: 'Diploma in ICT',
        intake: 'September 2026',
        status: 'ACTIVE',
      },
      {
        id: 'reg-2',
        role: 'student',
        studentIdNumber: 'HIC/2026/CS/00002',
        fullName: 'Brian Kiprop',
        email: 'brian@example.com',
        phone: '+254712000222',
        campusId: 'cmp-mombasa',
        courseId: 'prog-cs',
        courseName: 'Diploma in Cyber Security',
        intake: 'September 2026',
        status: 'ACTIVE',
      },
    ],
    financeStudentAccounts: [
      {
        studentId: 'reg-1',
        studentRegNo: 'HIC/2026/ICT/00001',
        totalFees: 65000,
      },
    ],
    financePayments: [
      {
        id: 'pay-1',
        studentRegNo: 'HIC/2026/ICT/00001',
        amount: 30000,
        status: 'CONFIRMED',
      },
    ],
  } as unknown as PortalDatabase;
}

test('SIS search masks identifiers and respects campus scoping', () => {
  const store = makeTestStore();
  assert.equal(maskStudentIdentifier('34567890'), '****7890');
  const scoped = searchSisStudents(store, { allowedCampusIds: ['cmp-nairobi'] });
  assert.equal(scoped.total, 1);
  assert.equal(scoped.items[0].registrationNumber, 'HIC/2026/ICT/00001');
  assert.ok(scoped.items[0].maskedIdentifier.startsWith('****'));
});

test('SIS contact update rejects immutable registration number edits', () => {
  const bad = validateContactUpdatePayload({ registrationNumber: 'FAKE/999' });
  assert.equal(bad.ok, false);
  const ok = validateContactUpdatePayload({ phoneNumber: '+254700111222' });
  assert.equal(ok.ok, true);
});

test('SIS lifecycle enforces valid transitions, segregation of duties, and rechecks at approval', () => {
  const store = makeTestStore();
  const req = requestLifecycleTransition(store, {
    studentKey: 'reg-1',
    action: 'DEFER',
    reason: 'Medical deferment',
    actorId: 'staff-a',
    actorName: 'Admissions Officer',
  });

  // Creator cannot approve own request
  assert.throws(
    () =>
      reviewLifecycleRequest(store, {
        requestId: req.id,
        decision: 'APPROVED',
        actorId: 'staff-a',
        actorName: 'Admissions Officer',
      }),
    /Segregation of duties/
  );

  // Separate approver succeeds
  const approved = reviewLifecycleRequest(store, {
    requestId: req.id,
    decision: 'APPROVED',
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  assert.equal(approved.status, 'APPROVED');

  // Cannot defer again while already DEFERRED
  assert.throws(
    () =>
      requestLifecycleTransition(store, {
        studentKey: 'reg-1',
        action: 'DEFER',
        reason: 'Duplicate deferment',
        actorId: 'staff-a',
        actorName: 'Admissions Officer',
      }),
    /Cannot perform DEFER/
  );

  // Resuming from DEFERRED -> ACTIVE works
  const resumeReq = requestLifecycleTransition(store, {
    studentKey: 'reg-1',
    action: 'RESUME',
    reason: 'Cleared to resume studies',
    actorId: 'staff-a',
    actorName: 'Admissions Officer',
  });
  reviewLifecycleRequest(store, {
    requestId: resumeReq.id,
    decision: 'APPROVED',
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  const after = searchSisStudents(store, { search: 'HIC/2026/ICT/00001' });
  assert.equal(after.items[0].status, 'ACTIVE');
});

test('SIS transfer preserves registration number and records transfer history', () => {
  const store = makeTestStore();
  const trf = requestStudentTransfer(store, {
    studentKey: 'reg-1',
    toCampusId: 'cmp-mombasa',
    toProgrammeId: 'prog-cs',
    toIntake: 'January 2027',
    reason: 'Requested campus relocation',
    actorId: 'staff-a',
    actorName: 'Admissions Officer',
  });
  const { historyEntry } = reviewStudentTransfer(store, {
    transferId: trf.id,
    decision: 'APPROVED',
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  assert.ok(historyEntry);
  assert.equal(historyEntry.previousRegistrationNumber, 'HIC/2026/ICT/00001');
  const updated = searchSisStudents(store, { search: 'HIC/2026/ICT/00001' }).items[0];
  assert.equal(updated.campusId, 'cmp-mombasa');
  assert.equal(updated.programmeId, 'prog-cs');
});

test('SIS ID cards use opaque tokens and expose minimal public verification fields only', () => {
  const store = makeTestStore();
  const card = issueStudentIdCard(store, {
    studentKey: 'reg-1',
    validityMonths: 12,
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  assert.ok(card.verificationToken.length >= 24);
  const verify = verifyStudentIdToken(store, card.verificationToken);
  assert.ok(verify);
  assert.equal(verify.valid, true);
  assert.equal(verify.college, 'HIGHTECH INTERNATIONAL COLLEGE');
  assert.equal('email' in verify, false);
  assert.equal('phoneNumber' in verify, false);
  assert.equal('registrationNumber' in verify, false);

  revokeStudentIdCard(store, {
    cardId: card.id,
    reason: 'Lost card',
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  const afterRevoke = verifyStudentIdToken(store, card.verificationToken);
  assert.equal(afterRevoke?.valid, false);
  assert.equal(afterRevoke?.status, 'REVOKED');
});

test('SIS bulk CSV import validates duplicates and is idempotent by batchId', () => {
  const store = makeTestStore();
  const csv = [
    'registrationNumber,fullName,email,campusId,programmeName,intake',
    'HIC/2026/ICT/00001,Duplicate Student,dup@example.com,cmp-nairobi,Diploma in ICT,September 2026',
    'HIC/2026/ENG/00003,Grace Njeri,grace@example.com,cmp-nairobi,Diploma in Engineering,September 2026',
    'HIC/2026/BAD/00004,Bad Email,not-an-email,cmp-nairobi,Diploma in ICT,September 2026',
  ].join('\n');

  const preview = previewStudentImport(store, csv);
  assert.equal(preview.totalRows, 3);
  assert.equal(preview.validCount, 1);
  assert.equal(preview.duplicateCount, 1);
  assert.equal(preview.errorCount, 1);

  const first = confirmStudentImport(store, {
    batchId: 'batch-101',
    csvText: csv,
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  assert.equal(first.idempotentReplay, false);
  assert.equal(first.batch.createdCount, 1);
  assert.equal(first.batch.skippedCount, 1);

  const replay = confirmStudentImport(store, {
    batchId: 'batch-101',
    csvText: csv,
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  assert.equal(replay.idempotentReplay, true);
  assert.equal(replay.batch.createdCount, 1);
});

test('Parent portal enforces approval, anti-enumeration, sponsor restrictions, and revocation', () => {
  const store = makeTestStore();
  // Unknown reg no returns generic message without leaking non-existence
  const unknown = submitParentLinkRequest(store, {
    parentUserId: 'parent-1',
    parentName: 'John Doe',
    parentEmail: 'john@example.com',
    studentRegistrationNumber: 'HIC/9999/ZZZ/99999',
    relationship: 'PARENT',
  });
  assert.equal(unknown.request.status, 'PENDING');
  assert.match(unknown.message, /queued for Academic Registry verification/i);

  // Sponsor defaults to finance-only and cannot access exam results
  const sponsorReq = submitParentLinkRequest(store, {
    parentUserId: 'sponsor-1',
    parentName: 'Sponsor Org',
    parentEmail: 'grants@sponsor.org',
    studentRegistrationNumber: 'HIC/2026/ICT/00001',
    relationship: 'SPONSOR',
  });
  // Unapproved access denied
  assert.throws(
    () => assertApprovedParentAccess(store, 'sponsor-1', 'HIC/2026/ICT/00001', 'viewFees'),
    /do not have an approved link/
  );

  reviewParentLinkRequest(store, {
    requestId: sponsorReq.request.id,
    decision: 'APPROVED',
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  assert.ok(assertApprovedParentAccess(store, 'sponsor-1', 'HIC/2026/ICT/00001', 'viewFees'));
  assert.throws(
    () => assertApprovedParentAccess(store, 'sponsor-1', 'HIC/2026/ICT/00001', 'viewResults'),
    /does not grant permission/
  );

  const dash = buildParentDashboard(store, 'sponsor-1');
  assert.equal(dash.approvedChildren.length, 1);
  assert.equal(dash.approvedChildren[0].feeSummary?.balanceKes, 35000);

  // Revoke removes access immediately
  reviewParentLinkRequest(store, {
    requestId: sponsorReq.request.id,
    decision: 'REVOKED',
    actorId: 'registrar-1',
    actorName: 'Academic Registrar',
  });
  assert.throws(
    () => assertApprovedParentAccess(store, 'sponsor-1', 'HIC/2026/ICT/00001', 'viewFees'),
    /do not have an approved link/
  );
});

test('AI Knowledge Space strictly enforces 100 MB default quota and blocks unsafe uploads', () => {
  const store = makeTestStore();
  const slice = ensureAiAssistantSlice(store);
  const initialQuota = getKnowledgeQuotaStatus(slice);
  assert.equal(initialQuota.quotaBytes, DEFAULT_AI_KNOWLEDGE_QUOTA_BYTES);

  // Lower quota to 1 MB to test exact byte overflow cleanly
  updateKnowledgeQuotaBytes(slice, 1024 * 1024);

  // Reject executable payload disguised as .txt
  assert.throws(
    () =>
      uploadKnowledgeDocument(slice, {
        title: 'Bad Exec',
        fileName: 'malware.txt',
        buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00]),
        actorId: 'admin-1',
        actorName: 'Admin',
      }),
    KnowledgeUploadError
  );

  // Fill exact 1 MB
  const exact = uploadKnowledgeDocument(slice, {
    title: 'Exact Limit Doc',
    fileName: 'guide.txt',
    buffer: Buffer.alloc(1024 * 1024, 'A'),
    status: 'DRAFT',
    actorId: 'admin-1',
    actorName: 'Admin',
  });
  assert.equal(getKnowledgeQuotaStatus(slice).remainingBytes, 0);

  // Exceeding by 1 byte must be rejected
  assert.throws(
    () =>
      uploadKnowledgeDocument(slice, {
        title: 'One Byte Over',
        fileName: 'overflow.txt',
        buffer: Buffer.from('x'),
        actorId: 'admin-1',
        actorName: 'Admin',
      }),
    KnowledgeQuotaExceededError
  );

  // Delete frees quota immediately
  deleteKnowledgeDocument(slice, exact.id);
  assert.equal(getKnowledgeQuotaStatus(slice).remainingBytes, 1024 * 1024);
});

test('AI Assistant searches only published docs, refuses private lookups, and logs unanswered queries', async () => {
  const store = makeTestStore();
  const slice = ensureAiAssistantSlice(store);

  const doc = uploadKnowledgeDocument(slice, {
    title: 'Hostel Rules 2027',
    fileName: 'hostel-rules.txt',
    buffer: Buffer.from(
      'HIGHTECH hostels offer safe single and shared rooms near Nairobi Main Campus with 24-hour security.'
    ),
    status: 'DRAFT',
    actorId: 'admin-1',
    actorName: 'Admin',
  });

  // Draft document must NOT appear in public search
  assert.equal(
    searchPublishedKnowledge(slice, 'hostel single rooms').some((h) => h.sourceId === doc.id),
    false
  );

  // Publish makes it searchable
  updateKnowledgeDocumentStatus(slice, doc.id, 'PUBLISHED');
  const reply = await generateAssistantReply(
    slice,
    { query: 'Do hostels offer single rooms?', language: 'en' },
    async () => null
  );
  assert.equal(reply.answeredFromKnowledge, true);
  assert.ok(reply.citations.includes('Hostel Rules 2027'));

  // Refuses private personal data lookup
  const privateAttempt = await generateAssistantReply(
    slice,
    { query: 'What is my fee balance for registration number HIC/2026/ICT/00001?', language: 'sw' },
    async () => null
  );
  assert.equal(privateAttempt.refusedPrivateLookup, true);
  assert.match(privateAttempt.answer, /tovuti/i);

  // Logs unanswered question
  const unknown = await generateAssistantReply(
    slice,
    { query: 'zzzqqq nonexistent planetary campus shuttle schedule', language: 'en' },
    async () => null
  );
  assert.equal(unknown.answeredFromKnowledge, false);
  assert.equal(slice.unansweredQueries.length, 1);
});

test('SSR smoke render of AI Assistant, Parent Portal, and SIS Lifecycle components', () => {
  assert.match(renderToStaticMarkup(React.createElement(AIChatWidget)), /HIGHTECH AI Assistant/);
  assert.match(renderToStaticMarkup(React.createElement(AIAssistantDashboard)), /100 MB Quota/);
  assert.match(renderToStaticMarkup(React.createElement(ParentDashboard)), /Verified Links/);
  assert.match(renderToStaticMarkup(React.createElement(LinkStudentForm)), /Request Student Link/);
  assert.match(renderToStaticMarkup(React.createElement(SisLifecyclePanel)), /Student Directory/);
});
