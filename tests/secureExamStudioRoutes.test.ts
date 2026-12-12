import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb } = await import('../server/data/store.ts');
const { createSessionToken, SESSION_COOKIE_NAME } = await import('../server/middleware/auth.ts');
const { supervisorSecureExamRoutes } = await import('../server/modules/exams/secure/secureExam.routes.ts');
const { staffExamPdfRoutes } = await import('../server/modules/exams/pdf/examPdf.routes.ts');

let server: http.Server;
let baseUrl = '';

function lecturerCookie(): string {
  const account = getDb().staffAccounts.find((staff) => staff.role === 'LECTURER');
  assert.ok(account, 'seeded lecturer account is required');
  const token = createSessionToken({ userId: account.id, role: 'LECTURER', iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

before(async () => {
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  app.use('/api/exams/supervisor', supervisorSecureExamRoutes);
  app.use('/api/exams/pdf', staffExamPdfRoutes);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (address && typeof address === 'object') baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('examination studio authenticates staff and creates editable unpublished drafts', async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/exams/supervisor/studio/exams`);
  assert.equal(unauthenticated.status, 401);

  const code = `TEST-STUDIO-${Date.now()}`;
  const response = await fetch(`${baseUrl}/api/exams/supervisor/studio/exams`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: lecturerCookie(),
    },
    body: JSON.stringify({
      code,
      title: 'Studio route test',
      unitCode: 'CSC 301',
      durationMinutes: 45,
      deliveryMode: 'ONLINE',
      questions: [{
        id: 'test-question',
        type: 'SINGLE_CHOICE',
        text: 'Which option is correct?',
        marks: 5,
        options: [{ id: 'A', text: 'Correct' }, { id: 'B', text: 'Incorrect' }],
        correctOptionIds: ['A'],
      }],
    }),
  });
  assert.equal(response.status, 201);
  const created = await response.json() as {
    data: { exam: { id: string; title: string; totalMarks: number; isPublished: boolean } };
  };
  assert.equal(created.data.exam.title, 'Studio route test');
  assert.equal(created.data.exam.totalMarks, 5);
  assert.equal(created.data.exam.isPublished, false);

  const draftPaper = await fetch(
    `${baseUrl}/api/exams/pdf/${created.data.exam.id}/question-paper?allowDraft=true`,
    { headers: { Cookie: lecturerCookie() } }
  );
  assert.equal(draftPaper.status, 200);
  assert.match(Buffer.from(await draftPaper.arrayBuffer()).toString('ascii', 0, 5), /^%PDF-/);

  const update = await fetch(`${baseUrl}/api/exams/supervisor/studio/exams/${created.data.exam.id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: lecturerCookie(),
    },
    body: JSON.stringify({ title: 'Updated studio route test' }),
  });
  assert.equal(update.status, 200);
  const updated = await update.json() as { data: { exam: { title: string; isPublished: boolean } } };
  assert.equal(updated.data.exam.title, 'Updated studio route test');
  assert.equal(updated.data.exam.isPublished, false);
});
