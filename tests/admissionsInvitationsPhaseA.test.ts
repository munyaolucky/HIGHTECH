import assert from 'node:assert/strict';
import http from 'node:http';
import test, { after, before } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PortalDatabase } from '../server/data/store.ts';
import applicantInvitationsRoutes from '../server/modules/admissions/applicant-invitations.routes.ts';
import {
  assertApplicantInvitationTransition,
  buildInvitationFragmentUrl,
  cancelApplicantInvitation,
  createApplicantInvitation,
  inspectApplicantInvitation,
  listApplicantInvitations,
  markApplicantInvitationAccepted,
  resendApplicantInvitation,
  validateKenyanMobile,
} from '../server/modules/admissions/applicant-invitations.service.ts';
import ApplicantInvitationsPanel from '../src/modules/admissions/ApplicantInvitationsPanel.tsx';

function assertCleanMarkup(html: string, label: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${label}: unexpected animate-pulse`);
  assert.equal(html.includes('border-l-4'), false, `${label}: unexpected border-l-4`);
  assert.equal(/\sstyle="/i.test(html), false, `${label}: unexpected inline style`);
}

let server: http.Server;
let baseUrl = '';

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admissions', applicantInvitationsRoutes);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server?.close(() => resolve()));
});

test('applicant invitation transition rules prevent invalid state jumps', () => {
  assert.doesNotThrow(() => assertApplicantInvitationTransition('SENT', 'OPENED'));
  assert.doesNotThrow(() => assertApplicantInvitationTransition('OPENED', 'ACCEPTED'));
  assert.doesNotThrow(() => assertApplicantInvitationTransition('SENT', 'CANCELLED'));
  assert.throws(() => assertApplicantInvitationTransition('ACCEPTED', 'OPENED'));
  assert.throws(() => assertApplicantInvitationTransition('CANCELLED', 'SENT'));
  assert.throws(() => assertApplicantInvitationTransition('EXPIRED', 'OPENED'));
});

test('validateKenyanMobile and buildInvitationFragmentUrl enforce format and fragment safety', () => {
  assert.equal(validateKenyanMobile('0712 345 678'), '0712345678');
  assert.equal(validateKenyanMobile('+254712345678'), '+254712345678');
  assert.throws(() => validateKenyanMobile('12345'));

  const url = buildInvitationFragmentUrl('https://portal.hitech.ac.ke/apply?old=1', 'abc123token');
  assert.equal(url, 'https://portal.hitech.ac.ke/apply#invitation=abc123token');
  assert.equal(url.includes('?invitation='), false);
});

test('applicant invitation lifecycle hashes tokens, blocks duplicates, rotates on resend, verifies email on accept, and audits', () => {
  const mockDb = {
    applicantInvitations: [],
    applicantInvitationAuditLogs: [],
  } as unknown as PortalDatabase;
  const actor = { id: 'adm-1', fullName: 'Alice Mutua' };

  const created = createApplicantInvitation(
    mockDb,
    {
      fullName: 'Brian Otieno',
      email: 'brian@example.com',
      phone: '0712345678',
      programmeName: 'Diploma in ICT',
      intakeName: 'January 2027',
      campusName: 'Main Campus',
      expiryHours: 48,
    },
    actor,
    'https://portal.hitech.ac.ke/apply',
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal('tokenHash' in created.invitation, false, 'DTO must never expose tokenHash');
  assert.ok(created.invitationUrl.includes('#invitation='));

  const rawToken = decodeURIComponent(created.invitationUrl.split('#invitation=')[1]);
  assert.notEqual(mockDb.applicantInvitations![0].tokenHash, rawToken);

  // Duplicate active invitation blocked
  const dup = createApplicantInvitation(
    mockDb,
    {
      fullName: 'Brian Otieno',
      email: 'brian@example.com',
      phone: '0712345678',
      programmeName: 'Diploma in ICT',
      intakeName: 'January 2027',
    },
    actor,
    'https://portal.hitech.ac.ke/apply',
  );
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.status, 409);

  // Inspect marks SENT -> OPENED
  const inspected = inspectApplicantInvitation(mockDb, rawToken);
  assert.equal(inspected.ok, true);
  if (inspected.ok) {
    assert.equal(inspected.data.status, 'OPENED');
    assert.equal('tokenHash' in inspected.data, false);
  }

  // Resend rotates token hash (old token fails, new token succeeds)
  const resent = resendApplicantInvitation(mockDb, created.invitation.id, 72, actor, 'https://portal.hitech.ac.ke/apply');
  assert.equal(resent.ok, true);
  if (!resent.ok) return;
  const newToken = decodeURIComponent(resent.invitationUrl.split('#invitation=')[1]);
  assert.notEqual(newToken, rawToken);

  const oldCheck = inspectApplicantInvitation(mockDb, rawToken);
  assert.equal(oldCheck.ok, false);
  const newCheck = inspectApplicantInvitation(mockDb, newToken);
  assert.equal(newCheck.ok, true);

  // Accepting with wrong email fails
  const wrongEmail = markApplicantInvitationAccepted(mockDb, newToken, 'wrong@example.com');
  assert.equal(wrongEmail.ok, false);
  if (!wrongEmail.ok) assert.equal(wrongEmail.status, 403);

  // Accepting with matching email succeeds and blocks reuse
  const accepted = markApplicantInvitationAccepted(mockDb, newToken, 'brian@example.com');
  assert.equal(accepted.ok, true);
  const reuse = inspectApplicantInvitation(mockDb, newToken);
  assert.equal(reuse.ok, false);
  if (!reuse.ok) assert.equal(reuse.status, 409);

  // Second invitation -> cancel blocks inspection
  const second = createApplicantInvitation(
    mockDb,
    {
      fullName: 'Faith Wanjiku',
      email: 'faith@example.com',
      phone: '0722111222',
      programmeName: 'Certificate in Business',
      intakeName: 'January 2027',
    },
    actor,
    'https://portal.hitech.ac.ke/apply',
  );
  assert.equal(second.ok, true);
  if (!second.ok) return;
  const secondToken = decodeURIComponent(second.invitationUrl.split('#invitation=')[1]);
  const cancelled = cancelApplicantInvitation(mockDb, second.invitation.id, 'Applicant requested withdrawal', actor);
  assert.equal(cancelled.ok, true);
  const afterCancel = inspectApplicantInvitation(mockDb, secondToken);
  assert.equal(afterCancel.ok, false);
  if (!afterCancel.ok) assert.equal(afterCancel.status, 410);

  const listed = listApplicantInvitations(mockDb);
  assert.equal(listed.summary.total, 2);
  assert.equal(listed.summary.accepted, 1);
  assert.equal(listed.summary.expiredOrCancelled, 1);
  assert.ok(mockDb.applicantInvitationAuditLogs!.length >= 5);
});

test('applicant invitation routes enforce auth on staff endpoints and validate public inspect token', async () => {
  const getRes = await fetch(`${baseUrl}/api/admissions/invitations`);
  assert.equal(getRes.status, 401);

  const postRes = await fetch(`${baseUrl}/api/admissions/invitations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Test' }),
  });
  assert.equal(postRes.status, 401);

  const resendRes = await fetch(`${baseUrl}/api/admissions/invitations/inv-1/resend`, {
    method: 'POST',
  });
  assert.equal(resendRes.status, 401);

  const cancelRes = await fetch(`${baseUrl}/api/admissions/invitations/inv-1/cancel`, {
    method: 'POST',
  });
  assert.equal(cancelRes.status, 401);

  const badInspect = await fetch(`${baseUrl}/api/admissions/public/invitations/inspect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: 'short' }),
  });
  assert.equal(badInspect.status, 400);
});

test('ApplicantInvitationsPanel SSR renders clean empty and populated states', () => {
  const emptyHtml = renderToStaticMarkup(
    React.createElement(ApplicantInvitationsPanel, {
      initialInvitations: [],
      initialSummary: { total: 0, sent: 0, opened: 0, accepted: 0, expiredOrCancelled: 0 },
    }),
  );
  assert.ok(emptyHtml.includes('An invitation is not an admission letter'));
  assert.ok(emptyHtml.includes('No applicant invitations found'));
  assertCleanMarkup(emptyHtml, 'ApplicantInvitationsPanel empty');

  const populatedHtml = renderToStaticMarkup(
    React.createElement(ApplicantInvitationsPanel, {
      initialSummary: { total: 1, sent: 0, opened: 1, accepted: 0, expiredOrCancelled: 0 },
      initialInvitations: [
        {
          id: 'inv-1',
          reference: 'INV-2026-0001',
          fullName: 'Brian Otieno',
          email: 'brian@example.com',
          phone: '0712345678',
          programmeName: 'Diploma in ICT',
          intakeName: 'January 2027',
          campusName: 'Main Campus',
          message: null,
          status: 'OPENED',
          expiresAt: '2027-01-05T12:00:00.000Z',
          createdByName: 'Alice Mutua',
          createdAt: '2026-12-30T10:00:00.000Z',
          sentAt: '2026-12-30T10:00:00.000Z',
          openedAt: '2026-12-30T11:00:00.000Z',
          acceptedAt: null,
          cancelledAt: null,
          cancellationReason: null,
          updatedAt: '2026-12-30T11:00:00.000Z',
        },
      ],
    }),
  );
  assert.ok(populatedHtml.includes('INV-2026-0001'));
  assert.ok(populatedHtml.includes('Brian Otieno'));
  assert.ok(populatedHtml.includes('OPENED'));
  assert.ok(populatedHtml.includes('Resend'));
  assert.ok(populatedHtml.includes('Cancel'));
  assertCleanMarkup(populatedHtml, 'ApplicantInvitationsPanel populated');
});
