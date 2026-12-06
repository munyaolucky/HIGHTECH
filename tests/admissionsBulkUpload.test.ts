import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import writeXlsxFile from 'write-excel-file/node';
import { inArray } from 'drizzle-orm';

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const {
  admissionsApplications,
  studentGuardians,
  studentProfiles,
  studentStatusHistory,
  users,
} = await import('../src/db/schema.ts');
const { getDb, saveDb } = await import('../server/data/store.ts');
const { createSessionToken, SESSION_COOKIE_NAME } = await import('../server/middleware/auth.ts');
const { default: admissionsRoutes } = await import('../server/modules/admissions/admissions.routes.ts');
const { default: AdmissionsBulkUploadPanel } = await import(
  '../src/modules/admissions/AdmissionsBulkUploadPanel.tsx'
);

const createdEmails: string[] = [];
const createdStudentIds: string[] = [];
const createdAppNumbers: string[] = [];

const RUN_TAG = crypto.randomBytes(3).toString('hex');

async function startAdmissionsTestServer(): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/admissions', admissionsRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

function makeStaffCookie(userId: string, role: 'ADMISSIONS_OFFICER' | 'LECTURER' | 'REGISTRAR'): string {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

test.after(async () => {
  if (isPostgresConfigured()) {
    try {
      if (createdAppNumbers.length > 0) {
        await db
          .delete(admissionsApplications)
          .where(inArray(admissionsApplications.applicationNumber, createdAppNumbers));
      }
      if (createdStudentIds.length > 0) {
        await db
          .delete(studentGuardians)
          .where(inArray(studentGuardians.studentId, createdStudentIds));
        await db
          .delete(studentStatusHistory)
          .where(inArray(studentStatusHistory.studentId, createdStudentIds));
        await db
          .delete(studentProfiles)
          .where(inArray(studentProfiles.id, createdStudentIds));
      }
      if (createdEmails.length > 0) {
        await db.delete(users).where(inArray(users.email, createdEmails));
      }
    } catch (err) {
      console.error('PG cleanup warning in admissionsBulkUpload.test.ts:', err);
    }
  }

  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
    // Force in-memory singleton reload to match restored file
    try {
      const parsed = JSON.parse(originalDbFileContents);
      saveDb(parsed);
    } catch {
      // ignore
    }
  }
});

test('Admissions bulk upload enforces authentication and ADMISSIONS_MANAGE / REGISTRATION_MANAGE RBAC', async () => {
  const srv = await startAdmissionsTestServer();
  try {
    // 1. Unauthenticated -> 401
    const unauthRes = await fetch(`${srv.baseUrl}/api/admissions/bulk-registration/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csvText: 'fullName,email\nTest,test@example.com' }),
    });
    assert.equal(unauthRes.status, 401);

    // 2. Lecturer without admissions/registration permissions -> 403
    const store = getDb();
    const lecturer = store.staffAccounts.find((s) => s.role === 'LECTURER');
    assert.ok(lecturer, 'Seeded lecturer account expected');
    const lectCookie = makeStaffCookie(lecturer.id, 'LECTURER');

    const forbiddenRes = await fetch(`${srv.baseUrl}/api/admissions/bulk-registration/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: lectCookie,
      },
      body: JSON.stringify({ csvText: 'fullName,email\nTest,test@example.com' }),
    });
    assert.equal(forbiddenRes.status, 403);
  } finally {
    await srv.close();
  }
});

test('Admissions bulk validation previews CSV errors/warnings without persisting to database', async () => {
  const srv = await startAdmissionsTestServer();
  const admCookie = makeStaffCookie('usr-adm-001', 'ADMISSIONS_OFFICER');

  try {
    const emailGood1 = `bulk.valid1.${RUN_TAG}@student.hitech.ac.ke`;
    const emailGood2 = `bulk.warn2.${RUN_TAG}@student.hitech.ac.ke`;

    const csvText = [
      'fullName,email,phoneNumber,nationalId,programme,campus,intake,meanGrade,gender',
      `Alice Wanjiku,${emailGood1},+254711000101,NID-${RUN_TAG}-1,DICT-L6,Nairobi Main Campus,September 2026 Intake,B+,FEMALE`,
      // Blank campus & programme -> warning defaults
      `Brian Kiprop,${emailGood2},+254711000102,NID-${RUN_TAG}-2,,,,,M`,
      // Duplicate email within batch -> error
      `Alice Dup,${emailGood1},+254711000103,NID-${RUN_TAG}-3,DICT-L6,Nairobi Main Campus,September 2026 Intake,B,FEMALE`,
      // Invalid email + unknown campus -> errors
      `Bad Record,not-an-email,123,NID-${RUN_TAG}-4,DICT-L6,Atlantis Campus,September 2026 Intake,B,MALE`,
    ].join('\n');

    const beforeCount = getDb().admissionApplications.length;

    const res = await fetch(`${srv.baseUrl}/api/admissions/bulk-registration/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: admCookie,
      },
      body: JSON.stringify({ csvText, year: 2026 }),
    });

    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data.summary.totalRows, 4);
    assert.equal(json.data.summary.validCount, 2);
    assert.equal(json.data.summary.warningCount, 1);
    assert.equal(json.data.summary.errorCount, 2);
    assert.equal(json.data.summary.fileType, 'CSV');

    assert.equal(json.data.rows[0].status, 'VALID');
    assert.match(json.data.rows[0].previewRegistrationNumber, /^HCA\/STU\/2026\/\d{4}$/);

    assert.equal(json.data.rows[1].status, 'WARNING');
    assert.equal(json.data.rows[1].data.gender, 'MALE');
    assert.ok(json.data.rows[1].warnings.length >= 2);

    assert.equal(json.data.rows[2].status, 'ERROR');
    assert.ok(json.data.rows[2].errors.some((e: string) => /duplicate email/i.test(e)));

    assert.equal(json.data.rows[3].status, 'ERROR');
    assert.ok(json.data.rows[3].errors.some((e: string) => /valid email/i.test(e)));
    assert.ok(json.data.rows[3].errors.some((e: string) => /unknown campus/i.test(e)));

    // Zero database writes during dry-run validate
    assert.equal(getDb().admissionApplications.length, beforeCount);
  } finally {
    await srv.close();
  }
});

test('Admissions bulk upload parses genuine Excel (.xlsx) workbooks and rejects legacy BIFF8 .xls safely', async () => {
  const srv = await startAdmissionsTestServer();
  const admCookie = makeStaffCookie('usr-adm-001', 'ADMISSIONS_OFFICER');

  try {
    const emailXlsx1 = `xlsx.stu1.${RUN_TAG}@student.hitech.ac.ke`;
    const emailXlsx2 = `xlsx.stu2.${RUN_TAG}@student.hitech.ac.ke`;
    const emailBad = `xlsx.bad.${RUN_TAG}@student.hitech.ac.ke`;
    createdEmails.push(emailXlsx1, emailXlsx2);

    const sheetData = [
      [
        { value: 'fullName' },
        { value: 'email' },
        { value: 'phoneNumber' },
        { value: 'nationalId' },
        { value: 'programme' },
        { value: 'campus' },
        { value: 'intake' },
        { value: 'meanGrade' },
        { value: 'gender' },
        { value: 'guardianName' },
        { value: 'guardianPhone' },
      ],
      [
        { type: String, value: 'Faith Achieng Odhiambo' },
        { type: String, value: emailXlsx1 },
        { type: String, value: '+254722110011' },
        { type: String, value: `XLSX-ID-${RUN_TAG}-1` },
        { type: String, value: 'DICT-L6' },
        { type: String, value: 'Nairobi Main Campus' },
        { type: String, value: 'September 2026 Intake' },
        { type: String, value: 'A-' },
        { type: String, value: 'FEMALE' },
        { type: String, value: 'Rose Odhiambo' },
        { type: String, value: '+254722000999' },
      ],
      [
        { type: String, value: 'Samuel Mutua Musyoka' },
        { type: String, value: emailXlsx2 },
        { type: String, value: '+254733220022' },
        { type: String, value: `XLSX-ID-${RUN_TAG}-2` },
        { type: String, value: 'DSE-L6' },
        { type: String, value: 'Westlands Technology Park Campus' },
        { type: String, value: 'September 2026 Intake' },
        { type: String, value: 'B+' },
        { type: String, value: 'MALE' },
        { type: String, value: 'John Musyoka' },
        { type: String, value: '+254733000888' },
      ],
      [
        // Invalid unknown programme row to verify partial commit gate
        { type: String, value: 'Invalid Programme Row' },
        { type: String, value: emailBad },
        { type: String, value: '+254744330033' },
        { type: String, value: `XLSX-ID-${RUN_TAG}-3` },
        { type: String, value: 'NONEXISTENT-999' },
        { type: String, value: 'Nairobi Main Campus' },
        { type: String, value: 'September 2026 Intake' },
        { type: String, value: 'C+' },
        { type: String, value: 'OTHER' },
        { type: String, value: '' },
        { type: String, value: '' },
      ],
    ];

    const xlsxBuffer = await writeXlsxFile(sheetData, { sheet: 'Intake Roster' }).toBuffer();
    const fileBase64 = xlsxBuffer.toString('base64');

    // 1. Legacy .xls BIFF8 header must return 400 guidance
    const legacyBiff8 = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).toString('base64');
    const legacyRes = await fetch(`${srv.baseUrl}/api/admissions/bulk-registration/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({ fileBase64: legacyBiff8, fileName: 'old.xls', year: 2026 }),
    });
    assert.equal(legacyRes.status, 400);
    const legacyJson = await legacyRes.json();
    assert.match(legacyJson.error, /\.xlsx/i);

    // 2. Real .xlsx validation succeeds and flags only the bad programme row
    const validateRes = await fetch(`${srv.baseUrl}/api/admissions/bulk-registration/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({ fileBase64, fileName: 'intake-roster.xlsx', year: 2026 }),
    });
    assert.equal(validateRes.status, 200);
    const validateJson = await validateRes.json();
    assert.equal(validateJson.data.summary.fileType, 'XLSX');
    assert.equal(validateJson.data.summary.totalRows, 3);
    assert.equal(validateJson.data.summary.validCount, 2);
    assert.equal(validateJson.data.summary.errorCount, 1);

    // 3. Commit with commitValidOnly: false is blocked (400)
    const blockedCommitRes = await fetch(`${srv.baseUrl}/api/admissions/bulk-registration/commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({
        fileBase64,
        fileName: 'intake-roster.xlsx',
        year: 2026,
        commitValidOnly: false,
      }),
    });
    assert.equal(blockedCommitRes.status, 400);

    // 4. Commit with commitValidOnly: true persists valid rows atomically
    const commitRes = await fetch(`${srv.baseUrl}/api/admissions/bulk-registration/commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({
        fileBase64,
        fileName: 'intake-roster.xlsx',
        year: 2026,
        commitValidOnly: true,
      }),
    });
    assert.equal(commitRes.status, 201);
    const commitJson = await commitRes.json();
    assert.equal(commitJson.success, true);
    assert.equal(commitJson.data.importedCount, 2);
    assert.equal(commitJson.data.skippedCount, 1);

    for (const s of commitJson.data.createdStudents) {
      createdStudentIds.push(s.id);
      if (s.applicationNumber) createdAppNumbers.push(s.applicationNumber);
      assert.match(s.registrationNumber, /^HCA\/STU\/2026\/\d{4}$/);
      assert.match(s.applicationNumber, /^APP-2026-\d{4}$/);
    }

    // 5. Verify committed applications appear in Admissions Queue with REGISTERED status
    const queueRes = await fetch(
      `${srv.baseUrl}/api/admissions?q=${encodeURIComponent(emailXlsx1)}`,
      { headers: { Cookie: admCookie } }
    );
    assert.equal(queueRes.status, 200);
    const queueJson = await queueRes.json();
    assert.equal(queueJson.data.items.length, 1);
    assert.equal(queueJson.data.items[0].status, 'REGISTERED');
    assert.equal(
      queueJson.data.items[0].generatedStudentRegNo,
      commitJson.data.createdStudents[0].registrationNumber
    );

    // 6. Re-validating the same .xlsx immediately flags DB duplicates for the committed students
    const revalidateRes = await fetch(`${srv.baseUrl}/api/admissions/bulk-registration/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({ fileBase64, fileName: 'intake-roster.xlsx', year: 2026 }),
    });
    assert.equal(revalidateRes.status, 200);
    const revalidateJson = await revalidateRes.json();
    assert.equal(revalidateJson.data.summary.validCount, 0);
    assert.equal(revalidateJson.data.summary.errorCount, 3);
  } finally {
    await srv.close();
  }
});

test('AdmissionsBulkUploadPanel renders clean staging and template controls', () => {
  const html = renderToStaticMarkup(React.createElement(AdmissionsBulkUploadPanel, {}));
  assert.match(html, /Bulk CSV &amp; Excel Student Registration Upload/);
  assert.match(html, /Excel Template \(\.xlsx\)/);
  assert.match(html, /CSV Template/);
  assert.match(html, /Validate &amp; Preview Batch/);
});
