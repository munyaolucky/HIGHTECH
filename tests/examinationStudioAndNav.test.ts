import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import { jsPDF } from 'jspdf';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (/\.(css|jpg|jpeg|png|webp|svg|woff|woff2)$/i.test(url)) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
        const cleanUrl = url.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(cleanUrl)) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (cleanUrl.startsWith('file://')) {
      const ext = cleanUrl.split('.').pop()?.toLowerCase() ?? '';
      if (ext === 'ts' || ext === 'tsx' || ext === 'mts' || ext === 'cts') {
        return nextLoad(url, context);
      }
      const source = fs.readFileSync(new URL(cleanUrl), 'utf8');
      const format =
        ext === 'json'
          ? 'json'
          : ext === 'cjs'
            ? 'commonjs'
            : ext === 'mjs' || ext === 'js'
              ? /^\s*(import|export)\s/m.test(source)
                ? 'module'
                : 'commonjs'
              : 'module';
      return { format, shortCircuit: true, source };
    }
    return nextLoad(url, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb } = await import('../server/data/store.ts');
const { SESSION_COOKIE_NAME, createSessionToken } = await import('../server/middleware/auth.ts');
const { ROLE_TO_STAFF_PERMISSIONS } = await import('../server/modules/staff/staff.permissions.ts');
const {
  parseExamDocumentUpload,
  parseStructuredExamText,
  STUDIO_QUESTION_TYPES,
} = await import('../server/modules/exams/secure/examPdfParser.service.ts');
const { supervisorSecureExamRoutes } = await import(
  '../server/modules/exams/secure/secureExam.routes.ts'
);
const { staffExamPdfRoutes } = await import('../server/modules/exams/pdf/examPdf.routes.ts');
const { default: navigationRoutes } = await import('../server/modules/portal/navigation.routes.ts');
const { PortalShellProvider } = await import('../src/context/PortalShellContext.tsx');
const { ThemeProvider } = await import('../src/context/ThemeContext.tsx');
const { default: ExaminationStudioWorkspace } = await import(
  '../src/modules/examination/components/ExaminationStudioWorkspace.tsx'
);
const { default: LecturerPortal } = await import('../src/modules/lecturer/LecturerPortal.tsx');
const { default: LecturerDashboard } = await import(
  '../src/modules/lecturer/pages/LecturerDashboard.tsx'
);
const { default: StudentDashboard } = await import('../src/modules/student/StudentDashboard.tsx');
const { default: StudentSidebar } = await import(
  '../src/modules/student/components/StudentSidebar.tsx'
);
const { default: StaffHeader } = await import('../src/modules/staff/StaffHeader.tsx');
const { default: StaffSidebar } = await import('../src/modules/staff/StaffSidebar.tsx');
const { default: UserPortalShell } = await import('../src/components/UserPortalShell.tsx');
const { getPortalShellConfig } = await import('../src/config/portalShellConfigs.ts');
const { STAFF_ACCOUNTS } = await import('../src/config/staff-navigation.ts');
const {
  buildPermittedNavigationTree,
  createDefaultUserUiPreferences,
} = await import('../src/config/navigationTree.ts');

let server: http.Server;
let baseUrl = '';

function staffCookie(userId: string, role: keyof typeof ROLE_TO_STAFF_PERMISSIONS): string {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

function assertCleanMarkup(label: string, html: string): void {
  assert.ok(!html.includes('animate-pulse'), `${label} must not contain animate-pulse`);
  assert.ok(!html.includes('border-l-4'), `${label} must not contain border-l-4`);
  assert.ok(!/\sstyle="/i.test(html), `${label} must not emit inline style="..." attributes`);
}

function makePdfBase64(lines: string[]): string {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 20;
  for (const line of lines) {
    doc.text(line, 15, y);
    y += 7;
  }
  const bytes = new Uint8Array(doc.output('arraybuffer'));
  return Buffer.from(bytes).toString('base64');
}

before(async () => {
  const app = express();
  app.use(express.json({ limit: '35mb' }));
  app.use('/api/exams/supervisor', supervisorSecureExamRoutes);
  app.use('/api/exams/pdf', staffExamPdfRoutes);
  app.use('/api/portal/navigation', navigationRoutes);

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
  await new Promise<void>((resolve) => server.close(() => resolve()));
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('PDF Exam parser validates magic bytes & size limits cleanly and never fabricates missing answer keys', async () => {
  // 1. Spoofed PDF missing %PDF- header must fail with 400
  await assert.rejects(
    parseExamDocumentUpload({
      fileName: 'spoofed.pdf',
      mimeType: 'application/pdf',
      base64Content: Buffer.from('Not actually a PDF', 'utf8').toString('base64'),
    }),
    /binary signature verification/i
  );

  // 2. Spoofed DOCX missing PK signature must fail with 400
  await assert.rejects(
    parseExamDocumentUpload({
      fileName: 'spoofed.docx',
      base64Content: Buffer.from('Not a zip archive', 'utf8').toString('base64'),
    }),
    /binary signature verification/i
  );

  // 3. Valid PDF WITHOUT an Answer Key must leave answers blank with needsAnswerReview: true
  const noKeyPdf = makePdfBase64([
    'HI-TECH COLLEGE MOCK PAPER',
    '1. What is the time complexity of binary search? (2 marks)',
    'A. O(n)',
    'B. O(log n)',
    'C. O(n^2)',
    '2. True or False: HTTPS encrypts data in transit. (2 marks)',
  ]);
  const extractedNoKey = await parseExamDocumentUpload({
    fileName: 'binary-search-no-key.pdf',
    mimeType: 'application/pdf',
    base64Content: noKeyPdf,
  });
  assert.equal(extractedNoKey.hasExplicitAnswerKey, false);
  assert.equal(extractedNoKey.questions.length, 2);
  assert.equal(extractedNoKey.questions[0].needsAnswerReview, true);
  assert.equal(extractedNoKey.questions[0].correctOptionIds, undefined);
  assert.equal(extractedNoKey.questions[0].correctAnswer, '');
  assert.equal(extractedNoKey.questions[1].needsAnswerReview, true);

  // 4. Valid text paper WITH an explicit ANSWER KEY extracts answers cleanly
  const withKey = parseStructuredExamText(`
INSTRUCTIONS:
- Answer all questions.

1. Which data structure uses FIFO ordering? [2 marks]
A. Stack
B. Queue
C. Tree

2. [FILL_IN_THE_BLANK] Primary memory is also called ___ memory. [2 marks]

ANSWER KEY
1. B
2. volatile
  `);
  assert.equal(withKey.hasExplicitAnswerKey, true);
  assert.equal(withKey.questions.length, 2);
  assert.deepEqual(withKey.questions[0].correctOptionIds, ['B']);
  assert.equal(withKey.questions[0].needsAnswerReview, false);
  assert.equal(withKey.questions[1].type, 'FILL_IN_THE_BLANK');
  assert.equal(withKey.questions[1].correctAnswer, 'volatile');
  assert.equal(withKey.questions[1].needsAnswerReview, false);
});

test('Studio routes allow LECTURER PDF extraction, unpublished draft save with all 14 question formats, and draft Question Paper PDF', async () => {
  const store = getDb();
  const lecturerAcc = store.staffAccounts.find((s) => s.role === 'LECTURER')!;
  const lecturerCookie = staffCookie(lecturerAcc.id, 'LECTURER');

  // Unauthenticated access rejected with 401
  const unauthRes = await fetch(`${baseUrl}/api/exams/supervisor/studio/exams`);
  assert.equal(unauthRes.status, 401);

  // Upload real PDF through HTTP studio endpoint
  const pdfBase64 = makePdfBase64([
    '1. Which protocol translates domain names to IP addresses? (2 marks)',
    'A. DNS',
    'B. SMTP',
    'C. FTP',
  ]);
  const extractRes = await fetch(`${baseUrl}/api/exams/supervisor/studio/extract`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: lecturerCookie,
    },
    body: JSON.stringify({
      fileName: 'networking-cat1.pdf',
      mimeType: 'application/pdf',
      base64Content: pdfBase64,
    }),
  });
  assert.equal(extractRes.status, 200);
  const extractJson = (await extractRes.json()) as {
    data: { questions: Array<{ text: string; needsAnswerReview: boolean }> };
  };
  assert.equal(extractJson.data.questions.length, 1);
  assert.equal(extractJson.data.questions[0].needsAnswerReview, true);

  // Save draft containing ALL 14 supported question formats (must save unpublished!)
  const all14Questions = STUDIO_QUESTION_TYPES.map((qType, idx) => ({
    id: `Q14-${idx + 1}`,
    number: idx + 1,
    type: qType,
    text: `Sample ${qType} question prompt #${idx + 1}`,
    marks: 2,
    ...(qType === 'SINGLE_CHOICE' || qType === 'MULTIPLE_CHOICE' || qType === 'TRUE_FALSE'
      ? {
          options: [
            { id: 'A', text: 'Option A' },
            { id: 'B', text: 'Option B' },
          ],
          correctOptionIds: ['A'],
        }
      : { correctAnswer: 'Sample key answer', needsAnswerReview: false }),
  }));

  const saveRes = await fetch(`${baseUrl}/api/exams/supervisor/studio/exams`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: lecturerCookie,
    },
    body: JSON.stringify({
      code: `CSC301-ALL14-${Date.now()}`,
      title: 'Comprehensive 14-Format Studio Assessment',
      unitCode: 'CSC 301',
      durationMinutes: 90,
      deliveryMode: 'HYBRID',
      sourceDocumentName: 'networking-cat1.pdf',
      questions: all14Questions,
    }),
  });
  assert.equal(saveRes.status, 201);
  const savedJson = (await saveRes.json()) as {
    data: { exam: { id: string; isPublished: boolean; questions: unknown[]; totalMarks: number } };
  };
  assert.equal(savedJson.data.exam.isPublished, false, 'Studio saved paper must stay unpublished');
  assert.equal(savedJson.data.exam.questions.length, 14);
  assert.equal(savedJson.data.exam.totalMarks, 28);

  // Download Draft Question Paper PDF as lecturer (with allowDraft=true)
  const pdfRes = await fetch(
    `${baseUrl}/api/exams/pdf/${encodeURIComponent(savedJson.data.exam.id)}/question-paper?allowDraft=true`,
    { headers: { Cookie: lecturerCookie } }
  );
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
  const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
  assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');

  // Unauthenticated PDF access must stay 401
  const pdfUnauth = await fetch(
    `${baseUrl}/api/exams/pdf/${encodeURIComponent(savedJson.data.exam.id)}/answer-key`
  );
  assert.equal(pdfUnauth.status, 401);
});

test('Top navigation bars, streamlined sidebars, Lecturer, Student, and ExaminationStudioWorkspace render clean markup without hardcoded demo lecturer identity', () => {
  const superAccount = STAFF_ACCOUNTS.ADMIN;
  const navCatalog = buildPermittedNavigationTree({
    role: superAccount.role,
    actualRole: 'SUPER_ADMIN',
    permissions: superAccount.permissions,
  });

  const staffHeaderHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(StaffHeader, {
        staffName: superAccount.fullName,
        staffRole: superAccount.role,
        actualRole: 'SUPER_ADMIN',
        activePath: '/staff/admin/platform',
        activeCampus: 'Nairobi Main Campus',
        allowedCampuses: superAccount.allowedCampuses,
        permissions: superAccount.permissions,
        permittedItems: navCatalog.items,
        sidebarCollapsed: false,
        onToggleCollapse: () => undefined,
        onCampusChange: () => undefined,
        onMenuClick: () => undefined,
        onNavigate: () => undefined,
        onRequestLogout: () => undefined,
        onOpenCommandPalette: () => undefined,
      })
    )
  );
  assertCleanMarkup('StaffHeader', staffHeaderHtml);
  assert.ok(staffHeaderHtml.includes('Search anything...'));
  assert.ok(staffHeaderHtml.includes('Staff primary top navigation'));

  const staffSidebarHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(StaffSidebar, {
        role: superAccount.role,
        actualRole: 'SUPER_ADMIN',
        activePath: '/staff/admin/platform',
        onNavigate: () => undefined,
        mobileOpen: false,
        onCloseMobile: () => undefined,
        permissions: superAccount.permissions,
        collapsed: false,
        groups: navCatalog.groups,
        onToggleFavorite: () => undefined,
      })
    )
  );
  assertCleanMarkup('StaffSidebar', staffSidebarHtml);

  const financeConfig = getPortalShellConfig('finance');
  const userShellHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        PortalShellProvider,
        null,
        React.createElement(UserPortalShell, {
          config: financeConfig,
          onSwitchPortal: () => undefined,
          onLogout: () => undefined,
          children: React.createElement('div', null, 'Workspace body'),
        })
      )
    )
  );
  assertCleanMarkup('UserPortalShell', userShellHtml);
  assert.ok(userShellHtml.includes('Search anything...'));
  assert.ok(/aria-label="[^"]*top navigation"/i.test(userShellHtml));

  const lecturerHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(PortalShellProvider, null, React.createElement(LecturerPortal))
    )
  );
  assertCleanMarkup('LecturerPortal', lecturerHtml);
  assert.ok(!lecturerHtml.includes('Dr. Peter Otieno'), 'LecturerPortal must never hardcode Dr. Peter Otieno');
  assert.ok(!lecturerHtml.includes('Dr. Otieno'), 'LecturerPortal must never hardcode Dr. Otieno');
  assert.ok(lecturerHtml.includes('Lecturer top navigation'));
  assert.ok(lecturerHtml.includes('PDF Exam Studio'));

  const lecturerDashboardHtml = renderToStaticMarkup(
    React.createElement(LecturerDashboard, { onNavigate: () => undefined })
  );
  assertCleanMarkup('LecturerDashboard', lecturerDashboardHtml);
  assert.ok(!lecturerDashboardHtml.includes('Dr. Peter Otieno'));

  const studentSidebarHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(StudentSidebar, {
        activePage: 'dashboard',
        studentName: 'Amina Wanjiku',
        registrationNumber: 'HCA/STU/2026/001',
        sidebarOpen: false,
        sidebarCollapsed: false,
        onToggleCollapse: () => undefined,
        onCloseMobile: () => undefined,
        onNavigate: () => undefined,
        onLogoutClick: () => undefined,
      })
    )
  );
  assertCleanMarkup('StudentSidebar', studentSidebarHtml);

  const studentDashboardHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        PortalShellProvider,
        null,
        React.createElement(StudentDashboard, {
          initialSection: 'dashboard',
          onLogout: () => undefined,
        })
      )
    )
  );
  assertCleanMarkup('StudentDashboard', studentDashboardHtml);
  const studentDashboardSource = fs.readFileSync(
    path.join(process.cwd(), 'src', 'modules', 'student', 'StudentDashboard.tsx'),
    'utf8'
  );
  assert.ok(studentDashboardSource.includes('Student primary top navigation'));
  assert.ok(studentDashboardSource.includes('Search anything...'));

  const studioHtml = renderToStaticMarkup(
    React.createElement(ExaminationStudioWorkspace, { mode: 'LECTURER' })
  );
  assertCleanMarkup('ExaminationStudioWorkspace', studioHtml);
  assert.ok(studioHtml.includes('PDF-to-Online Exam Studio'));
});
